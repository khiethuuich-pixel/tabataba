import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { BURI_APPS_SCRIPT_CODE, DEFAULT_SHOP_SETTINGS, STOREFRONT_BRAND_PAGES } from '../data/catalog.ts';
import { createApiApp } from './createApiApp.ts';
import { createPaymentProofToken } from './paymentProof.ts';
import {
  resolveBrandPageForOrderRow,
  validateOrderAvailability,
} from './storeGuard.ts';

test('resolveBrandPageForOrderRow accurately maps T/Q/D/M codes and brand notes to owning brands', () => {
  const qPage = resolveBrandPageForOrderRow(
    'Q03 - Hoa mộc tháng 10 (Túi cảm giác da)',
    'Đồ bóp của bạn Q · Vỏ giòn · Lực tay: Hãng chưa ghi mức cụ thể',
    STOREFRONT_BRAND_PAGES
  );
  assert.equal(qPage?.brandId, 'brand_do_bop_cua_ban_q');

  const dPage = resolveBrandPageForOrderRow(
    'D16 - Daifuku chuột',
    'DODO · Chọn chất: Nougat · 7000–10000',
    STOREFRONT_BRAND_PAGES
  );
  assert.equal(dPage?.brandId, 'brand_dodo');

  const tPage = resolveBrandPageForOrderRow(
    'T01 - Mèo hồng',
    '0707TOYCLUB',
    STOREFRONT_BRAND_PAGES
  );
  assert.equal(tPage?.brandId, 'brand_0707toyclub');

  const mPage = resolveBrandPageForOrderRow(
    'MẪU 04 - Bánh gạo nhỏ',
    'Phô mai sữa dừa',
    STOREFRONT_BRAND_PAGES
  );
  assert.equal(mPage?.brandId, 'brand_an_khoai_mon');

  const lPage = resolveBrandPageForOrderRow(
    'L01 - Mèo bưởi hồng',
    'Lộ Lạc Lạc · Bùn kem sữa',
    STOREFRONT_BRAND_PAGES
  );
  assert.equal(lPage?.brandId, 'brand_lo_lac_lac');

  const lCodeOnlyPage = resolveBrandPageForOrderRow(
    'L21 - Kẹo sữa nho thỏ phủ đường',
    '',
    STOREFRONT_BRAND_PAGES
  );
  assert.equal(lCodeOnlyPage?.brandId, 'brand_lo_lac_lac');

  assert.equal(
    resolveBrandPageForOrderRow('Món quà tặng riêng', 'Khác', STOREFRONT_BRAND_PAGES),
    null
  );
});

test('validateOrderAvailability blocks default-hidden Đồ bóp của bạn Q and DODO, upcoming/expired brands, and closed store', () => {
  const now = 1_770_000_000_000;
  const qRow = ['Nguyễn Trần Bảo Ngọc', 'Q03 - Hoa mộc tháng 10 (Túi cảm giác da)', 'Đồ bóp của bạn Q · Vỏ giòn', 1, '131.000'];
  const dRow = ['Khách A', 'D16 - Daifuku chuột', 'DODO · Chọn chất: Nougat', 1, '142.000'];
  const tRow = ['Khách T', 'T01 - Mèo hồng', '0707TOYCLUB', 1, '120.000'];
  const lRow = ['Khách B', 'L01 - Mèo bưởi hồng', 'Lộ Lạc Lạc · Bùn kem sữa', 1, '177.000'];

  // Default controls hide Lộ Lạc Lạc, Đồ bóp của bạn Q, and DODO; keep 0707TOYCLUB and Ăn Khoai Môn open
  const qDefaultBlocked = validateOrderAvailability({
    rows: [qRow],
    schedule: null,
    shopSettings: null,
    nowMs: now,
  });
  assert.equal(qDefaultBlocked.ok, false);
  assert.equal(qDefaultBlocked.code, 'BRAND_UNAVAILABLE');
  assert.equal(qDefaultBlocked.brandId, 'brand_do_bop_cua_ban_q');
  assert.equal(qDefaultBlocked.reason, 'hidden');

  const dDefaultBlocked = validateOrderAvailability({
    rows: [dRow],
    schedule: null,
    shopSettings: null,
    nowMs: now,
  });
  assert.equal(dDefaultBlocked.ok, false);
  assert.equal(dDefaultBlocked.code, 'BRAND_UNAVAILABLE');
  assert.equal(dDefaultBlocked.brandId, 'brand_dodo');
  assert.equal(dDefaultBlocked.reason, 'hidden');

  const tDefaultAllowed = validateOrderAvailability({
    rows: [tRow],
    schedule: null,
    shopSettings: null,
    nowMs: now,
  });
  assert.equal(tDefaultAllowed.ok, true);

  const t02SoldOutBlocked = validateOrderAvailability({
    rows: [['Khách T', 'T02 - Thỏ siêu mini', '0707TOYCLUB', 1, '36.000']],
    schedule: null,
    shopSettings: null,
    nowMs: now,
  });
  assert.equal(t02SoldOutBlocked.ok, false);
  assert.equal(t02SoldOutBlocked.code, 'BRAND_UNAVAILABLE');
  assert.equal(t02SoldOutBlocked.brandId, 'brand_0707toyclub');
  assert.match(t02SoldOutBlocked.message || '', /đã bán hết/i);

  const lDefaultBlocked = validateOrderAvailability({
    rows: [lRow],
    schedule: null,
    shopSettings: null,
    nowMs: now,
  });
  assert.equal(lDefaultBlocked.ok, false);
  assert.equal(lDefaultBlocked.code, 'BRAND_UNAVAILABLE');
  assert.equal(lDefaultBlocked.brandId, 'brand_lo_lac_lac');
  assert.equal(lDefaultBlocked.reason, 'hidden');

  // Scheduled upcoming brand is blocked
  const upcomingBlocked = validateOrderAvailability({
    rows: [qRow],
    schedule: null,
    shopSettings: {
      brandControls: {
        ...DEFAULT_SHOP_SETTINGS.brandControls,
        brand_do_bop_cua_ban_q: { enabled: true, openAtMs: now + 60_000 },
      },
    },
    nowMs: now,
  });
  assert.equal(upcomingBlocked.ok, false);
  assert.equal(upcomingBlocked.reason, 'scheduled_upcoming');

  // Expired brand is blocked
  const expiredBlocked = validateOrderAvailability({
    rows: [dRow],
    schedule: null,
    shopSettings: {
      brandControls: {
        ...DEFAULT_SHOP_SETTINGS.brandControls,
        brand_dodo: { enabled: true, closeAtMs: now - 1000 },
      },
    },
    nowMs: now,
  });
  assert.equal(expiredBlocked.ok, false);
  assert.equal(expiredBlocked.reason, 'expired');

  // Closed global store blocks even open brands
  const storeClosed = validateOrderAvailability({
    rows: [dRow],
    schedule: { mode: 'manual_closed', closeAtMs: 0, batchLabel: 'DODO', closedMessage: 'Đóng' },
    shopSettings: null,
    nowMs: now,
  });
  assert.equal(storeClosed.ok, false);
  assert.equal(storeClosed.code, 'STORE_CLOSED');
});

test('brandControls persist via Apps Script v4 across Vercel cold starts and POST /api/orders/sync enforces them strictly', async () => {
  assert.ok(BURI_APPS_SCRIPT_CODE.includes('store_state_supported: true'));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes("action === 'store_state_get'"));
  assert.ok(BURI_APPS_SCRIPT_CODE.includes("action === 'store_state_save'"));
  assert.ok(
    BURI_APPS_SCRIPT_CODE.includes(
      'Math.round(Number(data.paid_amount || 0)) !== Math.round(Number(data.order_subtotal || 0))'
    )
  );
  assert.doesNotThrow(() => new Function(BURI_APPS_SCRIPT_CODE));

  const tmpDir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-state1-'));
  const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-state2-'));
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  const prevSecret = process.env.ADMIN_SESSION_SECRET;
  process.env.ADMIN_USERNAME = 'stateadmin';
  process.env.ADMIN_PASSWORD = 'StatePassword123!';
  process.env.ADMIN_SESSION_SECRET = 'state-sync-test-secret-0123456789';
  const sessionSecret = crypto
    .createHash('sha256')
    .update(process.env.ADMIN_SESSION_SECRET, 'utf8')
    .digest();

  const cloudProps: {
    shopSettings: Record<string, unknown> | null;
    schedule: Record<string, unknown> | null;
    ruleDeck: unknown[] | null;
  } = { shopSettings: null, schedule: null, ruleDeck: null };
  let expectedVaultKey = '';
  let orderWrites = 0;

  const mockGasFetch: typeof fetch = async (_url, init) => {
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    if (body.action === 'store_state_get') {
      return new Response(
        JSON.stringify({
          ok: true,
          store_state_supported: true,
          ...cloudProps,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (body.action === 'store_state_save') {
      if (!expectedVaultKey || body.vault_key !== expectedVaultKey) {
        return new Response(
          JSON.stringify({ ok: false, code: 'UNAUTHORIZED_VAULT_KEY', store_state_supported: true }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (body.shopSettings) cloudProps.shopSettings = body.shopSettings as Record<string, unknown>;
      if (body.schedule) cloudProps.schedule = body.schedule as Record<string, unknown>;
      if (Array.isArray(body.ruleDeck)) cloudProps.ruleDeck = body.ruleDeck;
      return new Response(
        JSON.stringify({
          ok: true,
          store_state_supported: true,
          ...cloudProps,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    orderWrites += 1;
    return new Response(
      JSON.stringify({ ok: true, rows_written: 1, message: 'OK' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const gasUrl = 'https://script.google.com/macros/s/AKfycbStoreStatePersistenceTest/exec';
  const app1 = createApiApp({ rootDir: tmpDir1, defaultGasUrl: gasUrl, gasFetch: mockGasFetch });
  const server1 = http.createServer(app1);
  await new Promise<void>((resolve) => server1.listen(0, '127.0.0.1', resolve));
  const url1 = `http://127.0.0.1:${(server1.address() as AddressInfo).port}`;

  let server2: http.Server | null = null;
  try {
    // 1. By default on fresh server, ordering Q03 is rejected with 409 BEFORE writing to Google Sheet
    const qProof = createPaymentProofToken(
      {
        orderCode: 'BT2512-Q03BLOCK',
        expectedAmount: 131000,
        verifiedAmount: 131000,
        method: 'ai_bill',
        txRef: 'REF-Q03',
      },
      sessionSecret
    );
    const blockedRes = await fetch(`${url1}/api/orders/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gasUrl,
        paymentProofToken: qProof,
        payload: {
          daThanhToanDu: true,
          order_code: 'BT2512-Q03BLOCK',
          sheet_tab: 'ORDER',
          customer_name: 'Nguyễn Trần Bảo Ngọc',
          customer_contact: '0900000511',
          order_subtotal: 131000,
          sheet_rows: [
            ['Nguyễn Trần Bảo Ngọc', 'Q03 - Hoa mộc tháng 10 (Túi cảm giác da)', 'Đồ bóp của bạn Q · Vỏ giòn', 1, '131.000', '131.000'],
          ],
        },
      }),
    });
    assert.equal(blockedRes.status, 409);
    assert.equal(orderWrites, 0);

    // 2. Login on Server 1, read vaultKey, and explicitly hide DODO while opening Đồ bóp của bạn Q
    const loginRes = await fetch(`${url1}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'stateadmin', password: 'StatePassword123!' }),
    });
    const { token } = (await loginRes.json()) as { token: string };
    const scriptRes = await fetch(`${url1}/api/admin/gas-script`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { script } = (await scriptRes.json()) as { script: string };
    const keyMatch = script.match(/ADMIN_VAULT_KEY = '([a-f0-9]{40})'/);
    assert.ok(keyMatch);
    expectedVaultKey = keyMatch[1];

    const saveRes = await fetch(`${url1}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        brandControls: {
          brand_0707toyclub: { enabled: true },
          brand_do_bop_cua_ban_q: { enabled: true },
          brand_dodo: { enabled: false },
          brand_an_khoai_mon: { enabled: false },
        },
        brandControlsUpdatedAtMs: Date.now(),
      }),
    });
    assert.equal(saveRes.status, 200);
    const saveJson = (await saveRes.json()) as { cloudSynced: boolean };
    assert.equal(saveJson.cloudSynced, true);

    // 3. Simulate Vercel cold start: kill Server 1, delete tmpDir1, boot fresh Server 2 on empty tmpDir2!
    await new Promise<void>((resolve) => server1.close(() => resolve()));
    fs.rmSync(tmpDir1, { recursive: true, force: true });

    const app2 = createApiApp({ rootDir: tmpDir2, defaultGasUrl: gasUrl, gasFetch: mockGasFetch });
    server2 = http.createServer(app2);
    await new Promise<void>((resolve) => server2!.listen(0, '127.0.0.1', resolve));
    const url2 = `http://127.0.0.1:${(server2.address() as AddressInfo).port}`;

    // Server 2 immediately serves the saved cloud brandControls
    const stateRes = await fetch(`${url2}/api/store/state`);
    const stateJson = (await stateRes.json()) as {
      shopSettings: { brandControls?: Record<string, { enabled: boolean }> };
    };
    assert.equal(stateJson.shopSettings?.brandControls?.brand_do_bop_cua_ban_q?.enabled, true);
    assert.equal(stateJson.shopSettings?.brandControls?.brand_dodo?.enabled, false);

    // Ordering D16 (now hidden via cloud) is rejected with 409 on fresh Server 2!
    const dProof = createPaymentProofToken(
      {
        orderCode: 'BT2512-D16BLOCK',
        expectedAmount: 142000,
        verifiedAmount: 142000,
        method: 'ai_bill',
        txRef: 'REF-D16',
      },
      sessionSecret
    );
    const dBlockedRes = await fetch(`${url2}/api/orders/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gasUrl,
        paymentProofToken: dProof,
        payload: {
          daThanhToanDu: true,
          order_code: 'BT2512-D16BLOCK',
          sheet_tab: 'ORDER',
          customer_name: 'Khách D',
          customer_contact: '0900000111',
          order_subtotal: 142000,
          sheet_rows: [['Khách D', 'D16 - Daifuku chuột', 'DODO · Chọn chất: Nougat', 1, '142.000', '142.000']],
        },
      }),
    });
    assert.equal(dBlockedRes.status, 409);
    assert.equal(orderWrites, 0);

    // Overpaid bill proof (187k for 131k order) must be rejected with 403!
    const overpaidProof = createPaymentProofToken(
      {
        orderCode: 'BT2512-Q03OVER',
        expectedAmount: 187000,
        verifiedAmount: 187000,
        method: 'ai_bill',
        txRef: 'REF-OVERPAID',
      },
      sessionSecret
    );
    const overpaidRes = await fetch(`${url2}/api/orders/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gasUrl,
        paymentProofToken: overpaidProof,
        payload: {
          daThanhToanDu: true,
          order_code: 'BT2512-Q03OVER',
          sheet_tab: 'ORDER',
          customer_name: 'Nguyễn Trần Bảo Ngọc',
          customer_contact: '0900000511',
          order_subtotal: 131000,
          sheet_rows: [
            ['Nguyễn Trần Bảo Ngọc', 'Q03 - Hoa mộc tháng 10 (Túi cảm giác da)', 'Đồ bóp của bạn Q · Vỏ giòn', 1, '131.000', '131.000'],
          ],
        },
      }),
    });
    assert.equal(overpaidRes.status, 403);
    assert.equal(orderWrites, 0);

    // Ordering Q03 (now explicitly enabled via cloud) succeeds on fresh Server 2!
    const qOkRes = await fetch(`${url2}/api/orders/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gasUrl,
        paymentProofToken: qProof,
        payload: {
          daThanhToanDu: true,
          order_code: 'BT2512-Q03BLOCK',
          sheet_tab: 'ORDER',
          customer_name: 'Nguyễn Trần Bảo Ngọc',
          customer_contact: '0900000511',
          order_subtotal: 131000,
          sheet_rows: [
            ['Nguyễn Trần Bảo Ngọc', 'Q03 - Hoa mộc tháng 10 (Túi cảm giác da)', 'Đồ bóp của bạn Q · Vỏ giòn', 1, '131.000', '131.000'],
          ],
        },
      }),
    });
    assert.equal(qOkRes.status, 200);
    assert.equal(orderWrites, 1);
  } finally {
    try {
      await new Promise<void>((resolve) => server1.close(() => resolve()));
    } catch {
      // already closed
    }
    if (server2) {
      await new Promise<void>((resolve) => server2!.close(() => resolve()));
    }
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    else delete process.env.ADMIN_USERNAME;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    else delete process.env.ADMIN_PASSWORD;
    if (prevSecret !== undefined) process.env.ADMIN_SESSION_SECRET = prevSecret;
    else delete process.env.ADMIN_SESSION_SECRET;
    fs.rmSync(tmpDir1, { recursive: true, force: true });
    fs.rmSync(tmpDir2, { recursive: true, force: true });
  }
});
