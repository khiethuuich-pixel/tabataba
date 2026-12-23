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

