import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApiApp } from './createApiApp.ts';
import {
  buildDriveThumbnailUrl,
  buildVaultItemFromVerifiedOrder,
  deriveGasVaultKey,
  extractGoogleDriveFileId,
  isPersonalizedAppsScriptReady,
  parseAllowedGasUrl,
  renderAdminAppsScript,
  resolveConfinedFilePath,
  resolveGasVaultKey,
  sanitizeOptionalHttpsUrl,
  sanitizeVaultCreateInput,
  sanitizeVaultPatchInput,
} from './vaultLogic.ts';

test('extractGoogleDriveFileId and buildDriveThumbnailUrl parse valid Google Drive links safely', () => {
  const driveUrl = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view';
  assert.equal(extractGoogleDriveFileId(driveUrl), '1AbCdEfGhIjKlMnOpQrStUvWxYz');
  assert.equal(
    buildDriveThumbnailUrl(driveUrl),
    'https://drive.google.com/thumbnail?sz=w800&id=1AbCdEfGhIjKlMnOpQrStUvWxYz'
  );
  assert.equal(sanitizeOptionalHttpsUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeOptionalHttpsUrl('data:image/png;base64,AAAA'), '');
  assert.equal(sanitizeOptionalHttpsUrl('http://insecure.example.com/a.jpg'), '');
});

test('parseAllowedGasUrl strictly enforces script.google.com /macros/s/.../exec allowlist', () => {
  assert.equal(parseAllowedGasUrl('http://127.0.0.1:3000/macros/s/abc/exec'), null);
  assert.equal(parseAllowedGasUrl('https://169.254.169.254/latest/meta-data/'), null);
  assert.equal(parseAllowedGasUrl('https://evil.example.com/macros/s/abc/exec'), null);
  assert.equal(parseAllowedGasUrl('https://script.google.com/macros/s/abc/dev'), null);
  const ok = parseAllowedGasUrl('https://script.google.com/macros/s/AKfycbTest123/exec');
  assert.equal(ok, 'https://script.google.com/macros/s/AKfycbTest123/exec');

  const key = deriveGasVaultKey(Buffer.from('test-secret-bytes'));
  assert.match(key, /^[a-f0-9]{40}$/);
  const rendered = renderAdminAppsScript("var ADMIN_VAULT_KEY = '__ADMIN_VAULT_KEY__';", key);
  assert.equal(rendered.includes('__ADMIN_VAULT_KEY__'), false);
  assert.equal(rendered.includes(key), true);
});

test('resolveConfinedFilePath blocks path traversal and invalid extensions', () => {
  const base = path.resolve('/tmp/buri-vault-images');
  assert.equal(resolveConfinedFilePath(base, '../secret.jpg'), null);
  assert.equal(resolveConfinedFilePath(base, 'a/b.jpg'), null);
  assert.equal(resolveConfinedFilePath(base, 'bill_123.exe'), null);
  const ok = resolveConfinedFilePath(base, 'bill_123.jpg');
  assert.ok(ok && ok.startsWith(base + path.sep));
});

test('sanitizeVaultCreateInput rejects empty title and invalid image mime, accepts valid payload', () => {
  const badTitle = sanitizeVaultCreateInput({ title: '   ' }, 'immdin');
  assert.equal(badTitle.ok, false);

  const badMime = sanitizeVaultCreateInput(
    { title: 'Bill test', imageBase64: 'AAAA', imageMimeType: 'image/svg+xml' },
    'immdin'
  );
  assert.equal(badMime.ok, false);

  const good = sanitizeVaultCreateInput(
    {
      title: 'Hóa đơn nhập hãng Khoai Môn',
      category: 'supplier_doc',
      customerName: 'Chủ shop',
      customerContact: '0912345678',
      amountVnd: 1500000,
      note: 'Đã chuyển tiền cọc hãng đợt 2',
      status: 'ordered',
      imageBase64: Buffer.from('fakejpg').toString('base64'),
      imageMimeType: 'image/jpeg',
    },
    'immdin'
  );
  assert.equal(good.ok, true);
  if (good.ok) {
    assert.equal(good.item.category, 'supplier_doc');
    assert.equal(good.item.status, 'ordered');
    assert.equal(good.item.hasServerImage, true);
    assert.equal(good.upload?.ext, 'jpg');

    const patched = sanitizeVaultPatchInput({ status: 'delivered', note: 'Đã nhận đủ hàng' }, good.item, 'immdin');
    assert.equal(patched.ok, true);
    if (patched.ok) {
      assert.equal(patched.item.status, 'delivered');
      assert.equal(patched.item.note, 'Đã nhận đủ hàng');
      assert.equal(patched.item.itemId, good.item.itemId);
    }
  }
});

test('buildVaultItemFromVerifiedOrder builds structured private order archive item', () => {
  const item = buildVaultItemFromVerifiedOrder({
    orderCode: 'BT1912-6MLM6UEY',
    customerName: 'Minh Anh',
    customerContact: '0912345678',
    customerNote: 'Giao giờ hành chính',
    verifiedAmount: 217000,
    txRef: 'FT261201',
    rows: [
      ['Minh Anh (0912345678)', 'MẪU 04 - Bánh gạo nhỏ', 'Phô mai sữa dừa', 1, '91.000'],
      ['', 'MẪU 02 - Toast phô mai dừa', 'Phô mai sữa dừa', 1, '126.000'],
    ],
    billDriveUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view',
    hasServerImage: true,
  });

  assert.equal(item.category, 'order_bill');
  assert.equal(item.orderCode, 'BT1912-6MLM6UEY');
  assert.equal(item.amountVnd, 217000);
  assert.ok(item.itemsSummary.includes('MẪU 04 - Bánh gạo nhỏ'));
  assert.ok(item.itemsSummary.includes('MẪU 02 - Toast phô mai dừa'));
  assert.equal(
    item.imageUrl,
    'https://drive.google.com/thumbnail?sz=w800&id=1AbCdEfGhIjKlMnOpQrStUvWxYz'
  );
});

test('Admin Vault API strictly enforces Admin Bearer auth, serves private images, and never leaks publicly', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-vault-test-'));
  const prevAdminUser = process.env.ADMIN_USERNAME;
  const prevAdminPass = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD;

  // Mock legacy v3 GAS so this test stays fast, hermetic, and validates local fallback
  const legacyGasFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ ok: false, message: 'Chưa hỗ trợ vault v4' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  const app = createApiApp({
    rootDir: tmpDir,
    defaultGasUrl: 'https://script.google.com/macros/s/LEGACY_TEST/exec',
    gasFetch: legacyGasFetch,
  });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Unauthenticated requests must be rejected with 401
    assert.equal((await fetch(`${baseUrl}/api/admin/vault`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/admin/gas-script`)).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/vault`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: 'Unauthorized item' }),
        })
      ).status,
      401
    );

    // 2. Claim temporary Admin in isolated tmpDir
    const claimRes = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'vaultadmin', password: 'StrongTestPassword123!' }),
    });
    assert.equal(claimRes.status, 201);
    const claimJson = (await claimRes.json()) as { token?: string };
    assert.ok(claimJson.token);
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${claimJson.token}`,
    };

    // 2b. Authenticated Admin gets personalized v4 Apps Script bound to hutiuxaobo@gmail.com
    const scriptRes = await fetch(`${baseUrl}/api/admin/gas-script`, {
      headers: { Authorization: `Bearer ${claimJson.token}` },
    });
    assert.equal(scriptRes.status, 200);
    const scriptJson = (await scriptRes.json()) as { script: string; version: string; ownerEmail: string };
    assert.equal(scriptJson.version, 'v4-hutiuxaobo-drive-sheet');
    assert.equal(scriptJson.ownerEmail, 'hutiuxaobo@gmail.com');
    assert.equal(scriptJson.script.includes('__ADMIN_VAULT_KEY__'), false);
    assert.equal(scriptJson.script.includes("EXPECTED_OWNER_EMAIL = 'hutiuxaobo@gmail.com'"), true);
    assert.equal(scriptJson.script.includes('DriveApp.getRootFolder()'), true);
    assert.equal(scriptJson.script.includes('getTargetSpreadsheet()'), true);
    // Verify the generated Google Apps Script has zero JavaScript syntax errors
    assert.doesNotThrow(() => new Function(scriptJson.script));

    // 3. Create private vault item with uploaded JPEG image
    const sampleJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);
    const createRes = await fetch(`${baseUrl}/api/admin/vault`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Bill khách bí mật',
        category: 'order_bill',
        customerName: 'Lan Chi',
        customerContact: '0988777666',
        amountVnd: 325000,
        note: 'Ghi chú nội bộ chỉ admin thấy',
        imageBase64: sampleJpeg.toString('base64'),
        imageMimeType: 'image/jpeg',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { item: { itemId: string; hasServerImage: boolean } };
    assert.ok(created.item.itemId);
    assert.equal(created.item.hasServerImage, true);

    const listRes = await fetch(`${baseUrl}/api/admin/vault`, {
      headers: { Authorization: `Bearer ${claimJson.token}` },
    });
    assert.equal(listRes.status, 200);
    const listed = (await listRes.json()) as { items: Array<{ itemId: string }>; storageMode: string };
    assert.equal(listed.items.length, 1);
    assert.equal(listed.items[0].itemId, created.item.itemId);
    assert.equal(listed.storageMode, 'local_fallback');

    // 4. Public /api/store/state must NOT expose any vault info
    const publicStateRes = await fetch(`${baseUrl}/api/store/state`);
    assert.equal(publicStateRes.status, 200);
    const publicStateText = await publicStateRes.text();
    assert.equal(publicStateText.includes('Lan Chi'), false);
    assert.equal(publicStateText.includes('0988777666'), false);
    assert.equal(publicStateText.includes('Bill khách bí mật'), false);

    // 5. Image endpoint must return 401 without Bearer token and 200 with safe headers with Bearer token
    assert.equal((await fetch(`${baseUrl}/api/admin/vault/${created.item.itemId}/image`)).status, 401);

    const authImg = await fetch(`${baseUrl}/api/admin/vault/${created.item.itemId}/image`, {
      headers: { Authorization: `Bearer ${claimJson.token}` },
    });
    assert.equal(authImg.status, 200);
    assert.equal(authImg.headers.get('content-type'), 'image/jpeg');
    assert.equal(authImg.headers.get('x-content-type-options'), 'nosniff');
    assert.ok((authImg.headers.get('cache-control') || '').includes('no-store'));
    assert.deepEqual(Buffer.from(await authImg.arrayBuffer()), sampleJpeg);

    // 6. Patch status & note
    const patchRes = await fetch(`${baseUrl}/api/admin/vault/${created.item.itemId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status: 'delivered', note: 'Đã giao xong cho khách' }),
    });
    assert.equal(patchRes.status, 200);
    const patched = (await patchRes.json()) as { item: { status: string; note: string } };
    assert.equal(patched.item.status, 'delivered');
    assert.equal(patched.item.note, 'Đã giao xong cho khách');

    // 7. Delete item & verify image file is removed
    const delRes = await fetch(`${baseUrl}/api/admin/vault/${created.item.itemId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${claimJson.token}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/vault/${created.item.itemId}/image`, {
          headers: { Authorization: `Bearer ${claimJson.token}` },
        })
      ).status,
      404
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevAdminUser !== undefined) process.env.ADMIN_USERNAME = prevAdminUser;
    if (prevAdminPass !== undefined) process.env.ADMIN_PASSWORD = prevAdminPass;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Admin Vault permanently persists items and private images via GAS v4 across Vercel cold starts', async () => {
  const tmpDir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-cold1-'));
  const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-cold2-'));
  const prevAdminUser = process.env.ADMIN_USERNAME;
  const prevAdminPass = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_USERNAME = 'cloudadmin';
  process.env.ADMIN_PASSWORD = 'CloudTestPassword999!';

  // In-memory simulation of Google Sheet (KhoAdmin) + Private Google Drive
  const cloudRows: Array<Record<string, unknown>> = [];
  const cloudImages = new Map<string, { mimeType: string; base64: string }>();
  let expectedVaultKey = '';

  const mockGasV4Fetch: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    if (!expectedVaultKey || body.vault_key !== expectedVaultKey) {
      return new Response(JSON.stringify({ ok: false, code: 'UNAUTHORIZED_VAULT_KEY' }), { status: 200 });
    }
    const action = String(body.action || '');
    if (action === 'vault_list') {
      return new Response(
        JSON.stringify({ ok: true, version: 'v4-bill-image-vault', vault_supported: true, items: cloudRows }),
        { status: 200 }
      );
    }
    if (action === 'vault_create') {
      const item: Record<string, unknown> = {
        ...(body.item as Record<string, unknown>),
        hasServerImage: Boolean(body.image_base64),
      };
      if (typeof body.image_base64 === 'string' && body.image_base64) {
        cloudImages.set(String(item.itemId), {
          mimeType: String(body.image_mime || 'image/jpeg'),
          base64: body.image_base64,
        });
      }
      cloudRows.unshift(item);
      return new Response(
        JSON.stringify({ ok: true, version: 'v4-bill-image-vault', vault_supported: true, item, items: cloudRows }),
        { status: 200 }
      );
    }
    if (action === 'vault_update') {
      const idx = cloudRows.findIndex((r) => r.itemId === body.itemId);
      if (idx === -1) return new Response(JSON.stringify({ ok: false }), { status: 200 });
      cloudRows[idx] = { ...cloudRows[idx], ...(body.item as Record<string, unknown>) };
      return new Response(
        JSON.stringify({
          ok: true,
          version: 'v4-bill-image-vault',
          vault_supported: true,
          item: cloudRows[idx],
          items: cloudRows,
        }),
        { status: 200 }
      );
    }
    if (action === 'vault_delete') {
      const idx = cloudRows.findIndex((r) => r.itemId === body.itemId);
      if (idx !== -1) cloudRows.splice(idx, 1);
      cloudImages.delete(String(body.itemId));
      return new Response(
        JSON.stringify({ ok: true, version: 'v4-bill-image-vault', vault_supported: true, items: cloudRows }),
        { status: 200 }
      );
    }
    if (action === 'vault_get_image') {
      const img = cloudImages.get(String(body.itemId));
      if (!img) return new Response(JSON.stringify({ ok: false }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, ...img }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: false }), { status: 200 });
  };

  const app1 = createApiApp({
    rootDir: tmpDir1,
    defaultGasUrl: 'https://script.google.com/macros/s/CLOUD_V4_TEST/exec',
    gasFetch: mockGasV4Fetch,
  });
  const server1 = http.createServer(app1);
  await new Promise<void>((resolve) => server1.listen(0, '127.0.0.1', resolve));
  const url1 = `http://127.0.0.1:${(server1.address() as AddressInfo).port}`;

  let server2: http.Server | null = null;
  try {
    // Login on Server 1 and extract personalized vault key (simulating user pasting v4 Apps Script)
    const login1 = await fetch(`${url1}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cloudadmin', password: 'CloudTestPassword999!' }),
    });
    assert.equal(login1.status, 200);
    const { token: token1 } = (await login1.json()) as { token: string };

    const scriptRes = await fetch(`${url1}/api/admin/gas-script`, {
      headers: { Authorization: `Bearer ${token1}` },
    });
    const { script } = (await scriptRes.json()) as { script: string };
    const keyMatch = script.match(/ADMIN_VAULT_KEY = '([a-f0-9]{40})'/);
    assert.ok(keyMatch, 'Expected personalized 40-char hex vault key in Admin Apps Script v4');
    expectedVaultKey = keyMatch[1];

    // Create item + private image on Server 1
    const sampleJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);
    const createRes = await fetch(`${url1}/api/admin/vault`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        title: 'Đơn khách lưu vĩnh viễn',
        category: 'order_bill',
        customerName: 'Thu Hà',
        customerContact: '0909111222',
        amountVnd: 450000,
        imageBase64: sampleJpeg.toString('base64'),
        imageMimeType: 'image/jpeg',
      }),
    });
    assert.equal(createRes.status, 201);
    const createdJson = (await createRes.json()) as { item: { itemId: string }; storageMode: string };
    assert.equal(createdJson.storageMode, 'google_cloud');
    const savedId = createdJson.item.itemId;

    // Simulate Vercel cold start: shut down Server 1, wipe tmpDir1, boot fresh Server 2 on empty tmpDir2!
    await new Promise<void>((resolve) => server1.close(() => resolve()));
    fs.rmSync(tmpDir1, { recursive: true, force: true });

    const app2 = createApiApp({
      rootDir: tmpDir2,
      defaultGasUrl: 'https://script.google.com/macros/s/CLOUD_V4_TEST/exec',
      gasFetch: mockGasV4Fetch,
    });
    server2 = http.createServer(app2);
    await new Promise<void>((resolve) => server2!.listen(0, '127.0.0.1', resolve));
    const url2 = `http://127.0.0.1:${(server2.address() as AddressInfo).port}`;

    // Existing Bearer token STILL works across cold start, AND Vault loads 100% of data + private image from cloud!
    const list2 = await fetch(`${url2}/api/admin/vault`, {
      headers: { Authorization: `Bearer ${token1}` },
    });
    assert.equal(list2.status, 200);
    const list2Json = (await list2.json()) as {
      storageMode: string;
      items: Array<{ itemId: string; customerName: string; hasServerImage: boolean }>;
    };
    assert.equal(list2Json.storageMode, 'google_cloud');
    assert.equal(list2Json.items.length, 1);
    assert.equal(list2Json.items[0].itemId, savedId);
    assert.equal(list2Json.items[0].customerName, 'Thu Hà');
    assert.equal(list2Json.items[0].hasServerImage, true);

    // Private image still loads via cloud proxy on Server 2 even though local disk is empty
    const img2 = await fetch(`${url2}/api/admin/vault/${savedId}/image`, {
      headers: { Authorization: `Bearer ${token1}` },
    });
    assert.equal(img2.status, 200);
    assert.equal(img2.headers.get('content-type'), 'image/jpeg');
    assert.deepEqual(Buffer.from(await img2.arrayBuffer()), sampleJpeg);

    // Cloud-only PATCH and DELETE also succeed on Server 2
    const patch2 = await fetch(`${url2}/api/admin/vault/${savedId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token1}` },
      body: JSON.stringify({ status: 'ordered', note: 'Đã đặt hãng sau khi cold start' }),
    });
    assert.equal(patch2.status, 200);
    const patch2Json = (await patch2.json()) as { item: { status: string; note: string } };
    assert.equal(patch2Json.item.status, 'ordered');
    assert.equal(patch2Json.item.note, 'Đã đặt hãng sau khi cold start');

    const del2 = await fetch(`${url2}/api/admin/vault/${savedId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token1}` },
    });
    assert.equal(del2.status, 200);
    const del2Json = (await del2.json()) as { items: unknown[] };
    assert.equal(del2Json.items.length, 0);
  } finally {
    try {
      await new Promise<void>((resolve) => server1.close(() => resolve()));
    } catch {
      // already closed
    }
    if (server2) {
      await new Promise<void>((resolve) => server2!.close(() => resolve()));
    }
    if (prevAdminUser !== undefined) process.env.ADMIN_USERNAME = prevAdminUser;
    else delete process.env.ADMIN_USERNAME;
    if (prevAdminPass !== undefined) process.env.ADMIN_PASSWORD = prevAdminPass;
    else delete process.env.ADMIN_PASSWORD;
    fs.rmSync(tmpDir1, { recursive: true, force: true });
    fs.rmSync(tmpDir2, { recursive: true, force: true });
  }
});

test('POST /api/orders/check-gas verifies Apps Script runs under hutiuxaobo@gmail.com and flags mismatched accounts or sheet permission errors', async () => {
  const { createApiApp } = await import('./createApiApp.ts');
  const { BURI_APPS_SCRIPT_CODE } = await import('../data/catalog.ts');
  let mockOwnerEmail = 'khiethuuich@gmail.com';
  let mockSheetAccessible = true;
  let mockSheetError = '';
  let mockSheetLayout: string | undefined = undefined;

  // Verify hardened Apps Script contains trashed/owner guards, PropertiesService caching, and parses cleanly
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('isTrashed()'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes("PropertiesService.getScriptProperties()"));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes("'me' in owners and trashed = false"));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('SHEET_PERMISSION_DENIED'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('sheet_accessible: Boolean(ss)'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('function dinhDangLaiSheet()'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('BURI TABADI - ORDER'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('TỔNG SỐ MÓN ORDER'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('HOÀN TIỀN TỪ HÃNG / NGÂN HÀNG'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('newRichTextValue'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('function rescueStrandedOrdersBelowFooter('));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('function ensureAutoRescueTrigger('));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('function tuDongDonDonTroi()'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('function buildBillDriveIndex()'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('backfillHistoricalOrdersToVault(ss, true)'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes("sheet_layout: 'v2_formatted'"));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('function unmergeIntersectingRanges('));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('range.getMergedRanges()'));
  assert.ok(!BURI_APPS_SCRIPT_CODE.includes('.setFormula(\'=HYPERLINK('));
  assert.doesNotThrow(() => new Function(BURI_APPS_SCRIPT_CODE));

  const runUnmerge = new Function(
    `${BURI_APPS_SCRIPT_CODE}\nreturn unmergeIntersectingRanges;`
  )() as (range: { getMergedRanges: () => Array<{ breakApart: () => void }>; breakApart: () => void }) => void;
  let widerMergeBroken = false;
  let partialBreakCalled = false;
  runUnmerge({
    getMergedRanges: () => [
      {
        breakApart: () => {
          widerMergeBroken = true;
        },
      },
    ],
    breakApart: () => {
      partialBreakCalled = true;
      throw new Error('partial merge');
    },
  });
  assert.equal(widerMergeBroken, true);
  assert.equal(partialBreakCalled, false);

  const { renderAdminAppsScript } = await import('./vaultLogic.ts');
  const testVaultKey = 'a60e44089943e005d5e3e0268c26950d4fb1ec94';
  const renderedScript = renderAdminAppsScript(BURI_APPS_SCRIPT_CODE, testVaultKey);
  assert.equal(renderedScript.includes('__ADMIN_VAULT_KEY__'), false);
  const runRenderedValidator = new Function(
    `${renderedScript}\nreturn isValidVaultKey;`
  )() as (providedKey: string) => boolean;
  assert.equal(runRenderedValidator(testVaultKey), true);
  assert.equal(runRenderedValidator('0'.repeat(40)), false);
  assert.equal(runRenderedValidator(''), false);

  const runTemplateValidator = new Function(
    `${BURI_APPS_SCRIPT_CODE}\nreturn isValidVaultKey;`
  )() as (providedKey: string) => boolean;
  assert.equal(runTemplateValidator('__ADMIN_VAULT_KEY__'), false);

  const mockFetch = (async () =>
    new Response(
      JSON.stringify({
        ok: true,
        version: 'v4-hutiuxaobo-drive-sheet',
        owner_email: mockOwnerEmail,
        expected_owner_email: 'hutiuxaobo@gmail.com',
        owner_email_matched: mockOwnerEmail === 'hutiuxaobo@gmail.com',
        sheet_accessible: mockSheetAccessible,
        sheet_error: mockSheetError,
        spreadsheet_name: mockSheetAccessible ? 'Buri Tabadi - Order' : '',
        bill_image_supported: true,
        vault_supported: true,
        tracker_supported: true,
        ...(mockSheetLayout ? { sheet_layout: mockSheetLayout } : {}),
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    )) as typeof fetch;

  const app = createApiApp({ gasFetch: mockFetch });
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    const validGasUrl = 'https://script.google.com/macros/s/AKfycbzTEST1234567890/exec';

    const wrongRes = await fetch(`${baseUrl}/api/orders/check-gas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gasUrl: validGasUrl }),
    });
    assert.equal(wrongRes.status, 200);
    const wrongJson = (await wrongRes.json()) as { ownerEmailMatched: boolean; message: string };
    assert.equal(wrongJson.ownerEmailMatched, false);
    assert.ok(wrongJson.message.includes('hutiuxaobo@gmail.com'));

    // Right email, but Sheet permission denied (e.g. Execute as: User accessing web app or locked doc)
    mockOwnerEmail = 'hutiuxaobo@gmail.com';
    mockSheetAccessible = false;
    mockSheetError = 'You do not have permission to access the requested document.';
    const deniedRes = await fetch(`${baseUrl}/api/orders/check-gas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gasUrl: validGasUrl }),
    });
    assert.equal(deniedRes.status, 200);
    const deniedJson = (await deniedRes.json()) as { sheetAccessible: boolean; message: string };
    assert.equal(deniedJson.sheetAccessible, false);
    assert.ok(deniedJson.message.includes('capQuyenDriveVaSheet'));
    assert.ok(deniedJson.message.includes('Execute as: Me'));

    // Right email and accessible Sheet, but OLD deployment without sheet_layout: 'v2_formatted'
    mockSheetAccessible = true;
    mockSheetError = '';
    mockSheetLayout = undefined;
    const outdatedRes = await fetch(`${baseUrl}/api/orders/check-gas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gasUrl: validGasUrl }),
    });
    assert.equal(outdatedRes.status, 200);
    const outdatedJson = (await outdatedRes.json()) as { sheetLayoutV2: boolean; message: string };
    assert.equal(outdatedJson.sheetLayoutV2, false);
    assert.ok(outdatedJson.message.includes('New version'));

    // Right email, accessible Sheet, AND updated v2_formatted deployment
    mockSheetLayout = 'v2_formatted';
    const okRes = await fetch(`${baseUrl}/api/orders/check-gas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gasUrl: validGasUrl }),
    });
    assert.equal(okRes.status, 200);
    const okJson = (await okRes.json()) as {
      ownerEmailMatched: boolean;
      sheetAccessible: boolean;
      billImageSupported: boolean;
      vaultSupported: boolean;
      trackerSupported: boolean;
      sheetLayoutV2: boolean;
      message: string;
    };
    assert.equal(okJson.ownerEmailMatched, true);
    assert.equal(okJson.sheetAccessible, true);
    assert.equal(okJson.billImageSupported, true);
    assert.equal(okJson.vaultSupported, true);
    assert.equal(okJson.trackerSupported, true);
    assert.equal(okJson.sheetLayoutV2, true);
    assert.ok(okJson.message.includes('hutiuxaobo@gmail.com'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('PUT /api/admin/settings enforces Admin auth, validates gasUrl/sheetId, and syncs shopSettings to GET /api/store/state', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-settings-'));
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_USERNAME = 'settingsadmin';
  process.env.ADMIN_PASSWORD = 'SettingsPass987!';

  const app = createApiApp({ rootDir: tmpDir });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    const newGasUrl = 'https://script.google.com/macros/s/AKfycbzHUTIUXAOBO_NEW_URL_123456/exec';
    const newSheetId = '135sAb2wRLb8PEdXvYkQMLkh1bvys_XGhuAb9zL0ShYY';

    // 1. Unauthenticated caller must be blocked
    const unauthRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gasUrl: newGasUrl, sheetId: newSheetId }),
    });
    assert.equal(unauthRes.status, 401);

    // 2. Login as Admin
    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'settingsadmin', password: 'SettingsPass987!' }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = (await loginRes.json()) as { token: string };

    // 3. Invalid non-GAS URL must be rejected
    const badRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ gasUrl: 'https://evil.example.com/exec' }),
    });
    assert.equal(badRes.status, 400);

    // 4. Valid settings save & broadcast to GET /api/store/state for phones/customers
    const saveRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        gasUrl: newGasUrl,
        sheetId: newSheetId,
        sheetTab: 'Ăn Khoai Môn',
      }),
    });
    assert.equal(saveRes.status, 200);

    const stateRes = await fetch(`${baseUrl}/api/store/state`);
    assert.equal(stateRes.status, 200);
    const stateJson = (await stateRes.json()) as {
      shopSettings: { gasUrl: string; sheetId: string; sheetTab: string } | null;
      ruleDeck: Array<{ id: string; title: string; items: Array<{ heading: string; highlightNote?: string }> }> | null;
    };
    assert.equal(stateJson.shopSettings?.gasUrl, newGasUrl);
    assert.equal(stateJson.shopSettings?.sheetId, newSheetId);
    assert.equal(stateJson.shopSettings?.sheetTab, 'Ăn Khoai Môn');
    assert.equal(stateJson.ruleDeck, null);

    // 5. PUT /api/admin/rules blocks unauthenticated caller and syncs ruleDeck to GET /api/store/state
    const unauthRulesRes = await fetch(`${baseUrl}/api/admin/rules`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ruleDeck: [] }),
    });
    assert.equal(unauthRulesRes.status, 401);

    const saveRulesRes = await fetch(`${baseUrl}/api/admin/rules`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        ruleDeck: [
          {
            id: 'r1',
            index: 0,
            tabLabel: 'Trang 1/3',
            pagerLabel: 'Trang 1 / 3',
            title: 'Về việc thanh toán và giá order',
            subtitle: '',
            items: [
              {
                heading: 'Chuyển khoản đủ 100%',
                text: 'Hàng order Buri chỉ nhận chuyển khoản đủ, không nhận cọc.',
                highlightNote: 'không nhận cọc',
              },
            ],
          },
        ],
      }),
    });
    assert.equal(saveRulesRes.status, 200);

    const stateAfterRulesRes = await fetch(`${baseUrl}/api/store/state`);
    assert.equal(stateAfterRulesRes.status, 200);
    const stateAfterRulesJson = (await stateAfterRulesRes.json()) as {
      ruleDeck: Array<{ id: string; title: string; items: Array<{ heading: string; highlightNote?: string }> }> | null;
    };
    assert.equal(stateAfterRulesJson.ruleDeck?.[0]?.title, 'Về việc thanh toán và giá order');
    assert.equal(stateAfterRulesJson.ruleDeck?.[0]?.items?.[0]?.highlightNote, 'không nhận cọc');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    else delete process.env.ADMIN_USERNAME;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    else delete process.env.ADMIN_PASSWORD;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('createApiApp persists session secret across restarts so gasVaultKey stays identical without env vars', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-secret-persist-'));
  const prevSecret = process.env.ADMIN_SESSION_SECRET;
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_SESSION_SECRET;
  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD;

  const extractVaultKey = async (rootDir: string, claimFirst: boolean): Promise<string> => {
    const app = createApiApp({ rootDir });
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const authRes = await fetch(`${baseUrl}/api/admin/${claimFirst ? 'claim' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'persistadmin', password: 'PersistPassword123!' }),
      });
      assert.ok(authRes.status === 200 || authRes.status === 201);
      const { token } = (await authRes.json()) as { token: string };
      const scriptRes = await fetch(`${baseUrl}/api/admin/gas-script`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(scriptRes.status, 200);
      const { script } = (await scriptRes.json()) as { script: string };
      const match = script.match(/ADMIN_VAULT_KEY = '([a-f0-9]{40})'/);
      assert.ok(match);
      return match[1];
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  };

  try {
    const key1 = await extractVaultKey(tmpDir, true);
    const key2 = await extractVaultKey(tmpDir, false);
    assert.equal(key1, key2);
  } finally {
    if (prevSecret !== undefined) process.env.ADMIN_SESSION_SECRET = prevSecret;
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('GET /api/store/state auto-upgrades retired sheetId and PUT /api/admin/settings accepts full Google Sheet URL', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-sheetid-sync-'));
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD;

  const app = createApiApp({ rootDir: tmpDir });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    const claimRes = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'sheetadmin', password: 'SheetPassword123!' }),
    });
    assert.equal(claimRes.status, 201);
    const { token } = (await claimRes.json()) as { token: string };

    // Saving a retired sheetId still gets upgraded to current default in /api/store/state
    const saveLegacyRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        sheetId: '1FIZ5VAM2yFn0ZMCId_hguACY0_KDIWwUrKQxkGjrlZ0',
      }),
    });
    assert.equal(saveLegacyRes.status, 200);

    const upgradedStateRes = await fetch(`${baseUrl}/api/store/state`);
    assert.equal(upgradedStateRes.status, 200);
    const upgradedState = (await upgradedStateRes.json()) as {
      shopSettings: { sheetId: string } | null;
    };
    assert.equal(upgradedState.shopSettings?.sheetId, '135sAb2wRLb8PEdXvYkQMLkh1bvys_XGhuAb9zL0ShYY');

    // Saving a full Google Sheet URL extracts and stores the clean Sheet ID
    const saveFullUrlRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        sheetId: 'https://docs.google.com/spreadsheets/d/135sAb2wRLb8PEdXvYkQMLkh1bvys_XGhuAb9zL0ShYY/edit#gid=0',
      }),
    });
    assert.equal(saveFullUrlRes.status, 200);
    const savedPayload = (await saveFullUrlRes.json()) as { shopSettings: { sheetId: string } };
    assert.equal(savedPayload.shopSettings.sheetId, '135sAb2wRLb8PEdXvYkQMLkh1bvys_XGhuAb9zL0ShYY');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Brand library API stores strictly in hutiuxaobo@gmail.com Google Drive and never persists brandLibrary on the web server', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-drive-brand-lib-'));
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD;

  const driveFiles = new Map<string, Record<string, unknown>>();
  let simulateLegacyGas = false;
  let capturedVaultKey = '';

  const mockGasFetch: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    const action = String(body.action || '');
    capturedVaultKey = String(body.vault_key || '');

    if (simulateLegacyGas) {
      return new Response(
        JSON.stringify({ ok: false, message: 'Từ chối ghi đơn: chưa xác nhận ảnh bill.' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'brand_library_list') {
      return new Response(
        JSON.stringify({
          ok: true,
          version: 'v4-hutiuxaobo-drive-sheet',
          brand_library_supported: true,
          owner_email: 'hutiuxaobo@gmail.com',
          folder_name: 'Buri Tabadi - Thu Vien Hang',
          folder_url: 'https://drive.google.com/drive/folders/folder123',
          brands: Array.from(driveFiles.values()),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'brand_library_save') {
      const brand = (body.brand || {}) as Record<string, unknown>;
      const brandId = String(brand.brandId || '');
      const saved = {
        ...brand,
        updatedAtMs: Date.now(),
        driveFileUrl: `https://drive.google.com/file/d/file_${brandId}/view`,
      };
      driveFiles.set(brandId, saved);
      return new Response(
        JSON.stringify({
          ok: true,
          version: 'v4-hutiuxaobo-drive-sheet',
          brand_library_supported: true,
          owner_email: 'hutiuxaobo@gmail.com',
          folder_name: 'Buri Tabadi - Thu Vien Hang',
          folder_url: 'https://drive.google.com/drive/folders/folder123',
          brand: saved,
          brands: Array.from(driveFiles.values()),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'brand_library_delete') {
      driveFiles.delete(String(body.brandId || ''));
      return new Response(
        JSON.stringify({
          ok: true,
          version: 'v4-hutiuxaobo-drive-sheet',
          brand_library_supported: true,
          owner_email: 'hutiuxaobo@gmail.com',
          folder_name: 'Buri Tabadi - Thu Vien Hang',
          folder_url: 'https://drive.google.com/drive/folders/folder123',
          brands: Array.from(driveFiles.values()),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ ok: false }), { status: 400 });
  };

  const app = createApiApp({ rootDir: tmpDir, gasFetch: mockGasFetch });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    // 1. Unauthenticated callers are blocked
    const unauthRes = await fetch(`${baseUrl}/api/admin/library`);
    assert.equal(unauthRes.status, 401);

    const claimRes = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'driveadmin', password: 'DrivePassword123!' }),
    });
    assert.equal(claimRes.status, 201);
    const { token } = (await claimRes.json()) as { token: string };

    // 2. Save brand -> stored in Google Drive (with vault_key), NEVER in store-state.json
    const saveRes = await fetch(`${baseUrl}/api/admin/library`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        brandId: 'brand_pangyaya_2',
        brandName: 'Pangyaya đợt 2',
        sheetTab: 'Pangyaya đợt 2',
        products: [
          {
            id: 'p1',
            code: 'PYY-01',
            name: 'Khoai lang cắn dở',
            group: 'Pangyaya đợt 2',
            weight: 180,
            price: 157000,
          },
        ],
      }),
    });
    assert.equal(saveRes.status, 200);
    const saveJson = (await saveRes.json()) as {
      storageMode: string;
      folderName: string;
      folderUrl: string;
      brands: Array<{ brandId: string; driveFileUrl?: string }>;
    };
    assert.equal(saveJson.storageMode, 'google_drive');
    assert.equal(saveJson.folderName, 'Buri Tabadi - Thu Vien Hang');
    assert.equal(saveJson.folderUrl, 'https://drive.google.com/drive/folders/folder123');
    assert.equal(saveJson.brands.length, 1);
    assert.equal(saveJson.brands[0].brandId, 'brand_pangyaya_2');
    assert.equal(saveJson.brands[0].driveFileUrl, 'https://drive.google.com/file/d/file_brand_pangyaya_2/view');
    assert.ok(capturedVaultKey.length >= 32);

    // Verify store-state.json does NOT exist or has NO brandLibrary key on web disk
    const storeStatePath = path.join(tmpDir, 'data', 'store-state.json');
    assert.equal(fs.existsSync(storeStatePath), false);

    // 3. List returns brands directly from Google Drive
    const listRes = await fetch(`${baseUrl}/api/admin/library`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as {
      storageMode: string;
      brands: Array<{ brandId: string }>;
    };
    assert.equal(listJson.storageMode, 'google_drive');
    assert.equal(listJson.brands.length, 1);

    // 4. Delete removes from Google Drive
    const delRes = await fetch(`${baseUrl}/api/admin/library/brand_pangyaya_2`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delRes.status, 200);
    const delJson = (await delRes.json()) as { brands: unknown[] };
    assert.equal(delJson.brands.length, 0);

    // 5. When GAS is not yet upgraded, POST /api/admin/library refuses to save on web and returns needs_script_update
    simulateLegacyGas = true;
    const legacySaveRes = await fetch(`${baseUrl}/api/admin/library`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        brandId: 'brand_legacy_test',
        brandName: 'Test Legacy',
        sheetTab: 'Test Legacy',
        products: [{ id: 'p1', code: 'T-01', name: 'Test', group: 'Test', weight: 100, price: 50000 }],
      }),
    });
    assert.equal(legacySaveRes.status, 502);
    const legacyJson = (await legacySaveRes.json()) as { storageMode: string; error: string };
    assert.equal(legacyJson.storageMode, 'needs_script_update');
    assert.equal(fs.existsSync(storeStatePath), false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('resolveGasVaultKey honors valid GAS_VAULT_KEY override and isPersonalizedAppsScriptReady rejects placeholder', () => {
  const secret = Buffer.from('session-secret-bytes-for-test');
  const derived = deriveGasVaultKey(secret);
  const explicit = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6abcd';

  assert.equal(resolveGasVaultKey(secret, explicit.toUpperCase()), explicit);
  assert.equal(resolveGasVaultKey(secret, 'too-short'), derived);
  assert.equal(resolveGasVaultKey(secret, ''), derived);

  assert.equal(isPersonalizedAppsScriptReady(''), false);
  assert.equal(isPersonalizedAppsScriptReady("var ADMIN_VAULT_KEY = '__ADMIN_VAULT_KEY__';"), false);
  assert.equal(
    isPersonalizedAppsScriptReady(`var ADMIN_VAULT_KEY = '${explicit}';\nfunction doPost() {}`),
    true
  );
});

test('GET /api/admin/gas-script enforces admin auth and returns vaultKeyLine matching explicit GAS_VAULT_KEY', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-gas-key-env-'));
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  const prevVaultKey = process.env.GAS_VAULT_KEY;
  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD;
  const pinnedKey = 'deadbeef00112233445566778899aabbccddeeff';
  process.env.GAS_VAULT_KEY = pinnedKey;

  const app = createApiApp({ rootDir: tmpDir });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    const unauthRes = await fetch(`${baseUrl}/api/admin/gas-script`);
    assert.equal(unauthRes.status, 401);

    const claimRes = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'keyadmin', password: 'KeyPassword123!' }),
    });
    assert.equal(claimRes.status, 201);
    const { token } = (await claimRes.json()) as { token: string };

    const scriptRes = await fetch(`${baseUrl}/api/admin/gas-script`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(scriptRes.status, 200);
    const body = (await scriptRes.json()) as { script: string; vaultKeyLine: string };
    assert.equal(body.vaultKeyLine, `var ADMIN_VAULT_KEY = '${pinnedKey}';`);
    assert.equal(isPersonalizedAppsScriptReady(body.script), true);
    assert.ok(body.script.includes(body.vaultKeyLine));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    if (prevVaultKey !== undefined) process.env.GAS_VAULT_KEY = prevVaultKey;
    else delete process.env.GAS_VAULT_KEY;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PUT /api/admin/settings validates per-brand brandControls open/close window and syncs to GET /api/store/state', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-brand-controls-'));
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD;

  const app = createApiApp({ rootDir: tmpDir });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    const claimRes = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'brandadmin', password: 'BrandPassword123!' }),
    });
    assert.equal(claimRes.status, 201);
    const { token } = (await claimRes.json()) as { token: string };

    const openAtMs = Date.now() + 3_600_000;
    const closeAtMs = openAtMs + 7_200_000;

    // 1. Reject closeAtMs <= openAtMs
    const invalidRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        brandControls: {
          brand_0707toyclub: { enabled: true, openAtMs: closeAtMs, closeAtMs: openAtMs },
        },
      }),
    });
    assert.equal(invalidRes.status, 400);

    // 2. Save valid brandControls and verify public GET /api/store/state reflects them
    const validRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        brandControls: {
          brand_an_khoai_mon: { enabled: false },
          brand_0707toyclub: { enabled: true, openAtMs, closeAtMs },
          brand_dodo: { enabled: true, closeAtMs },
        },
      }),
    });
    assert.equal(validRes.status, 200);

    const stateRes = await fetch(`${baseUrl}/api/store/state`);
    assert.equal(stateRes.status, 200);
    const state = (await stateRes.json()) as {
      shopSettings: {
        brandControls?: Record<string, { enabled: boolean; openAtMs?: number; closeAtMs?: number }>;
      } | null;
    };
    assert.equal(state.shopSettings?.brandControls?.brand_an_khoai_mon?.enabled, false);
    assert.equal(state.shopSettings?.brandControls?.brand_0707toyclub?.enabled, true);
    assert.equal(state.shopSettings?.brandControls?.brand_0707toyclub?.openAtMs, openAtMs);
    assert.equal(state.shopSettings?.brandControls?.brand_0707toyclub?.closeAtMs, closeAtMs);
    assert.equal(state.shopSettings?.brandControls?.brand_dodo?.closeAtMs, closeAtMs);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('X-Admin-Token survives proxy Authorization stripping/overwriting and validates across serverless replicas', async () => {
  const tmpDirA = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-replica-a-'));
  const tmpDirB = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-replica-b-'));
  const prevSecret = process.env.ADMIN_SESSION_SECRET;
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  const prevVaultKey = process.env.GAS_VAULT_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevKService = process.env.K_SERVICE;

  delete process.env.ADMIN_SESSION_SECRET;
  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD;
  delete process.env.GAS_VAULT_KEY;
  process.env.GEMINI_API_KEY = 'test-shared-server-key-for-replica-consistency-123456';
  process.env.K_SERVICE = 'buri-demo-service';

  const appA = createApiApp({ rootDir: tmpDirA });
  const appB = createApiApp({ rootDir: tmpDirB });
  const serverA = http.createServer(appA);
  const serverB = http.createServer(appB);
  await new Promise<void>((resolve) => serverA.listen(0, '127.0.0.1', resolve));
  await new Promise<void>((resolve) => serverB.listen(0, '127.0.0.1', resolve));
  const urlA = `http://127.0.0.1:${(serverA.address() as AddressInfo).port}`;
  const urlB = `http://127.0.0.1:${(serverB.address() as AddressInfo).port}`;

  try {
    // 1. Login / claim on replica A
    const claimRes = await fetch(`${urlA}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'demoowner', password: 'DemoPassword123!' }),
    });
    assert.equal(claimRes.status, 201);
    const { token } = (await claimRes.json()) as { token: string };

    // 2. Call replica B with Authorization overwritten by an upstream proxy JWT, carrying real token in X-Admin-Token
    const statusRes = await fetch(`${urlB}/api/admin/status`, {
      headers: {
        Authorization: 'Bearer foreign-proxy-jwt-overwritten-by-nginx',
        'X-Admin-Token': token,
      },
    });
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as { authenticated: boolean; username: string | null };
    assert.equal(statusJson.authenticated, true);
    assert.equal(statusJson.username, 'demoowner');

    const scriptRes = await fetch(`${urlB}/api/admin/gas-script`, {
      headers: {
        'X-Admin-Token': token,
      },
    });
    assert.equal(scriptRes.status, 200);

    // 3. Invalid X-Admin-Token must still be strictly rejected with 401
    const badRes = await fetch(`${urlB}/api/admin/gas-script`, {
      headers: {
        'X-Admin-Token': 'forged.invalid.token',
      },
    });
    assert.equal(badRes.status, 401);
  } finally {
    await new Promise<void>((resolve) => serverA.close(() => resolve()));
    await new Promise<void>((resolve) => serverB.close(() => resolve()));
    if (prevSecret !== undefined) process.env.ADMIN_SESSION_SECRET = prevSecret;
    else delete process.env.ADMIN_SESSION_SECRET;
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    else delete process.env.ADMIN_USERNAME;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    else delete process.env.ADMIN_PASSWORD;
    if (prevVaultKey !== undefined) process.env.GAS_VAULT_KEY = prevVaultKey;
    else delete process.env.GAS_VAULT_KEY;
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
    else delete process.env.GEMINI_API_KEY;
    if (prevKService !== undefined) process.env.K_SERVICE = prevKService;
    else delete process.env.K_SERVICE;
    fs.rmSync(tmpDirA, { recursive: true, force: true });
    fs.rmSync(tmpDirB, { recursive: true, force: true });
  }
});

test('Persistent HttpOnly admin cookie restores session across reloads, enforces HTTPS SameSite=None Partitioned + CSRF checks, and clears on logout', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-cookie-auth-'));
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_USERNAME = 'cookieowner';
  process.env.ADMIN_PASSWORD = 'CookiePass2026!';

  const app = createApiApp({ rootDir: tmpDir });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    // 1. Login over HTTPS proxy emits HttpOnly; Secure; SameSite=None; Partitioned cookie
    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ username: 'cookieowner', password: 'CookiePass2026!' }),
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('buri_admin_session='));
    assert.ok(setCookie.includes('HttpOnly'));
    assert.ok(setCookie.includes('Secure'));
    assert.ok(setCookie.includes('SameSite=None'));
    assert.ok(setCookie.includes('Partitioned'));
    assert.ok(setCookie.includes('Max-Age=2592000'));

    const cookiePair = setCookie.split(';')[0];

    // 2. Simulate full page reload: GET /api/admin/status with ONLY the HttpOnly cookie (no Bearer / X-Admin-Token)
    const statusRes = await fetch(`${baseUrl}/api/admin/status`, {
      headers: {
        Cookie: cookiePair,
      },
    });
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as {
      authenticated: boolean;
      username: string | null;
      token?: string;
    };
    assert.equal(statusJson.authenticated, true);
    assert.equal(statusJson.username, 'cookieowner');
    assert.ok(typeof statusJson.token === 'string' && statusJson.token.length > 20);

    // 3. Cross-origin cookie-only mutation WITHOUT X-Requested-With or matching Origin is blocked (403 CSRF guard)
    const csrfBlockedRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
        Origin: 'https://evil.example.com',
      },
      body: JSON.stringify({ brandName: 'Hacked' }),
    });
    assert.equal(csrfBlockedRes.status, 403);

    // 4. Same-origin cookie mutation WITH X-Requested-With succeeds
    const validMutationRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ brandName: 'Buri Tabadi' }),
    });
    assert.equal(validMutationRes.status, 200);

    // 5. Logout revokes token jti AND clears cookie (Max-Age=0)
    const logoutRes = await fetch(`${baseUrl}/api/admin/logout`, {
      method: 'POST',
      headers: {
        Cookie: cookiePair,
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
    assert.equal(logoutRes.status, 200);
    const clearedCookie = logoutRes.headers.get('set-cookie') || '';
    assert.ok(clearedCookie.includes('Max-Age=0'));

    // 6. Old cookie is rejected after logout
    const afterLogoutRes = await fetch(`${baseUrl}/api/admin/status`, {
      headers: {
        Cookie: cookiePair,
      },
    });
    const afterLogoutJson = (await afterLogoutRes.json()) as { authenticated: boolean };
    assert.equal(afterLogoutJson.authenticated, false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    else delete process.env.ADMIN_USERNAME;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    else delete process.env.ADMIN_PASSWORD;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('POST /api/orders/sync normalizes legacy hidden Ăn Khoai Môn sheet_tab to ORDER before calling Apps Script', async () => {
  const nodeCrypto = await import('node:crypto');
  const { createApiApp } = await import('./createApiApp.ts');
  const { createPaymentProofToken } = await import('./paymentProof.ts');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-sheet-tab-'));
  const forwardedTabs: string[] = [];

  const prevSecret = process.env.ADMIN_SESSION_SECRET;
  process.env.ADMIN_SESSION_SECRET = 'test-sheet-tab-secret-1234567890';
  const sessionSecret = nodeCrypto
    .createHash('sha256')
    .update(process.env.ADMIN_SESSION_SECRET, 'utf8')
    .digest();

  const mockGasUrl = 'https://script.google.com/macros/s/AKfycbTestSheetTabNormalization123456/exec';
  const mockFetch = (async (_url: unknown, init?: RequestInit) => {
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    if (body.action === 'store_state_get') {
      return new Response(
        JSON.stringify({
          ok: true,
          store_state_supported: true,
          shopSettings: {
            brandControls: {
              brand_0707toyclub: { enabled: true },
              brand_do_bop_cua_ban_q: { enabled: false },
              brand_dodo: { enabled: true },
              brand_an_khoai_mon: { enabled: false },
            },
          },
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }
      );
    }
    forwardedTabs.push(String(body.sheet_tab || ''));
    return new Response(
      JSON.stringify({
        ok: true,
        rows_written: 1,
        message: `Đã ghi 1 dòng vào tab ${String(body.sheet_tab || '')}`,
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  }) as typeof fetch;

  const app = createApiApp({ rootDir: tmpDir, defaultGasUrl: mockGasUrl, gasFetch: mockFetch });
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const proofToken1 = createPaymentProofToken(
      {
        orderCode: 'BT2412-TESTTAB1',
        expectedAmount: 115000,
        verifiedAmount: 115000,
        txRef: 'REF-001',
        method: 'ai_bill',
      },
      sessionSecret
    );

    const res1 = await fetch(`${baseUrl}/api/orders/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gasUrl: mockGasUrl,
        paymentProofToken: proofToken1,
        payload: {
          daThanhToanDu: true,
          order_code: 'BT2412-TESTTAB1',
          sheet_tab: 'Ăn Khoai Môn',
          customer_name: 'Khách Test',
          customer_contact: '0909111222',
          order_subtotal: 115000,
          sheet_rows: [['Khách Test', 'D01 - Mèo Dodo', 'DODO · Chọn chất: Kem mềm', 1, 115000, 115000]],
        },
      }),
    });
    assert.equal(res1.status, 200);
    assert.equal(forwardedTabs[0], 'ORDER');

    // Custom explicit tab name is still respected
    const proofToken2 = createPaymentProofToken(
      {
        orderCode: 'BT2412-TESTTAB2',
        expectedAmount: 115000,
        verifiedAmount: 115000,
        txRef: 'REF-002',
        method: 'ai_bill',
      },
      sessionSecret
    );

    const res2 = await fetch(`${baseUrl}/api/orders/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gasUrl: mockGasUrl,
        paymentProofToken: proofToken2,
        payload: {
          daThanhToanDu: true,
          order_code: 'BT2412-TESTTAB2',
          sheet_tab: 'Đợt Tết 2027',
          customer_name: 'Khách Test 2',
          customer_contact: '0909333444',
          order_subtotal: 115000,
          sheet_rows: [['Khách Test 2', 'D01 - Mèo Dodo', 'DODO · Chọn chất: Kem mềm', 1, 115000, 115000]],
        },
      }),
    });
    assert.equal(res2.status, 200);
    assert.equal(forwardedTabs[1], 'Đợt Tết 2027');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevSecret !== undefined) process.env.ADMIN_SESSION_SECRET = prevSecret;
    else delete process.env.ADMIN_SESSION_SECRET;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});


