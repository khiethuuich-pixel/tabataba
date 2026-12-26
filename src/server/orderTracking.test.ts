import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractMaskedCustomerIdentity,
  parseAllowedGoogleSheetId,
  parseCsvMatrix,
  parseSheetAmountVnd,
  parseSheetRowsToTrackedOrders,
  sanitizeTrackedOrdersFromApi,
} from './orderTracking.ts';

test('extractMaskedCustomerIdentity exposes ONLY customer name and last 3 digits of phone', () => {
  const r1 = extractMaskedCustomerIdentity('Minh Anh (0912345678) [BT1912-DPS6489A]');
  assert.equal(r1.customerName, 'Minh Anh');
  assert.equal(r1.phoneLast3, '678');
  assert.equal(r1.maskedCustomerLabel, 'Minh Anh (***678)');
  assert.equal(r1.maskedCustomerLabel.includes('0912345'), false);

  const r2 = extractMaskedCustomerIdentity('oo (123456789)');
  assert.equal(r2.customerName, 'oo');
  assert.equal(r2.phoneLast3, '789');
  assert.equal(r2.maskedCustomerLabel, 'oo (***789)');

  const r3 = extractMaskedCustomerIdentity('Ngọc Hà (https://facebook.com/ngocha.private)');
  assert.equal(r3.customerName, 'Ngọc Hà');
  assert.equal(r3.phoneLast3, '');
  assert.equal(r3.maskedCustomerLabel, 'Ngọc Hà');
  assert.equal(r3.maskedCustomerLabel.includes('facebook'), false);
});

test('parseSheetRowsToTrackedOrders groups multi-row orders, masks phone numbers, and maps live Sheet statuses', () => {
  const csv = [
    'Tên khách,Tên sản phẩm,Ghi chú chất,Số lượng,Giá ord,Tổng tiền/khách,Đã CK,Đã đặt hàng,Hãng đã chuyển phát,Đã về kho,Tổng số món/khách,Đã huỷ,Đã hoàn tiền,Hình Bill CK,Link Bill',
    '"oo (123456789)","MẪU 04 - Bánh gạo nhỏ","Phô mai sữa dừa",1,91.000,TRUE,FALSE,FALSE,FALSE,2,FALSE,FALSE,"",""',
    '"","MẪU 31 - Cuộn ống","Sữa lạnh rượu gạo",1,137.000,TRUE,FALSE,FALSE,FALSE,,FALSE,FALSE,"",""',
    '"Lan Chi (0988777123) [BT1912-ABC12345]","MẪU 02 - Toast phô mai dừa","Phô mai sữa dừa",2,126.000,252.000,TRUE,TRUE,TRUE,FALSE,2,FALSE,FALSE,"","https://drive.google.com/file/d/SECRET/view"',
  ].join('\n');

  const matrix = parseCsvMatrix(csv);
  const orders = parseSheetRowsToTrackedOrders(matrix, 'Ăn Khoai Môn');
  assert.equal(orders.length, 2);

  // Newest order first (Lan Chi)
  assert.equal(orders[0].customerName, 'Lan Chi');
  assert.equal(orders[0].phoneLast3, '123');
  assert.equal(orders[0].maskedCustomerLabel, 'Lan Chi (***123)');
  assert.equal(orders[0].stage, 'shipped');
  assert.equal(orders[0].items.length, 1);
  assert.equal(orders[0].items[0].productName, 'MẪU 02 - Toast phô mai dừa');
  assert.equal(orders[0].items[0].textureNote, 'Phô mai sữa dừa');
  assert.equal(orders[0].items[0].qty, 2);
  assert.equal(orders[0].totalAmount, 252000);

  // Ensure zero full phone or Drive link leaks anywhere in serialized JSON
  const serialized = JSON.stringify(orders);
  assert.equal(serialized.includes('0988777'), false);
  assert.equal(serialized.includes('123456'), false);
  assert.equal(serialized.includes('drive.google.com'), false);

  // Older order (oo) grouped 2 items properly (legacy 12-col detection too!)
  assert.equal(orders[1].customerName, 'oo');
  assert.equal(orders[1].phoneLast3, '789');
  assert.equal(orders[1].items.length, 2);
  assert.equal(orders[1].totalAmount, 228000);
  assert.equal(orders[1].stage, 'paid');
});

test('parseSheetAmountVnd parses Vietnamese sheet numbers and sanitizeTrackedOrdersFromApi preserves totalAmount', () => {
  assert.equal(parseSheetAmountVnd(258000), 258000);
  assert.equal(parseSheetAmountVnd('258.000'), 258000);
  assert.equal(parseSheetAmountVnd('1,250,000₫'), 1250000);
  assert.equal(parseSheetAmountVnd('115000đ'), 115000);
  assert.equal(parseSheetAmountVnd('TRUE'), 0);
  assert.equal(parseSheetAmountVnd(''), 0);

  const sanitized = sanitizeTrackedOrdersFromApi(
    [
      {
        customerName: 'Đinh Thư (0869868452)',
        totalAmount: '258.000',
        paid: true,
        items: [
          { productName: 'D13 - Tiramisu nguyên bản mini', textureNote: 'DODO', qty: 1, unitPrice: '111.000', paid: true },
          { productName: 'T02 - Thỏ siêu mini', textureNote: '0707TOYCLUB', qty: 1, unitPrice: '36.000', paid: true },
          { productName: 'D49 - Tiramisu dâu mini', textureNote: 'DODO', qty: 1, unitPrice: '111.000', paid: true },
        ],
      },
    ],
    'ORDER'
  );
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].totalAmount, 258000);
  assert.equal(sanitized[0].items[0].unitPrice, 111000);
});

test('sanitizeTrackedOrdersFromApi re-masks untrusted GAS payloads and parseAllowedGoogleSheetId validates Sheet IDs', () => {
  const safe = sanitizeTrackedOrdersFromApi(
    [
      {
        customerName: 'Minh Thư (0901234999)',
        phoneLast3: '0901234999',
        paid: true,
        ordered: true,
        items: [{ productName: 'MẪU 01 - Ngôi sao', textureNote: 'Phô mai sữa dừa', qty: 1, paid: true, ordered: true }],
      },
    ],
    'Ăn Khoai Môn'
  );
  assert.equal(safe.length, 1);
  assert.equal(safe[0].customerName, 'Minh Thư');
  assert.equal(safe[0].phoneLast3, '999');
  assert.equal(safe[0].maskedCustomerLabel, 'Minh Thư (***999)');
  assert.equal(JSON.stringify(safe).includes('0901234'), false);

  assert.equal(parseAllowedGoogleSheetId('1FIZ5VAM2yFn0ZMCId_hguACY0_KDIWwUrKQxkGjrlZ0'), '1FIZ5VAM2yFn0ZMCId_hguACY0_KDIWwUrKQxkGjrlZ0');
  assert.equal(
    parseAllowedGoogleSheetId('https://docs.google.com/spreadsheets/d/1FIZ5VAM2yFn0ZMCId_hguACY0_KDIWwUrKQxkGjrlZ0/edit#gid=0'),
    '1FIZ5VAM2yFn0ZMCId_hguACY0_KDIWwUrKQxkGjrlZ0'
  );
  assert.equal(parseAllowedGoogleSheetId('https://evil.example.com/spreadsheets/d/1FIZ5VAM2yFn0ZMCId_hguACY0_KDIWwUrKQxkGjrlZ0/edit'), null);
  assert.equal(parseAllowedGoogleSheetId('../secret'), null);
});

test('GET /api/orders/track uses Apps Script v4 primary path, blocks KhoAdmin tab, and masks sensitive phone digits', async () => {
  const { createApiApp } = await import('./createApiApp.ts');
  const requestedTabs: string[] = [];

  const mockFetch = (async (_url: unknown, init?: RequestInit) => {
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    requestedTabs.push(String(body.sheet_tab || ''));
    return new Response(
      JSON.stringify({
        ok: true,
        tracker_supported: true,
        sheet_tab: 'Ăn Khoai Môn',
        orders: [
          {
            id: 'r4',
            customerName: 'Minh Anh (0912345678)',
            phoneLast3: '0912345678',
            totalQty: 2,
            paid: true,
            ordered: true,
            shipped: false,
            arrived: false,
            cancelled: false,
            refunded: false,
            items: [
              {
                productName: 'MẪU 04 - Bánh gạo nhỏ',
                textureNote: 'Phô mai sữa dừa',
                qty: 2,
                paid: true,
                ordered: true,
              },
            ],
          },
        ],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  }) as typeof fetch;

  const app = createApiApp({ gasFetch: mockFetch });
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    // Attempt to query private KhoAdmin tab -> must be redirected to default public sheet tab
    const res = await fetch(`${baseUrl}/api/orders/track?sheetTab=KhoAdmin`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const json = (await res.json()) as {
      ok: boolean;
      source: string;
      sheetTab: string;
      orders: Array<{
        customerName: string;
        phoneLast3: string;
        maskedCustomerLabel: string;
        stage: string;
        items: Array<{ productName: string; textureNote: string; qty: number }>;
      }>;
    };

    assert.equal(json.ok, true);
    assert.equal(json.source, 'apps_script');
    assert.equal(requestedTabs[0], 'ORDER');
    assert.equal(json.orders.length, 1);
    assert.equal(json.orders[0].customerName, 'Minh Anh');
    assert.equal(json.orders[0].phoneLast3, '678');
    assert.equal(json.orders[0].maskedCustomerLabel, 'Minh Anh (***678)');
    assert.equal(json.orders[0].stage, 'ordered');
    assert.equal(json.orders[0].items[0].productName, 'MẪU 04 - Bánh gạo nhỏ');
    assert.equal(json.orders[0].items[0].textureNote, 'Phô mai sữa dừa');

    const rawBody = JSON.stringify(json);
    assert.equal(rawBody.includes('0912345'), false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('GET /api/orders/track falls back to Google Sheet GViz CSV when Apps Script does not support tracker yet', async () => {
  const { createApiApp } = await import('./createApiApp.ts');

  const mockFetch = (async (url: unknown) => {
    const href = String(url);
    if (href.includes('script.google.com')) {
      return new Response(JSON.stringify({ ok: false, message: 'legacy v3' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (href.includes('docs.google.com/spreadsheets/d/')) {
      const csv = [
        'Tên khách,Tên sản phẩm,Ghi chú chất,Số lượng,Giá ord,Tổng tiền/khách,Đã CK,Đã đặt hàng,Hãng đã chuyển phát,Đã về kho,Tổng số món/khách,Đã huỷ,Đã hoàn tiền',
        '"Thảo Vy (0909888456) [BT1912-XYZ99]","MẪU 06 - Đầu mèo dâu tây","Sữa lạnh rượu gạo",1,126.000,126.000,TRUE,TRUE,TRUE,TRUE,1,FALSE,FALSE',
      ].join('\n');
      return new Response(csv, {
        status: 200,
        headers: { 'content-type': 'text/csv; charset=utf-8' },
      });
    }
    return new Response('not found', { status: 404 });
  }) as typeof fetch;

  const app = createApiApp({ gasFetch: mockFetch });
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const res = await fetch(`${baseUrl}/api/orders/track?sheetTab=${encodeURIComponent('Ăn Khoai Môn')}`);
    assert.equal(res.status, 200);
    const json = (await res.json()) as {
      ok: boolean;
      source: string;
      orders: Array<{
        customerName: string;
        phoneLast3: string;
        stage: string;
        items: Array<{ productName: string; textureNote: string; qty: number }>;
      }>;
    };

    assert.equal(json.ok, true);
    assert.equal(json.source, 'google_sheet_csv');
    assert.equal(json.orders.length, 1);
    assert.equal(json.orders[0].customerName, 'Thảo Vy');
    assert.equal(json.orders[0].phoneLast3, '456');
    assert.equal(json.orders[0].stage, 'arrived');
    assert.equal(json.orders[0].items[0].productName, 'MẪU 06 - Đầu mèo dâu tây');
    assert.equal(json.orders[0].items[0].textureNote, 'Sữa lạnh rượu gạo');
    assert.equal(JSON.stringify(json).includes('0909888'), false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('parseSheetRowsToTrackedOrders reads col P shopNote safely and excludes cancelled/refunded items from totals & qty', async () => {
  const { sanitizeShopNote, buildAdminOrderItemsSummary, sanitizeAdminOrderUpdateInput } = await import(
    './orderTracking.ts'
  );
  assert.equal(
    sanitizeShopNote('Đổi sang D05\nGọi 0912345678 https://drive.google.com/file/d/SECRET/view'),
    'Đổi sang D05\nGọi ***678'
  );

  // Header on row 3 (real Buri Tabadi v2 formatted layout) with col P "Ghi chú shop"
  const matrix = [
    ['BURI TABADI - ORDER'],
    ['Order: DODO'],
    [
      'Tên khách',
      'Tên sản phẩm',
      'Ghi chú chất',
      'Số lượng',
      'Giá ord',
      'Tổng tiền/khách',
      'Đã CK',
      'Đã đặt hàng',
      'Hãng đã chuyển phát',
      'Đã về kho',
      'Tổng số món/khách',
      'Đã huỷ',
      'Đã hoàn tiền',
      'Hình Bill CK',
      'Link Bill & Đối chiếu',
      'Ghi chú shop',
    ],
    // Partial cancellation: row 1 cancelled, row 2 active (also verifies CSV loop bug is fixed!)
    [
      'Mai Linh (0911222333) [BT2612-SWAP01]',
      'D02 - Mèo hết hàng',
      'DODO',
      1,
      '100.000',
      '250.000',
      'TRUE',
      'FALSE',
      'FALSE',
      'FALSE',
      2,
      'TRUE',
      'FALSE',
      'SECRET_IMG',
      'https://drive.google.com/file/d/SECRET_BILL/view',
      'D02 hết hàng, đã đổi sang D05',
    ],
    [
      '',
      'D05 - Mèo kem mềm',
      'DODO',
      1,
      '150.000',
      '',
      'TRUE',
      'TRUE',
      'FALSE',
      'FALSE',
      '',
      'FALSE',
      'FALSE',
      '',
      '',
      'Khách chọn bản mềm',
    ],
    // Fully refunded order
    [
      'Bảo Trâm (0988111222) [BT2612-REF01]',
      'D10 - Bánh hết',
      'DODO',
      2,
      '120.000',
      '240.000',
      'TRUE',
      'FALSE',
      'FALSE',
      'FALSE',
      2,
      'FALSE',
      'TRUE',
      '',
      '',
      'Hãng huỷ mẫu, đã hoàn 100%',
    ],
    ['TỔNG SỐ MÓN ORDER', '', '', 4],
  ];

  const orders = parseSheetRowsToTrackedOrders(matrix, 'DODO');
  assert.equal(orders.length, 2);

  // Newest first: Bảo Trâm (fully refunded)
  const refunded = orders[0];
  assert.equal(refunded.customerName, 'Bảo Trâm');
  assert.equal(refunded.totalQty, 0);
  assert.equal(refunded.excludedQty, 2);
  assert.equal(refunded.totalAmount, 0);
  assert.equal(refunded.originalTotalAmount, 240000);
  assert.equal(refunded.stage, 'refunded');
  assert.equal(refunded.shopNote, 'Hãng huỷ mẫu, đã hoàn 100%');

  // Partial cancellation: Mai Linh
  const swapped = orders[1];
  assert.equal(swapped.customerName, 'Mai Linh');
  assert.equal(swapped.totalQty, 1);
  assert.equal(swapped.excludedQty, 1);
  assert.equal(swapped.totalAmount, 150000);
  assert.equal(swapped.originalTotalAmount, 250000);
  assert.equal(swapped.stage, 'ordered');
  assert.equal(swapped.cancelled, false);
  assert.equal(swapped.shopNote, 'D02 hết hàng, đã đổi sang D05');
  assert.equal(swapped.items[1].shopNote, 'Khách chọn bản mềm');

  // Privacy guard: zero image/Drive URL/full phone leaked
  const jsonText = JSON.stringify(orders);
  assert.equal(jsonText.includes('SECRET_IMG'), false);
  assert.equal(jsonText.includes('SECRET_BILL'), false);
  assert.equal(jsonText.includes('0911222'), false);

  // Check admin order sanitizer + summary builder
  const parsedUpdate = sanitizeAdminOrderUpdateInput({
    sheetTab: 'DODO',
    startRow: 4,
    originalRowCount: 2,
    orderCode: 'bt2612-swap01',
    expectedCustomerLabel: 'Mai Linh (0911222333) [BT2612-SWAP01]',
    shopNote: 'Đã đổi sang D05',
    vaultNote: 'Nội bộ: khách bù 0đ',
    items: [
      { productName: 'D02 - Mèo hết', textureNote: 'DODO', qty: 1, unitPrice: 100000, cancelled: true },
      { productName: 'D05 - Mèo kem mềm', textureNote: 'DODO', qty: 1, unitPrice: 150000, paid: true, ordered: true },
    ],
  });
  assert.equal(parsedUpdate.ok, true);
  if (parsedUpdate.ok) {
    assert.equal(parsedUpdate.payload.orderCode, 'BT2612-SWAP01');
    const summary = buildAdminOrderItemsSummary(parsedUpdate.payload.items, parsedUpdate.payload.shopNote);
    assert.match(summary, /\[ĐÃ HUỶ\]/);
    assert.match(summary, /Ghi chú shop: Đã đổi sang D05/);
  }
});

test('GET/PUT /api/admin/orders require admin auth and sync Sheet + local vault cache', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { createApiApp } = await import('./createApiApp.ts');
  const { BURI_APPS_SCRIPT_CODE } = await import('../data/catalog.ts');

  // Ensure generated Apps Script has valid JavaScript syntax
  assert.doesNotThrow(() => new Function(BURI_APPS_SCRIPT_CODE));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-order-edit-'));
  let capturedVaultKey = '';
  let lastAction = '';
  let updatedPayload: Record<string, unknown> = {};
  const remoteOrders = [
    {
      id: 'adm_4_333',
      sheetTab: 'DODO',
      startRow: 4,
      rowCount: 1,
      orderCode: 'BT2612-EDIT01',
      customerLabel: 'Khách A (0911222333) [BT2612-EDIT01]',
      customerName: 'Khách A',
      phoneLast3: '333',
      totalAmount: 115000,
      shopNote: '',
      vaultNote: '',
      items: [
        {
          productName: 'D01 - Mèo Dodo',
          textureNote: 'DODO',
          qty: 1,
          unitPrice: 115000,
          paid: true,
          ordered: false,
          shipped: false,
          arrived: false,
          cancelled: false,
          refunded: false,
          shopNote: '',
        },
      ],
    },
  ];

  const mockFetch = (async (_url: unknown, init?: RequestInit) => {
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    lastAction = String(body.action || '');
    capturedVaultKey = String(body.vault_key || '');

    if (lastAction === 'admin_orders_list') {
      return new Response(
        JSON.stringify({
          ok: true,
          order_edit_supported: true,
          shop_note_supported: true,
          sheet_tab: 'DODO',
          available_tabs: ['ORDER', 'DODO'],
          orders: remoteOrders,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (lastAction === 'admin_order_update') {
      updatedPayload = body;
      const items = (body.items as Array<Record<string, unknown>>) || [];
      remoteOrders[0] = {
        ...remoteOrders[0],
        rowCount: items.length,
        shopNote: String(body.shop_note || ''),
        vaultNote: String(body.vault_note || ''),
        items: items.map((it) => ({
          productName: String(it.productName || ''),
          textureNote: String(it.textureNote || ''),
          qty: Number(it.qty || 1),
          unitPrice: Number(it.unitPrice || 0),
          paid: Boolean(it.paid),
          ordered: Boolean(it.ordered),
          shipped: Boolean(it.shipped),
          arrived: Boolean(it.arrived),
          cancelled: Boolean(it.cancelled),
          refunded: Boolean(it.refunded),
          shopNote: String(it.shopNote || ''),
        })),
      };
      return new Response(
        JSON.stringify({
          ok: true,
          order_edit_supported: true,
          shop_note_supported: true,
          vault_synced: true,
          vault_item: {
            itemId: 'ord_BT2612-EDIT01',
            category: 'order_bill',
            title: 'BT2612-EDIT01 · Khách A',
            customerName: 'Khách A',
            customerContact: '0911222333',
            orderCode: 'BT2612-EDIT01',
            amountVnd: 115000,
            txRef: '',
            itemsSummary: 'updated',
            note: String(body.vault_note || ''),
            status: 'ordered',
            imageUrl: '',
            billDriveUrl: '',
            hasServerImage: false,
            createdAtMs: Date.now(),
            updatedAtMs: Date.now(),
          },
          order: remoteOrders[0],
          sheet_tab: 'DODO',
          available_tabs: ['ORDER', 'DODO'],
          orders: remoteOrders,
          message: 'Đã cập nhật đơn hàng và đồng bộ KhoAdmin.',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ ok: false }), { status: 404 });
  }) as typeof fetch;

  const app = createApiApp({ rootDir: tmpDir, gasFetch: mockFetch });
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // Unauthenticated access must fail with 401
    const unauthRes = await fetch(`${baseUrl}/api/admin/orders?sheetTab=DODO`);
    assert.equal(unauthRes.status, 401);

    // Claim admin session
    const claimRes = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'immdin', password: 'StrongPassword123!' }),
    });
    const claimJson = (await claimRes.json()) as { token: string };
    assert.ok(claimJson.token);

    // GET admin orders
    const listRes = await fetch(`${baseUrl}/api/admin/orders?sheetTab=DODO`, {
      headers: { Authorization: `Bearer ${claimJson.token}` },
    });
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as { editSupported: boolean; orders: Array<{ orderCode: string }> };
    assert.equal(listJson.editSupported, true);
    assert.equal(listJson.orders[0].orderCode, 'BT2612-EDIT01');
    assert.ok(capturedVaultKey.length >= 32);

    // PUT admin order update (cancel D01, add D05, add shopNote & vaultNote)
    const putRes = await fetch(`${baseUrl}/api/admin/orders`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimJson.token}`,
      },
      body: JSON.stringify({
        sheetTab: 'DODO',
        startRow: 4,
        originalRowCount: 1,
        orderCode: 'BT2612-EDIT01',
        expectedCustomerLabel: 'Khách A (0911222333) [BT2612-EDIT01]',
        shopNote: 'D01 hết hàng, đã đổi sang D05.',
        vaultNote: 'Đã nhắn xác nhận qua IG',
        items: [
          { productName: 'D01 - Mèo Dodo', textureNote: 'DODO', qty: 1, unitPrice: 115000, paid: true, cancelled: true },
          { productName: 'D05 - Mèo mới', textureNote: 'DODO', qty: 1, unitPrice: 120000, paid: true, ordered: true },
        ],
      }),
    });
    assert.equal(putRes.status, 200);
    const putJson = (await putRes.json()) as {
      ok: boolean;
      vaultSynced: boolean;
      order: { shopNote: string; vaultNote: string; totalActiveQty: number; excludedQty: number; totalActiveAmount: number };
    };
    assert.equal(putJson.ok, true);
    assert.equal(putJson.vaultSynced, true);
    assert.equal(putJson.order.shopNote, 'D01 hết hàng, đã đổi sang D05.');
    assert.equal(putJson.order.vaultNote, 'Đã nhắn xác nhận qua IG');
    assert.equal(putJson.order.totalActiveQty, 1);
    assert.equal(putJson.order.excludedQty, 1);
    assert.equal(putJson.order.totalActiveAmount, 120000);
    assert.equal(updatedPayload.shop_note, 'D01 hết hàng, đã đổi sang D05.');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('legacy Apps Script v4 works without re-deploy via Redis overlay + existing KhoAdmin vault_update while keeping vaultNote private', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { createApiApp } = await import('./createApiApp.ts');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-redis-overlay-'));
  const redisDb = new Map<string, string>();
  let vaultUpdatedNote = '';
  let vaultUpdatedSummary = '';

  const mockRedisFetch = (async (_url: unknown, init?: RequestInit) => {
    const cmd = typeof init?.body === 'string' ? (JSON.parse(init.body) as string[]) : [];
    const op = String(cmd[0] || '').toUpperCase();
    if (op === 'GET') {
      return new Response(JSON.stringify({ result: redisDb.get(cmd[1]) ?? null }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (op === 'SET') {
      redisDb.set(cmd[1], cmd[2]);
      return new Response(JSON.stringify({ result: 'OK' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (op === 'MGET') {
      return new Response(JSON.stringify({ result: cmd.slice(1).map((k) => redisDb.get(k) ?? null) }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ result: null }), { status: 200 });
  }) as typeof fetch;

  const mockGasFetch = (async (_url: unknown, init?: RequestInit) => {
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    const action = String(body.action || '');

    // Simulate OLD deployed Apps Script v4 (does NOT implement admin_orders_list / admin_order_update!)
    if (action === 'admin_orders_list' || action === 'admin_order_update') {
      return new Response(JSON.stringify({ ok: false, message: 'legacy v4' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (action === 'public_order_tracker') {
      return new Response(
        JSON.stringify({
          ok: true,
          tracker_supported: true,
          sheet_tab: 'DODO',
          orders: [
            {
              id: 'trk_4_888',
              customerName: 'Minh Ngọc (0912345888)',
              phoneLast3: '888',
              totalAmount: 220000,
              paid: true,
              items: [
                { productName: 'D02 - Mèo cũ hết', textureNote: 'DODO', qty: 1, unitPrice: 100000, paid: true },
                { productName: 'D05 - Mèo giữ', textureNote: 'DODO', qty: 1, unitPrice: 120000, paid: true },
              ],
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    if (action === 'vault_list') {
      return new Response(
        JSON.stringify({
          ok: true,
          vault_supported: true,
          items: [
            {
              itemId: 'ord_BT2612-OLDV4',
              category: 'order_bill',
              title: 'BT2612-OLDV4 · Minh Ngọc',
              customerName: 'Minh Ngọc',
              customerContact: '0912345888',
              orderCode: 'BT2612-OLDV4',
              amountVnd: 220000,
              note: 'Note cũ trong KhoAdmin',
              status: 'verified',
              createdAtMs: 1000,
              updatedAtMs: 1000,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    if (action === 'vault_update') {
      const item = (body.item || {}) as Record<string, unknown>;
      vaultUpdatedNote = String(item.note || '');
      vaultUpdatedSummary = String(item.itemsSummary || '');
      return new Response(
        JSON.stringify({ ok: true, vault_supported: true, item: { itemId: body.itemId, ...item }, items: [] }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({ ok: false }), { status: 404 });
  }) as typeof fetch;

  const app = createApiApp({
    rootDir: tmpDir,
    gasFetch: mockGasFetch,
    redisConfig: { url: 'http://127.0.0.1:9999', token: 'test-token' },
    redisFetch: mockRedisFetch,
  });
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const claimRes = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'immdin', password: 'StrongPassword123!' }),
    });
    const { token } = (await claimRes.json()) as { token: string };

    // GET admin orders uses legacy v4 + Redis overlay and returns editSupported: true!
    const listRes = await fetch(`${baseUrl}/api/admin/orders?sheetTab=DODO`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listJson = (await listRes.json()) as {
      editSupported: boolean;
      storageMode: string;
      orders: Array<{ id: string; startRow: number; orderCode: string; vaultNote: string; trackedId: string; originalFirstItem: string }>;
    };
    assert.equal(listJson.editSupported, true);
    assert.equal(listJson.storageMode, 'redis_overlay');
    assert.equal(listJson.orders[0].orderCode, 'BT2612-OLDV4');
    assert.equal(listJson.orders[0].vaultNote, 'Note cũ trong KhoAdmin');

    // PUT admin order updates Redis overlay + legacy KhoAdmin without re-deploying Apps Script
    const putRes = await fetch(`${baseUrl}/api/admin/orders`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        sheetTab: 'DODO',
        startRow: 0,
        originalRowCount: 2,
        orderCode: listJson.orders[0].orderCode,
        expectedCustomerLabel: 'Minh Ngọc (***888)',
        trackedId: listJson.orders[0].trackedId,
        originalFirstItem: listJson.orders[0].originalFirstItem,
        shopNote: 'D02 hết hàng, đã huỷ món này.',
        vaultNote: 'BI MAT NOI BO 999',
        items: [
          { productName: 'D02 - Mèo cũ hết', textureNote: 'DODO', qty: 1, unitPrice: 100000, paid: true, cancelled: true },
          { productName: 'D05 - Mèo giữ', textureNote: 'DODO', qty: 1, unitPrice: 120000, paid: true, ordered: true },
        ],
      }),
    });
    const putJson = (await putRes.json()) as { ok: boolean; storageMode: string; vaultSynced: boolean };
    assert.equal(putJson.ok, true);
    assert.equal(putJson.storageMode, 'redis_overlay');
    assert.equal(putJson.vaultSynced, true);
    assert.equal(vaultUpdatedNote, 'BI MAT NOI BO 999');
    assert.match(vaultUpdatedSummary, /\[ĐÃ HUỶ\]/);

    // Public Step 5 tracker immediately sees the shopNote and deducted totals, NEVER vaultNote/phone!
    const trackRes = await fetch(`${baseUrl}/api/orders/track?sheetTab=DODO`);
    const trackJson = (await trackRes.json()) as {
      orders: Array<{
        totalQty: number;
        excludedQty: number;
        totalAmount: number;
        stage: string;
        shopNote: string;
      }>;
    };
    assert.equal(trackJson.orders[0].totalQty, 1);
    assert.equal(trackJson.orders[0].excludedQty, 1);
    assert.equal(trackJson.orders[0].totalAmount, 120000);
    assert.equal(trackJson.orders[0].stage, 'ordered');
    assert.equal(trackJson.orders[0].shopNote, 'D02 hết hàng, đã huỷ món này.');
    const rawPublic = JSON.stringify(trackJson);
    assert.equal(rawPublic.includes('BI MAT NOI BO'), false);
    assert.equal(rawPublic.includes('0912345'), false);
    assert.equal(rawPublic.includes('BT2612-OLDV4'), false);

    // /api/store/state never exposes order overrides
    const stateRes = await fetch(`${baseUrl}/api/store/state`);
    const rawState = await stateRes.text();
    assert.equal(rawState.includes('BI MAT NOI BO'), false);
    assert.equal(rawState.includes('D02 hết hàng'), false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});


