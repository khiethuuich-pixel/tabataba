import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_CHI_YU_YUAN_NIE_CATALOG,
  BUILT_IN_BRAND_LIBRARY,
  BURI_RULE_DECK,
  DEFAULT_SHOP_SETTINGS,
  DODO_CATALOG,
  DO_BOP_CUA_BAN_Q_CATALOG,
  LO_LAC_LAC_CATALOG,
  STOREFRONT_BRAND_PAGES,
  TOYCLUB_0707_CATALOG,
} from '../data/catalog';
import {
  buildStorefrontBrandPages,
  buildTrackedOrderBrandFilterOptions,
  buildVietQrEmvPayload,
  buildVietQrUrl,
  calculateCartSummary,
  calculateCloseAtFromDuration,
  canNavigateToRulePage,
  canUnlockAgreement,
  collectAllStorefrontProducts,
  collectBrandFilterNames,
  computeCartSignature,
  countCoreRulesRead,
  createOrderCode,
  evaluateBrandAvailability,
  evaluatePaymentGate,
  evaluateStoreSchedule,
  filterAndSortProducts,
  filterVisibleStorefrontBrandPages,
  findUnavailableCartItems,
  formatCountdownVi,
  formatOrderRowsForSheet,
  formatProductWeightLabel,
  getAllRulePartIds,
  getBrandTextureFilters,
  getProductTotalQtyInCart,
  groupRuleParts,
  hasActiveBrandTimers,
  isRulePageFullyRead,
  makeCartKey,
  mergeBrandLibrary,
  mergeRemoteStoreSchedule,
  mergeRemoteStoreSettings,
  normalizeBrandControls,
  paginateItems,
  parseCartKey,
  parseCatalogImport,
  pruneHiddenBrandItemsFromCart,
  resolveCatalogBrandPages,
  resolveEffectiveSheetTab,
  resolveRestoredOrderCode,
  resolveStepAccess,
  resolveTrackedItemBrand,
  resolveTrackedOrderBrands,
  resolveTrackedOrderTotalAmount,
  resolveTrackedProductImage,
  resolveVisibleBatchLabel,
  slugifyBrandId,
  UNASSIGNED_BRAND_FILTER,
  validateCustomerInfo,
} from './orderLogic';

test('catalog contains all 58 An Khoai Mon products across 5 groups with real photos', () => {
  assert.equal(AI_CHI_YU_YUAN_NIE_CATALOG.length, 58);
  assert.equal(AI_CHI_YU_YUAN_NIE_CATALOG[0].code, 'MẪU 01');
  assert.equal(AI_CHI_YU_YUAN_NIE_CATALOG[57].code, 'MẪU 58');
  assert.ok(AI_CHI_YU_YUAN_NIE_CATALOG.every((p) => Boolean(p.imageUrl && p.imageUrl.includes('assets/products/m'))));

  const m03 = AI_CHI_YU_YUAN_NIE_CATALOG.find((p) => p.id === 'M03');
  const m10 = AI_CHI_YU_YUAN_NIE_CATALOG.find((p) => p.id === 'M10');
  const m13 = AI_CHI_YU_YUAN_NIE_CATALOG.find((p) => p.id === 'M13');
  const m14 = AI_CHI_YU_YUAN_NIE_CATALOG.find((p) => p.id === 'M14');
  const m16 = AI_CHI_YU_YUAN_NIE_CATALOG.find((p) => p.id === 'M16');
  const m30 = AI_CHI_YU_YUAN_NIE_CATALOG.find((p) => p.id === 'M30');
  const m42 = AI_CHI_YU_YUAN_NIE_CATALOG.find((p) => p.id === 'M42');
  assert.equal(m03?.packagingNote, 'Túi nhám');
  assert.equal(m10?.weight, 185);
  assert.equal(m10?.price, 142000);
  assert.equal(m13?.name, 'Bánh kem dừa');
  assert.equal(m14?.name, 'Cuộn kem đôi');
  assert.equal(m14?.packagingNote, 'Túi nhám');
  assert.equal(m16?.group, 'Sữa Hokkaido');
  assert.equal(m16?.name, 'Hộp sữa');
  assert.equal(m30?.group, 'Sữa lạnh rượu gạo');
  assert.equal(m30?.name, 'Miếng sữa lạnh');
  assert.equal(m42?.group, 'Sữa bò');
  assert.equal(m42?.price, 137000);
});

test('sequential rule gate unlocks only after reading pages 1/3, 2/3, and 3/3', () => {
  assert.equal(canNavigateToRulePage(0, []), true);
  assert.equal(canNavigateToRulePage(1, []), false);
  assert.equal(canNavigateToRulePage(1, [0]), true);
  assert.equal(canNavigateToRulePage(2, [0]), false);
  assert.equal(canNavigateToRulePage(2, [0, 1]), true);
  assert.equal(canNavigateToRulePage(3, [0, 1, 2]), true);

  assert.equal(canUnlockAgreement([0]), false);
  assert.equal(canUnlockAgreement([0, 1]), false);
  assert.equal(canUnlockAgreement([0, 1, 3]), false); // reading appendix does not bypass page 3
  assert.equal(canUnlockAgreement([0, 1, 2]), true);
  assert.equal(countCoreRulesRead([0, 2, 3]), 2);
});

test('customer info validation blocks empty or short inputs', () => {
  const emptyErr = validateCustomerInfo({ name: '', contact: '', note: '' });
  assert.ok(emptyErr.name);
  assert.ok(emptyErr.contact);

  const okErr = validateCustomerInfo({ name: 'Minh Anh', contact: '0912345678', note: '' });
  assert.equal(Object.keys(okErr).length, 0);
});

test('dynamic pagination hides pagination for small groups and paginates large groups', () => {
  const suaBo = filterAndSortProducts(AI_CHI_YU_YUAN_NIE_CATALOG, {
    group: 'Sữa bò',
    search: '',
    sortBy: 'default',
    onlySelected: false,
    cart: {},
  });
  assert.equal(suaBo.length, 11);
  const smallPage = paginateItems(suaBo, 1, 12);
  assert.equal(smallPage.needsPagination, false);
  assert.equal(smallPage.totalPages, 1);
  assert.equal(smallPage.pageItems.length, 11);

  const phoMaiDua = filterAndSortProducts(AI_CHI_YU_YUAN_NIE_CATALOG, {
    group: 'Phô mai sữa dừa',
    search: '',
    sortBy: 'default',
    onlySelected: false,
    cart: {},
  });
  assert.equal(phoMaiDua.length, 15);
  const largePage1 = paginateItems(phoMaiDua, 1, 12);
  assert.equal(largePage1.needsPagination, true);
  assert.equal(largePage1.totalPages, 2);
  assert.equal(largePage1.pageItems.length, 12);
  const largePage2 = paginateItems(phoMaiDua, 2, 12);
  assert.equal(largePage2.pageItems.length, 3);
});

test('cart summary computes quantities, weights, subtotal, and estimated weight fee', () => {
  const summary = calculateCartSummary(
    AI_CHI_YU_YUAN_NIE_CATALOG,
    { M38: 2, M01: 1 },
    25000
  );
  assert.equal(summary.totalQty, 3);
  assert.equal(summary.totalWeightGram, 320); // 100*2 + 120
  assert.equal(summary.totalWeightKg, 0.32);
  assert.equal(summary.subtotalVnd, 298000); // 96000*2 + 106000
  assert.equal(summary.estimatedWeightFeeVnd, 8000);
});

test('VietQR URL and EMVCo NAPAS 247 payload encode bank, account, exact amount, and order code', () => {
  const code = createOrderCode(new Date('2026-12-18T10:00:00Z'), 1234);
  assert.match(code, /^BT1812-[A-Z2-9]{8}$/);
  const url = buildVietQrUrl(DEFAULT_SHOP_SETTINGS, 283000, code);
  assert.ok(url.includes('img.vietqr.io/image/VCB-9898902025-compact2.png'));
  assert.ok(url.includes('amount=283000'));
  assert.ok(url.includes(`addInfo=${code}`));

  const emv = buildVietQrEmvPayload(DEFAULT_SHOP_SETTINGS, 283000, code);
  assert.ok(emv.startsWith('000201010212'));
  assert.ok(emv.includes('A000000727'));
  assert.ok(emv.includes('970436')); // Vietcombank BIN
  assert.ok(emv.includes('9898902025'));
  assert.ok(emv.includes('5303704')); // VND currency
  assert.ok(emv.includes('5406283000')); // Exact amount
  assert.ok(emv.includes(code));
  assert.match(emv.slice(-8), /^6304[0-9A-F]{4}$/);
});

test('createOrderCode generates strictly unique, non-repeating codes even within the exact same millisecond', () => {
  const sameMoment = new Date('2026-12-19T08:30:15.123Z');
  const seen = new Set<string>();
  for (let i = 0; i < 500; i += 1) {
    const code = createOrderCode(sameMoment);
    assert.match(code, /^BT1912-[A-Z2-9]{8}$/);
    assert.equal(seen.has(code), false, `Duplicate code generated: ${code}`);
    seen.add(code);
  }
  assert.equal(seen.size, 500);
});

test('resolveRestoredOrderCode preserves orderCode across reloads when cart is unchanged and rotates when cart changes or expires', () => {
  const now = 1_798_368_000_000;
  const sig1 = computeCartSignature({ M03: 1, M02: 2 });
  const sig2 = computeCartSignature({ M02: 2, M03: 1, M05: 0 });
  assert.equal(sig1, 'M02:2|M03:1');
  assert.equal(sig2, sig1);

  const snapshot = {
    orderCode: 'BT2712-ATXZUQQP',
    cartSignature: sig1,
    updatedAtMs: now - 60_000,
  };

  // Reload with identical cart restores the exact same orderCode
  assert.equal(
    resolveRestoredOrderCode({
      snapshot,
      cart: { M03: 1, M02: 2 },
      nowMs: now,
    }),
    'BT2712-ATXZUQQP'
  );

  // Changed cart rotates to a brand-new orderCode
  const changedCode = resolveRestoredOrderCode({
    snapshot,
    cart: { M02: 1 },
    nowMs: now,
  });
  assert.notEqual(changedCode, 'BT2712-ATXZUQQP');
  assert.match(changedCode, /^BT\d{4}-[A-Z2-9]{8}$/);

  // Already-submitted orderCode in excludeCodes is never reused
  const excludedCode = resolveRestoredOrderCode({
    snapshot,
    cart: { M03: 1, M02: 2 },
    excludeCodes: ['BT2712-ATXZUQQP'],
    nowMs: now,
  });
  assert.notEqual(excludedCode, 'BT2712-ATXZUQQP');

  // Expired snapshot (>24h) rotates to a brand-new orderCode
  const expiredCode = resolveRestoredOrderCode({
    snapshot: { ...snapshot, updatedAtMs: now - 25 * 60 * 60 * 1000 },
    cart: { M03: 1, M02: 2 },
    nowMs: now,
  });
  assert.notEqual(expiredCode, 'BT2712-ATXZUQQP');
});

test('strict payment gate blocks fake/unverified uploads and underpayment, unlocks only on server-verified proof', () => {
  const unverifiedUpload = evaluatePaymentGate({
    mode: 'strict_manual',
    orderTotal: 283000,
    hasBillFile: true,
    billAiVerified: false,
    billAiAmount: 0,
    billAiMessage: 'Ảnh tải lên không phải bill chuyển khoản ngân hàng hợp lệ.',
    hasProofToken: false,
  });
  assert.equal(unverifiedUpload.unlocked, false);

  const underpaid = evaluatePaymentGate({
    mode: 'strict_manual',
    orderTotal: 283000,
    hasBillFile: true,
    billAiVerified: false,
    billAiAmount: 200000,
    hasProofToken: false,
  });
  assert.equal(underpaid.unlocked, false);
  assert.equal(underpaid.status, 'underpaid');
  assert.equal(underpaid.shortfallVnd, 83000);

  const missingProof = evaluatePaymentGate({
    mode: 'strict_manual',
    orderTotal: 283000,
    hasBillFile: false,
    billAiVerified: false,
    hasProofToken: false,
  });
  assert.equal(missingProof.unlocked, false);
  assert.equal(missingProof.status, 'missing_proof');

  const overpaidRejected = evaluatePaymentGate({
    mode: 'strict_manual',
    orderTotal: 131000,
    hasBillFile: true,
    billAiVerified: false,
    billAiAmount: 187000,
    hasProofToken: false,
  });
  assert.equal(overpaidRejected.unlocked, false);
  assert.equal(overpaidRejected.status, 'overpaid');
  assert.equal(overpaidRejected.overpaidVnd, 56000);

  const overpaidEvenWithToken = evaluatePaymentGate({
    mode: 'strict_manual',
    orderTotal: 131000,
    hasBillFile: true,
    billAiVerified: true,
    billAiAmount: 187000,
    hasProofToken: true,
  });
  assert.equal(overpaidEvenWithToken.unlocked, false);
  assert.equal(overpaidEvenWithToken.status, 'overpaid');
  assert.equal(overpaidEvenWithToken.overpaidVnd, 56000);

  const verified = evaluatePaymentGate({
    mode: 'strict_manual',
    orderTotal: 283000,
    hasBillFile: true,
    billAiVerified: true,
    billAiAmount: 283000,
    hasProofToken: true,
  });
  assert.equal(verified.unlocked, true);
  assert.equal(verified.status, 'verified');
  assert.equal(verified.shortfallVnd, 0);
  assert.equal(verified.overpaidVnd, 0);
});

test('formatOrderRowsForSheet matches Buri Tabadi 13-column live sheet layout (A..M)', () => {
  const summary = calculateCartSummary(AI_CHI_YU_YUAN_NIE_CATALOG, { M01: 1, M38: 2 });
  const rows = formatOrderRowsForSheet({
    orderCode: 'BT1812-4321',
    customer: { name: 'Minh Anh', contact: '0912345678', note: '' },
    summary,
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].length, 13);
  assert.ok(String(rows[0][0]).includes('Minh Anh'));
  assert.equal(rows[0][4], '106.000'); // E: Giá ord formatted like live sheet
  assert.equal(rows[0][5], summary.subtotalVnd.toLocaleString('vi-VN')); // F: Tổng tiền/khách on row 1
  assert.equal(rows[0][6], true); // G: Đã CK = TRUE
  assert.equal(rows[0][10], 3); // K: Tổng số món/khách on row 1
  assert.equal(rows[1][0], ''); // Subsequent row leaves customer name blank
  assert.equal(rows[1][5], ''); // Subsequent row leaves customer total blank
  assert.equal(rows[1][10], ''); // Subsequent row leaves item count blank
});

test('brand library helpers generate Firestore-safe brand IDs and merge built-in with saved brands', () => {
  const vnId = slugifyBrandId('Ăn Khoai Môn');
  assert.equal(vnId, 'brand_an_khoai_mon');
  assert.match(vnId, /^[a-zA-Z0-9_\-]+$/);

  const cnId = slugifyBrandId('捏个晚安');
  assert.match(cnId, /^brand_[a-z0-9]+$/);

  const merged = mergeBrandLibrary(
    [
      {
        brandId: 'brand_an_khoai_mon',
        brandName: 'Ăn Khoai Môn',
        sheetTab: 'Ăn Khoai Môn',
        itemCount: 58,
        products: AI_CHI_YU_YUAN_NIE_CATALOG,
        updatedAtMs: 100,
        isBuiltIn: true,
      },
    ],
    [
      {
        brandId: 'brand_pangyaya',
        brandName: 'Pangyaya đợt 2',
        sheetTab: 'Pangyaya đợt 2',
        itemCount: 1,
        products: [AI_CHI_YU_YUAN_NIE_CATALOG[0]],
        updatedAtMs: 200,
      },
    ]
  );
  assert.equal(merged.length, 2);
  assert.equal(merged[0].brandId, 'brand_pangyaya');
  assert.equal(merged[1].isBuiltIn, true);
});

test('parseCatalogImport parses both CSV and JSON custom catalogs', () => {
  const csv = `Code,TenSP,Nhom,Gram,Gia\nPYY-01,Khoai lang cắn dở,Pangyaya đợt 2,180,157000\nPYY-02,Bánh gừng,Pangyaya đợt 2,150,148000`;
  const fromCsv = parseCatalogImport(csv);
  assert.equal(fromCsv.length, 2);
  assert.equal(fromCsv[0].price, 157000);
  assert.equal(fromCsv[1].weight, 150);

  const json = JSON.stringify([{ code: 'N01', name: 'Cít ác quỷ', group: '捏个晚安', weight: 160, price: 173000 }]);
  const fromJson = parseCatalogImport(json);
  assert.equal(fromJson.length, 1);
  assert.equal(fromJson[0].group, '捏个晚安');
});

test('storefront schedule computes duration, counts down, and auto-closes at expiry', () => {
  const baseNow = 1766000000000;
  // 2 days + 2 hours + 30 minutes
  const closeAt = calculateCloseAtFromDuration(baseNow, 2, 2, 30);
  const expectedMs = ((2 * 24 + 2) * 60 + 30) * 60_000;
  assert.equal(closeAt - baseNow, expectedMs);

  const openStatus = evaluateStoreSchedule({ mode: 'timed', closeAtMs: closeAt }, baseNow);
  assert.equal(openStatus.isOpen, true);
  assert.equal(openStatus.reason, 'timed_open');
  assert.equal(openStatus.remainingMs, expectedMs);
  assert.equal(formatCountdownVi(openStatus.remainingMs), '2 ngày 02:30:00');

  // 1 second before closing
  const almostExpired = evaluateStoreSchedule({ mode: 'timed', closeAtMs: closeAt }, closeAt - 1000);
  assert.equal(almostExpired.isOpen, true);
  assert.equal(formatCountdownVi(almostExpired.remainingMs), '00:00:01');

  // At exact closing time -> auto closed!
  const expired = evaluateStoreSchedule({ mode: 'timed', closeAtMs: closeAt }, closeAt);
  assert.equal(expired.isOpen, false);
  assert.equal(expired.reason, 'expired');
  assert.equal(expired.remainingMs, 0);

  // Manual close always closed
  const manualClosed = evaluateStoreSchedule({ mode: 'manual_closed', closeAtMs: closeAt }, baseNow);
  assert.equal(manualClosed.isOpen, false);
  assert.equal(manualClosed.reason, 'manual_closed');

  // Always open stays open
  const alwaysOpen = evaluateStoreSchedule({ mode: 'always_open', closeAtMs: 0 }, baseNow);
  assert.equal(alwaysOpen.isOpen, true);
  assert.equal(alwaysOpen.reason, 'always_open');
});

test('resolveTrackedProductImage matches tracked Sheet rows by code, name, and texture group', () => {
  // Exact code match (even when Sheet shortens the product name)
  assert.equal(
    resolveTrackedProductImage('MẪU 04 - Bánh gạo nhỏ', 'Phô mai sữa dừa', AI_CHI_YU_YUAN_NIE_CATALOG),
    './assets/products/m04.jpg'
  );
  assert.equal(
    resolveTrackedProductImage('MẪU 31 - Cuộn ống', 'Sữa lạnh rượu gạo', AI_CHI_YU_YUAN_NIE_CATALOG),
    './assets/products/m31.jpg'
  );

  // Name match with texture group disambiguation ("Swiss roll đôi" exists in M07 Phô mai sữa dừa & M32 Sữa lạnh rượu gạo)
  assert.equal(
    resolveTrackedProductImage('Swiss roll đôi', 'Phô mai sữa dừa', AI_CHI_YU_YUAN_NIE_CATALOG),
    './assets/products/m07.jpg'
  );
  assert.equal(
    resolveTrackedProductImage('Swiss roll đôi', 'Sữa lạnh rượu gạo', AI_CHI_YU_YUAN_NIE_CATALOG),
    './assets/products/m32.jpg'
  );

  // Unknown item without matching group returns empty string cleanly (UI renders fallback icon)
  assert.equal(
    resolveTrackedProductImage('Sản phẩm đặt riêng', 'Chất đặc biệt', AI_CHI_YU_YUAN_NIE_CATALOG),
    ''
  );
});

test('BURI_RULE_DECK ships the exact 3-page Buri Tabadi wording in source code', () => {
  assert.equal(BURI_RULE_DECK.length, 3);
  assert.equal(BURI_RULE_DECK[0].title, 'VỀ VIỆC THANH TOÁN VÀ GIÁ ORDER');
  assert.equal(BURI_RULE_DECK[0].items[0].sectionTitle, 'VỀ VIỆC THANH TOÁN');
  assert.equal(BURI_RULE_DECK[0].items[0].heading, '1. Chuyển khoản đủ 100%');
  assert.equal(BURI_RULE_DECK[0].items[0].highlightNote, undefined);
  assert.equal(BURI_RULE_DECK[0].items[1].heading, '2. Đối với người dưới 18 tuổi');
  assert.equal(BURI_RULE_DECK[0].items[1].highlightNote, undefined);
  assert.ok(BURI_RULE_DECK[0].items[1].text.includes('==Sau khi hoàn tất đặt hàng'));
  assert.equal(BURI_RULE_DECK[0].items[2].sectionTitle, 'GIÁ ORDER');
  assert.ok(BURI_RULE_DECK[0].items[2].highlightNote?.includes('25.000/kg'));

  assert.equal(BURI_RULE_DECK[1].title, 'THỜI GIAN NHẬN HÀNG & HÌNH THỨC MỞ BÁN CỦA CÁC HÃNG');
  assert.equal(BURI_RULE_DECK[1].items[0].sectionTitle, 'HÌNH THỨC MỞ BÁN');
  assert.equal(BURI_RULE_DECK[1].items[2].sectionTitle, 'THỜI GIAN NHẬN HÀNG ORDER LÀ BAO LÂU?');
  assert.equal(BURI_RULE_DECK[1].items[2].heading, '');
  assert.equal(BURI_RULE_DECK[1].items[2].highlightNote, undefined);
  assert.ok(BURI_RULE_DECK[1].items[2].text.includes('==MẶC ĐỊNH VỀ LÂU=='));
  assert.equal(BURI_RULE_DECK[1].items[4].heading, 'Khi Buri đóng order');
  assert.equal(BURI_RULE_DECK[1].items[4].isCalloutBox, true);

  assert.equal(BURI_RULE_DECK[2].title, 'Về tình trạng sản phẩm');
  assert.equal(BURI_RULE_DECK[2].isAppendix, true);
});

test('groupRuleParts and isRulePageFullyRead require ticking every part on each of the 3 rule pages', () => {
  const p1Parts = groupRuleParts(BURI_RULE_DECK[0]);
  const p2Parts = groupRuleParts(BURI_RULE_DECK[1]);
  const p3Parts = groupRuleParts(BURI_RULE_DECK[2]);

  assert.equal(p1Parts.length, 2);
  assert.equal(p2Parts.length, 2);
  assert.equal(p3Parts.length, 3);
  assert.equal(getAllRulePartIds(BURI_RULE_DECK).length, 7);

  assert.equal(isRulePageFullyRead(BURI_RULE_DECK[0], []), false);
  assert.equal(isRulePageFullyRead(BURI_RULE_DECK[0], [p1Parts[0].id]), false);
  assert.equal(isRulePageFullyRead(BURI_RULE_DECK[0], [p1Parts[0].id, p1Parts[1].id]), true);

  assert.equal(isRulePageFullyRead(BURI_RULE_DECK[2], [p3Parts[0].id, p3Parts[1].id]), false);
  assert.equal(
    isRulePageFullyRead(BURI_RULE_DECK[2], [p3Parts[0].id, p3Parts[1].id, p3Parts[2].id]),
    true
  );
});

test('new brand catalogs (Lộ Lạc Lạc, 0707TOYCLUB, Do bop cua ban Q, DODO) ship all 161 products with verified local JPEG assets', () => {
  assert.equal(LO_LAC_LAC_CATALOG.length, 21);
  assert.equal(TOYCLUB_0707_CATALOG.length, 35);
  assert.equal(TOYCLUB_0707_CATALOG.filter((p) => p.inStock !== false).length, 34);
  assert.equal(DO_BOP_CUA_BAN_Q_CATALOG.length, 14);
  assert.equal(DODO_CATALOG.length, 91);
  assert.equal(STOREFRONT_BRAND_PAGES.length, 5);
  assert.equal(BUILT_IN_BRAND_LIBRARY.length, 5);

  const allProducts = collectAllStorefrontProducts(STOREFRONT_BRAND_PAGES);
  assert.equal(allProducts.length, 21 + 35 + 14 + 91 + 58);

  // Spot-check verbatim PDF prices, weights, textures, and variant labels
  const l01 = LO_LAC_LAC_CATALOG.find((p) => p.id === 'L01');
  const l05 = LO_LAC_LAC_CATALOG.find((p) => p.id === 'L05');
  const l06 = LO_LAC_LAC_CATALOG.find((p) => p.id === 'L06');
  const l16 = LO_LAC_LAC_CATALOG.find((p) => p.id === 'L16');
  const l21 = LO_LAC_LAC_CATALOG.find((p) => p.id === 'L21');
  assert.equal(l01?.name, 'Mèo bưởi hồng');
  assert.equal(l01?.price, 177000);
  assert.equal(l01?.group, 'Bùn kem sữa');
  assert.equal(l01?.textureNote, 'Bản nướng · Không lực cản · Hợp tay yếu');
  assert.equal(formatProductWeightLabel(l01!), '210g ±10g');
  assert.equal(l05?.name, 'Thanh mèo chanh phủ đường');
  assert.equal(l05?.group, 'Bùn kẹo sữa');
  assert.equal(l05?.textureNote, 'Bản nướng · Lực cản vừa · Tay trung bình');
  assert.equal(l06?.name, 'Daifuku chanh vàng phủ đường');
  assert.equal(l06?.price, 194000);
  assert.equal(l06?.group, 'Bùn kẹo sữa');
  assert.equal(l16?.name, 'Toast nĩa chocolate dâu');
  assert.equal(l16?.price, 198000);
  assert.equal(l16?.group, 'Bùn kem sữa');
  assert.equal(l21?.name, 'Kẹo sữa nho thỏ phủ đường');
  assert.equal(l21?.price, 155000);
  assert.equal(l21?.group, 'Bùn kem sữa');
  assert.equal(formatProductWeightLabel(l21!), '170g ±10g');

  // Lộ Lạc Lạc now has 2 texture groups (14 Bùn kem sữa, 7 Bùn kẹo sữa)
  assert.deepEqual(getBrandTextureFilters(LO_LAC_LAC_CATALOG), [
    { label: 'Bùn kem sữa', count: 14, kind: 'group' },
    { label: 'Bùn kẹo sữa', count: 7, kind: 'group' },
  ]);
  assert.deepEqual(
    LO_LAC_LAC_CATALOG.filter((p) => p.group === 'Bùn kẹo sữa').map((p) => p.id),
    ['L05', 'L06', 'L08', 'L12', 'L13', 'L14', 'L17']
  );

  // T02 is kept strictly for legacy order tracking with inStock: false (cannot be purchased)
  const t02 = TOYCLUB_0707_CATALOG.find((p) => p.id === 'T02');
  assert.equal(t02?.name, 'Thỏ siêu mini');
  assert.equal(t02?.price, 36000);
  assert.equal(t02?.inStock, false);
  assert.equal(formatProductWeightLabel(t02!), 'Dưới 10g');

  const t01 = TOYCLUB_0707_CATALOG.find((p) => p.id === 'T01');
  assert.equal(formatProductWeightLabel(t01!), '');
  assert.equal(TOYCLUB_0707_CATALOG.find((p) => p.id === 'T07')?.price, 178000);
  assert.equal(TOYCLUB_0707_CATALOG.find((p) => p.id === 'T12')?.group, 'Cát không gian');
  assert.equal(TOYCLUB_0707_CATALOG.find((p) => p.id === 'T18')?.price, 183000);
  assert.equal(TOYCLUB_0707_CATALOG.find((p) => p.id === 'T25')?.group, 'Kem sữa bông siêu mềm');
  assert.equal(TOYCLUB_0707_CATALOG.find((p) => p.id === 'T31')?.price, 26000);
  assert.equal(TOYCLUB_0707_CATALOG.find((p) => p.id === 'T35')?.name, 'Đầu bé gái mini');
  assert.equal(TOYCLUB_0707_CATALOG.find((p) => p.id === 'T35')?.price, 36000);

  const q01 = DO_BOP_CUA_BAN_Q_CATALOG.find((p) => p.id === 'Q01');
  assert.equal(q01?.packagingNote, 'Mùa đông sắc màu');
  assert.equal(q01?.price, 114000);
  assert.equal(formatProductWeightLabel(q01!), '');

  const d01 = DODO_CATALOG.find((p) => p.id === 'D01');
  const d91 = DODO_CATALOG.find((p) => p.id === 'D91');
  assert.equal(d01?.name, 'Mèo Dodo mái ngố');
  assert.equal(d01?.price, 115000);
  assert.equal(formatProductWeightLabel(d01!), '180g ±10g');
  assert.equal(d91?.name, 'Khăn giấy bỏ túi trắng');
  assert.equal(d91?.price, 151000);

  // Verify every single extracted image asset exists in public/assets/products/
  for (const product of [
    ...LO_LAC_LAC_CATALOG,
    ...TOYCLUB_0707_CATALOG,
    ...DO_BOP_CUA_BAN_Q_CATALOG,
    ...DODO_CATALOG,
  ]) {
    assert.ok(product.imageUrl?.startsWith('./assets/products/'), `Missing imageUrl for ${product.id}`);
    const diskPath = path.resolve('public', product.imageUrl!.replace(/^\.\//, ''));
    assert.equal(fs.existsSync(diskPath), true, `Missing product image on disk: ${diskPath}`);
  }
});

test('multi-brand cart, Sheet rows, and tracked image lookup work seamlessly across all 5 brand pages', () => {
  const pages = buildStorefrontBrandPages(
    STOREFRONT_BRAND_PAGES,
    'brand_an_khoai_mon',
    AI_CHI_YU_YUAN_NIE_CATALOG,
    'Ăn Khoai Môn',
    'Ăn Khoai Môn'
  );
  assert.equal(pages.length, 5);

  const allProducts = collectAllStorefrontProducts(pages);
  const summary = calculateCartSummary(allProducts, { L01: 1, T01: 1, Q05: 2, D01: 1 }, 25000);
  assert.equal(summary.totalQty, 5);
  assert.equal(summary.subtotalVnd, 177000 + 170000 + 100000 * 2 + 115000);
  assert.equal(summary.totalWeightGram, 210 + 180); // L01 (210g) + T01 (0g) + Q05 (0g) + D01 (180g)

  const rows = formatOrderRowsForSheet({
    orderCode: 'BT2112-ABCD',
    customer: { name: 'Lan', contact: '0901234567', note: '' },
    summary,
  });
  assert.equal(rows.length, 4);
  assert.equal(rows[0][1], 'L01 - Mèo bưởi hồng');
  assert.equal(rows[0][2], 'Lộ Lạc Lạc · Bùn kem sữa · Bản nướng · Không lực cản · Hợp tay yếu');
  assert.equal(rows[2][1], 'Q05 - Soda dâu (Bản phủ trong)');
  assert.ok(String(rows[3][2]).includes('DODO'));

  // Tracked image lookup resolves L/T/Q/D codes directly
  assert.equal(
    resolveTrackedProductImage(
      'L01 - Mèo bưởi hồng',
      'Lộ Lạc Lạc · Bùn kem sữa · Bản nướng · Không lực cản · Hợp tay yếu',
      allProducts,
      BUILT_IN_BRAND_LIBRARY
    ),
    './assets/products/l01.jpg'
  );
  assert.equal(
    resolveTrackedProductImage('L21 - Kẹo sữa nho thỏ phủ đường', '', allProducts, BUILT_IN_BRAND_LIBRARY),
    './assets/products/l21.jpg'
  );
  assert.equal(
    resolveTrackedProductImage('T01 - Mèo hồng', '0707TOYCLUB', allProducts, BUILT_IN_BRAND_LIBRARY),
    './assets/products/t01.jpg'
  );
  assert.equal(
    resolveTrackedProductImage('Q05 - Soda dâu (Bản phủ trong)', 'Đồ bóp của bạn Q', allProducts, BUILT_IN_BRAND_LIBRARY),
    './assets/products/q05.jpg'
  );
  assert.equal(
    resolveTrackedProductImage('D91 - Khăn giấy bỏ túi trắng', 'DODO', allProducts, BUILT_IN_BRAND_LIBRARY),
    './assets/products/d91.jpg'
  );
});

test('brandControls hide Lộ Lạc Lạc, Do bop cua ban Q, and DODO by default, keep 0707TOYCLUB and An Khoai Mon visible, and update visible batch label when a brand is hidden', () => {
  const normalized = normalizeBrandControls(undefined, DEFAULT_SHOP_SETTINGS.brandControls);
  assert.equal(normalized.brand_lo_lac_lac?.enabled, false);
  assert.equal(normalized.brand_an_khoai_mon?.enabled, true);
  assert.equal(normalized.brand_do_bop_cua_ban_q?.enabled, false);
  assert.equal(normalized.brand_0707toyclub?.enabled, true);
  assert.equal(normalized.brand_dodo?.enabled, false);

  const visiblePages = filterVisibleStorefrontBrandPages(STOREFRONT_BRAND_PAGES, normalized);
  assert.deepEqual(
    visiblePages.map((p) => p.brandId),
    ['brand_0707toyclub', 'brand_an_khoai_mon']
  );

  // Batch label stays "Ăn Khoai Môn" while it is visible by default
  assert.equal(
    resolveVisibleBatchLabel('Ăn Khoai Môn', STOREFRONT_BRAND_PAGES, normalized),
    'Ăn Khoai Môn'
  );

  // Hiding Ăn Khoai Môn replaces its batch label with the remaining visible brands
  const hiddenControls = {
    ...normalized,
    brand_an_khoai_mon: { enabled: false },
  };
  const hiddenPages = filterVisibleStorefrontBrandPages(STOREFRONT_BRAND_PAGES, hiddenControls);
  assert.deepEqual(
    hiddenPages.map((p) => p.brandId),
    ['brand_0707toyclub']
  );
  assert.equal(
    resolveVisibleBatchLabel('Ăn Khoai Môn', STOREFRONT_BRAND_PAGES, hiddenControls),
    '0707TOYCLUB'
  );

  // Turning Lộ Lạc Lạc, Do bop cua ban Q, and DODO ON restores all 5 brand pages
  const allOpenControls = {
    ...normalized,
    brand_lo_lac_lac: { enabled: true },
    brand_do_bop_cua_ban_q: { enabled: true },
    brand_dodo: { enabled: true },
  };
  assert.equal(filterVisibleStorefrontBrandPages(STOREFRONT_BRAND_PAGES, allOpenControls).length, 5);
});

test('resolveCatalogBrandPages shows all brands (including hidden ones) to Admin while keeping hidden brands invisible to guests', () => {
  const normalized = normalizeBrandControls(undefined, DEFAULT_SHOP_SETTINGS.brandControls);

  const guestPages = resolveCatalogBrandPages({
    allPages: STOREFRONT_BRAND_PAGES,
    brandControls: normalized,
    isAdmin: false,
  });
  assert.deepEqual(
    guestPages.map((p) => p.brandId),
    ['brand_0707toyclub', 'brand_an_khoai_mon']
  );

  const adminPages = resolveCatalogBrandPages({
    allPages: STOREFRONT_BRAND_PAGES,
    brandControls: normalized,
    isAdmin: true,
  });
  assert.equal(adminPages.length, STOREFRONT_BRAND_PAGES.length);
  assert.deepEqual(
    adminPages.map((p) => p.brandId),
    STOREFRONT_BRAND_PAGES.map((p) => p.brandId)
  );
  // Hidden brand stays locked from ordering even when visible to Admin
  assert.equal(evaluateBrandAvailability(normalized.brand_lo_lac_lac).reason, 'hidden');
  assert.equal(evaluateBrandAvailability(normalized.brand_lo_lac_lac).isOpen, false);
  assert.equal(evaluateBrandAvailability(normalized.brand_dodo).isOpen, false);
  assert.equal(evaluateBrandAvailability(normalized.brand_do_bop_cua_ban_q).isOpen, false);

  // Even when every brand is turned off, Admin can still view all brands to check prices & models
  const allHiddenControls = Object.fromEntries(
    STOREFRONT_BRAND_PAGES.map((p) => [p.brandId, { enabled: false }])
  );
  assert.equal(
    resolveCatalogBrandPages({
      allPages: STOREFRONT_BRAND_PAGES,
      brandControls: allHiddenControls,
      isAdmin: false,
    }).length,
    0
  );
  assert.equal(
    resolveCatalogBrandPages({
      allPages: STOREFRONT_BRAND_PAGES,
      brandControls: allHiddenControls,
      isAdmin: true,
    }).length,
    STOREFRONT_BRAND_PAGES.length
  );
});

test('evaluateBrandAvailability accurately handles hidden, always open, scheduled upcoming, timed open, and expired brands', () => {
  const now = 1766000000000;
  const inOneHour = now + 3_600_000;
  const inThreeHours = now + 3 * 3_600_000;
  const oneHourAgo = now - 3_600_000;

  const hidden = evaluateBrandAvailability({ enabled: false, openAtMs: oneHourAgo, closeAtMs: inThreeHours }, now);
  assert.equal(hidden.visible, false);
  assert.equal(hidden.isOpen, false);
  assert.equal(hidden.reason, 'hidden');

  const alwaysOpen = evaluateBrandAvailability({ enabled: true }, now);
  assert.equal(alwaysOpen.visible, true);
  assert.equal(alwaysOpen.isOpen, true);
  assert.equal(alwaysOpen.reason, 'open_always');

  const upcoming = evaluateBrandAvailability({ enabled: true, openAtMs: inOneHour, closeAtMs: inThreeHours }, now);
  assert.equal(upcoming.visible, true);
  assert.equal(upcoming.isOpen, false);
  assert.equal(upcoming.reason, 'scheduled_upcoming');
  assert.equal(upcoming.remainingMs, 3_600_000);

  const timedOpen = evaluateBrandAvailability({ enabled: true, openAtMs: oneHourAgo, closeAtMs: inOneHour }, now);
  assert.equal(timedOpen.visible, true);
  assert.equal(timedOpen.isOpen, true);
  assert.equal(timedOpen.reason, 'timed_open');
  assert.equal(timedOpen.remainingMs, 3_600_000);

  const expired = evaluateBrandAvailability({ enabled: true, closeAtMs: now }, now);
  assert.equal(expired.visible, true);
  assert.equal(expired.isOpen, false);
  assert.equal(expired.reason, 'expired');
  assert.equal(expired.remainingMs, 0);

  assert.equal(hasActiveBrandTimers({ brand_dodo: { enabled: true } }), false);
  assert.equal(hasActiveBrandTimers({ brand_dodo: { enabled: true, closeAtMs: inOneHour } }), true);
  assert.equal(hasActiveBrandTimers({ brand_dodo: { enabled: false, closeAtMs: inOneHour } }), false);
});

test('resolveStepAccess lets authenticated Admin bypass rule-reading and customer info gates while guests remain gated', () => {
  const guestBlocked = resolveStepAccess({
    isAdmin: false,
    readRuleIndices: [],
    customerValid: false,
    cartQty: 0,
  });
  assert.deepEqual(guestBlocked, {
    canAccessStep2: false,
    canAccessStep3: false,
    canAccessStep4: false,
  });

  const adminUnlocked = resolveStepAccess({
    isAdmin: true,
    readRuleIndices: [],
    customerValid: false,
    cartQty: 0,
  });
  assert.deepEqual(adminUnlocked, {
    canAccessStep2: true,
    canAccessStep3: true,
    canAccessStep4: false,
  });

  const adminWithCart = resolveStepAccess({
    isAdmin: true,
    readRuleIndices: [],
    customerValid: false,
    cartQty: 2,
  });
  assert.deepEqual(adminWithCart, {
    canAccessStep2: true,
    canAccessStep3: true,
    canAccessStep4: true,
  });
});

test('updated DODO PDF catalog reflects D36, D46, D53 changes and structured per-product textureOptions', () => {
  assert.equal(DODO_CATALOG.length, 91);

  const d05 = DODO_CATALOG.find((p) => p.id === 'D05');
  assert.deepEqual(
    d05?.textureOptions?.map((t) => t.name),
    ['Kem mềm', 'Bùn dính', 'Nougat']
  );

  // D36 & D46 in the new DODO PDF no longer offer Nougat
  const d36 = DODO_CATALOG.find((p) => p.id === 'D36');
  const d46 = DODO_CATALOG.find((p) => p.id === 'D46');
  assert.deepEqual(
    d36?.textureOptions?.map((t) => t.name),
    ['Kem mềm', 'Bùn dính']
  );
  assert.deepEqual(
    d46?.textureOptions?.map((t) => t.name),
    ['Kem mềm', 'Bùn dính']
  );

  // D15 has single texture Bùn dính; D44 & D86 have no texture options
  const d15 = DODO_CATALOG.find((p) => p.id === 'D15');
  const d44 = DODO_CATALOG.find((p) => p.id === 'D44');
  const d86 = DODO_CATALOG.find((p) => p.id === 'D86');
  assert.deepEqual(
    d15?.textureOptions?.map((t) => t.name),
    ['Bùn dính']
  );
  assert.equal(d44?.textureOptions?.length ?? 0, 0);
  assert.equal(d86?.textureOptions?.length ?? 0, 0);

  // D53 has 175g ±10g weight and note from new PDF
  const d53 = DODO_CATALOG.find((p) => p.id === 'D53');
  assert.equal(d53?.weight, 175);
  assert.equal(formatProductWeightLabel(d53!), '175g ±10g');
  assert.ok(d53?.extraNote?.includes('175g'));
});

test('brand-aware texture filters reflect each brand catalog without inventing fake options', () => {
  const dodoFilters = getBrandTextureFilters(DODO_CATALOG);
  assert.equal(dodoFilters[0]?.kind, 'texture_option');
  assert.deepEqual(
    dodoFilters.map((o) => o.label),
    ['Kem mềm', 'Bùn dính', 'Nougat', 'Chưa nêu chất']
  );

  const qFilters = getBrandTextureFilters(DO_BOP_CUA_BAN_Q_CATALOG);
  assert.equal(qFilters[0]?.kind, 'group');
  assert.deepEqual(
    qFilters.map((o) => o.label),
    ['Hạt perlite', 'Kem mượt', 'Nhân thuần', 'Vỏ giòn', 'Vỏ sáp']
  );

  // 0707TOYCLUB catalog now groups its 34 in-stock items across 9 texture groups (excluding sold-out T02)
  const toyFilters = getBrandTextureFilters(TOYCLUB_0707_CATALOG);
  assert.equal(toyFilters.length, 9);
  assert.deepEqual(toyFilters, [
    { label: 'Kem nếp · Bùn dính', count: 5, kind: 'group' },
    { label: 'Cát không gian', count: 6, kind: 'group' },
    { label: 'Phô mai cứng · Bùn kháng lực', count: 7, kind: 'group' },
    { label: 'Kem sữa bông siêu mềm', count: 6, kind: 'group' },
    { label: 'Kem nếp sữa', count: 2, kind: 'group' },
    { label: 'Marshmallow', count: 2, kind: 'group' },
    { label: 'Bùn gạo nếp', count: 1, kind: 'group' },
    { label: 'Bản nướng', count: 1, kind: 'group' },
    { label: 'Chưa ghi rõ / Khác', count: 4, kind: 'group' },
  ]);
  assert.equal(
    toyFilters.reduce((sum, f) => sum + f.count, 0),
    34
  );
  assert.ok(TOYCLUB_0707_CATALOG.every((p) => !p.textureOptions || p.textureOptions.length === 0));
});

test('multi-texture composite cart keys compute totals, onlySelected filtering, and Sheet Column C texture notes', () => {
  const k1 = makeCartKey('D01', 'Kem mềm');
  const k2 = makeCartKey('D01', 'Bùn dính');
  assert.deepEqual(parseCartKey(k1), { productId: 'D01', selectedTexture: 'Kem mềm' });
  assert.deepEqual(parseCartKey('T01'), { productId: 'T01' });

  const cart: Record<string, number> = {
    [k1]: 1,
    [k2]: 2,
    D15: 1,
    T01: 1,
  };

  assert.equal(getProductTotalQtyInCart('D01', cart), 3);
  assert.equal(getProductTotalQtyInCart('D15', cart), 1);

  const allProducts = [...TOYCLUB_0707_CATALOG, ...DO_BOP_CUA_BAN_Q_CATALOG, ...DODO_CATALOG];
  const d01 = DODO_CATALOG.find((p) => p.id === 'D01')!;
  const d15 = DODO_CATALOG.find((p) => p.id === 'D15')!;
  const t01 = TOYCLUB_0707_CATALOG.find((p) => p.id === 'T01')!;
  const summary = calculateCartSummary(allProducts, cart, 25000);
  assert.equal(summary.totalQty, 5);
  assert.equal(summary.items.length, 4);
  assert.equal(summary.subtotalVnd, d01.price * 3 + d15.price + t01.price);

  const d01KemLine = summary.items.find((line) => line.cartKey === k1);
  const d01BunLine = summary.items.find((line) => line.cartKey === k2);
  const d15Line = summary.items.find((line) => line.cartKey === 'D15');
  assert.equal(d01KemLine?.selectedTexture, 'Kem mềm');
  assert.equal(d01BunLine?.selectedTexture, 'Bùn dính');
  // Single-texture item auto-populates its catalog texture even when keyed by plain ID
  assert.equal(d15Line?.selectedTexture, 'Bùn dính');

  // Filtering DODO by Nougat excludes D36 & D46 (updated PDF) and includes D05
  const nougatItems = filterAndSortProducts(DODO_CATALOG, {
    search: '',
    group: 'Nougat',
    sortBy: 'default',
    onlySelected: false,
    cart,
  });
  assert.ok(nougatItems.some((p) => p.id === 'D05'));
  assert.ok(!nougatItems.some((p) => p.id === 'D36'));
  assert.ok(!nougatItems.some((p) => p.id === 'D46'));

  // onlySelected works with composite cart keys
  const selectedDodo = filterAndSortProducts(DODO_CATALOG, {
    search: '',
    group: 'Tất cả',
    sortBy: 'default',
    onlySelected: true,
    cart,
  });
  assert.deepEqual(
    selectedDodo.map((p) => p.id),
    ['D01', 'D15']
  );

  // Sheet output includes exact selected texture in Column C
  const rows = formatOrderRowsForSheet({
    orderCode: 'BT2212-TX99',
    customer: { name: 'Ngọc', contact: '0987654321', note: '' },
    summary,
  });
  assert.equal(rows.length, 4);
  assert.ok(String(rows[0][2]).includes('Chọn chất: Kem mềm'));
  assert.ok(String(rows[1][2]).includes('Chọn chất: Bùn dính'));
});

test('mergeRemoteStoreSettings and mergeRemoteStoreSchedule protect newer local saved settings from stale remote responses on reload', () => {
  const localSettings = {
    ...DEFAULT_SHOP_SETTINGS,
    brandControls: {
      ...DEFAULT_SHOP_SETTINGS.brandControls,
      brand_dodo: { enabled: true, openAtMs: 1766000000000, closeAtMs: 1766090000000 },
    },
    brandControlsUpdatedAtMs: 2000,
  };

  // Older/unstamped remote response must NOT wipe newer local brandControls
  const afterStaleRemote = mergeRemoteStoreSettings(
    localSettings,
    {
      brandControls: {
        brand_dodo: { enabled: true },
      },
      brandControlsUpdatedAtMs: 1000,
    },
    DEFAULT_SHOP_SETTINGS.brandControls
  );
  assert.equal(afterStaleRemote.brandControls?.brand_dodo?.closeAtMs, 1766090000000);

  // Newer remote response updates brandControls cleanly
  const afterNewerRemote = mergeRemoteStoreSettings(
    localSettings,
    {
      brandControls: {
        brand_dodo: { enabled: false },
      },
      brandControlsUpdatedAtMs: 3000,
    },
    DEFAULT_SHOP_SETTINGS.brandControls
  );
  assert.equal(afterNewerRemote.brandControls?.brand_dodo?.enabled, false);
  assert.equal(afterNewerRemote.brandControlsUpdatedAtMs, 3000);

  // Schedule guard works the same way
  const localSched = {
    mode: 'timed' as const,
    closeAtMs: 1766100000000,
    batchLabel: 'DODO',
    closedMessage: 'Tạm đóng',
    updatedAtMs: 5000,
  };
  const keptLocal = mergeRemoteStoreSchedule(localSched, {
    mode: 'always_open',
    closeAtMs: 0,
    batchLabel: 'Ăn Khoai Môn',
    closedMessage: 'Cũ',
    updatedAtMs: 1000,
  });
  assert.equal(keptLocal.mode, 'timed');
  assert.equal(keptLocal.closeAtMs, 1766100000000);

  const acceptedNewer = mergeRemoteStoreSchedule(localSched, {
    mode: 'manual_closed',
    closeAtMs: 0,
    batchLabel: 'DODO',
    closedMessage: 'Đã đóng',
    updatedAtMs: 6000,
  });
  assert.equal(acceptedNewer.mode, 'manual_closed');
});

test('resolveEffectiveSheetTab routes hidden brands to ORDER while keeping explicit and enabled tabs', () => {
  assert.equal(DEFAULT_SHOP_SETTINGS.sheetTab, 'ORDER');
  const defaultControls = normalizeBrandControls(undefined, DEFAULT_SHOP_SETTINGS.brandControls);
  const hiddenAnKhoaiMonControls = {
    ...defaultControls,
    brand_an_khoai_mon: { enabled: false },
  };

  // Hidden brand name must never auto-create a new tab
  assert.equal(
    resolveEffectiveSheetTab('Ăn Khoai Môn', STOREFRONT_BRAND_PAGES, hiddenAnKhoaiMonControls),
    'ORDER'
  );
  assert.equal(
    resolveEffectiveSheetTab('', STOREFRONT_BRAND_PAGES, defaultControls),
    'ORDER'
  );
  assert.equal(
    resolveEffectiveSheetTab('KhoAdmin', STOREFRONT_BRAND_PAGES, defaultControls),
    'ORDER'
  );

  // Explicit ORDER or custom Admin sheet tab is preserved
  assert.equal(
    resolveEffectiveSheetTab('ORDER', STOREFRONT_BRAND_PAGES, defaultControls),
    'ORDER'
  );
  assert.equal(
    resolveEffectiveSheetTab('Đợt tháng 12', STOREFRONT_BRAND_PAGES, defaultControls),
    'Đợt tháng 12'
  );

  // With Ăn Khoai Môn enabled by default, using that tab name is allowed
  assert.equal(
    resolveEffectiveSheetTab('Ăn Khoai Môn', STOREFRONT_BRAND_PAGES, defaultControls),
    'Ăn Khoai Môn'
  );
});

test('resolveTrackedOrderTotalAmount uses direct Sheet totalAmount and falls back to multi-brand catalog prices', () => {
  const allProducts = collectAllStorefrontProducts(STOREFRONT_BRAND_PAGES);

  // Direct totalAmount from Sheet/Apps Script wins
  assert.equal(
    resolveTrackedOrderTotalAmount(
      {
        totalAmount: 258000,
        items: [{ productName: 'D01 - Mèo Dodo mái ngố', textureNote: 'DODO', qty: 1 }],
      },
      allProducts,
      BUILT_IN_BRAND_LIBRARY
    ),
    258000
  );

  // Legacy Apps Script response without totalAmount computes exact total from catalog prices (D13 111k + T02 36k + D49 111k = 258k)
  assert.equal(
    resolveTrackedOrderTotalAmount(
      {
        items: [
          { productName: 'D13 - Tiramisu nguyên bản mini', textureNote: 'DODO · Chọn chất: Kem mềm', qty: 1 },
          { productName: 'T02 - Thỏ siêu mini', textureNote: '0707TOYCLUB', qty: 1 },
          { productName: 'D49 - Tiramisu dâu mini', textureNote: 'DODO · Chọn chất: Nougat', qty: 1 },
        ],
      },
      allProducts,
      BUILT_IN_BRAND_LIBRARY
    ),
    258000
  );

  // Multi-quantity item calculation (D01 115k x 2 = 230k)
  assert.equal(
    resolveTrackedOrderTotalAmount(
      {
        items: [{ productName: 'D01 - Mèo Dodo mái ngố', textureNote: 'DODO', qty: 2 }],
      },
      allProducts,
      BUILT_IN_BRAND_LIBRARY
    ),
    230000
  );

  // Unknown item without price returns 0 cleanly
  assert.equal(
    resolveTrackedOrderTotalAmount(
      {
        items: [{ productName: 'Món lạ không tồn tại XYZ', textureNote: '', qty: 1 }],
      },
      allProducts,
      BUILT_IN_BRAND_LIBRARY
    ),
    0
  );
});

test('pruneHiddenBrandItemsFromCart and findUnavailableCartItems block hidden, upcoming, and expired brands', () => {
  const now = 1_770_000_000_000;
  const allProducts = collectAllStorefrontProducts(STOREFRONT_BRAND_PAGES);
  const controls = {
    brand_0707toyclub: { enabled: true, openAtMs: now + 60_000 }, // upcoming
    brand_do_bop_cua_ban_q: { enabled: false }, // hidden
    brand_dodo: { enabled: true }, // open
    brand_an_khoai_mon: { enabled: true, closeAtMs: now - 1000 }, // expired
  };

  const cart = {
    Q03: 1,
    T01: 1,
    M04: 2,
    [makeCartKey('D16', 'Nougat')]: 1,
  };

  const pruned = pruneHiddenBrandItemsFromCart(cart, STOREFRONT_BRAND_PAGES, controls);
  assert.deepEqual(pruned.removedKeys, ['Q03']);
  assert.deepEqual(pruned.removedBrandNames, ['Đồ bóp của bạn Q']);
  assert.equal(pruned.nextCart.Q03, undefined);
  assert.equal(pruned.nextCart.T01, 1);
  assert.equal(pruned.nextCart.M04, 2);
  assert.equal(pruned.nextCart[makeCartKey('D16', 'Nougat')], 1);

  const summary = calculateCartSummary(allProducts, cart, 25000);
  const unavailable = findUnavailableCartItems(summary.items, STOREFRONT_BRAND_PAGES, controls, now);
  assert.equal(unavailable.length, 3);
  assert.equal(unavailable.find((u) => u.productId === 'Q03')?.reason, 'hidden');
  assert.equal(unavailable.find((u) => u.productId === 'T01')?.reason, 'scheduled_upcoming');
  assert.equal(unavailable.find((u) => u.productId === 'M04')?.reason, 'expired');
});

test('resolveTrackedItemBrand and resolveTrackedOrderBrands identify all built-in, custom, and multi-brand rows accurately', () => {
  const allProducts = collectAllStorefrontProducts(STOREFRONT_BRAND_PAGES);
  const customBrandLibrary = [
    ...BUILT_IN_BRAND_LIBRARY,
    {
      brandId: 'brand_pangyaya_2',
      brandName: 'Pangyaya đợt 2',
      sheetTab: 'Pangyaya',
      itemCount: 1,
      products: [
        {
          id: 'P01',
          code: 'P01',
          name: 'Mochi đào',
          group: 'Kem mềm',
          weight: 100,
          price: 99000,
          inStock: true,
        },
      ],
    },
  ];

  // Built-in brands collected cleanly in stable order
  const names = collectBrandFilterNames(allProducts, customBrandLibrary);
  assert.deepEqual(names, [
    'Lộ Lạc Lạc',
    '0707TOYCLUB',
    'Đồ bóp của bạn Q',
    'DODO',
    'Ăn Khoai Môn',
    'Pangyaya đợt 2',
  ]);

  // Explicit brand segment in textureNote (formatOrderRowsForSheet format)
  assert.equal(
    resolveTrackedItemBrand('L01 - Mèo bưởi hồng', 'Lộ Lạc Lạc · Bùn kem sữa', allProducts, customBrandLibrary),
    'Lộ Lạc Lạc'
  );
  assert.equal(
    resolveTrackedItemBrand('D13 - Tiramisu nguyên bản mini', 'DODO · Chọn chất: Kem mềm', allProducts, customBrandLibrary),
    'DODO'
  );
  assert.equal(
    resolveTrackedItemBrand('Q03 - Hoa mộc tháng 10', 'Đồ bóp của bạn Q · Vỏ giòn', allProducts, customBrandLibrary),
    'Đồ bóp của bạn Q'
  );
  assert.equal(
    resolveTrackedItemBrand('T02 - Thỏ siêu mini', '0707TOYCLUB', allProducts, customBrandLibrary),
    '0707TOYCLUB'
  );

  // Missing brand name in textureNote falls back to exact catalog lookup (including Ăn Khoai Môn without product.brandName)
  assert.equal(
    resolveTrackedItemBrand('L21 - Kẹo sữa nho thỏ phủ đường', '', allProducts, customBrandLibrary),
    'Lộ Lạc Lạc'
  );
  assert.equal(
    resolveTrackedItemBrand('D13 - Tiramisu nguyên bản mini', 'Chọn chất: Kem mềm', allProducts, customBrandLibrary),
    'DODO'
  );
  assert.equal(
    resolveTrackedItemBrand('T02 - Thỏ siêu mini', '', allProducts, customBrandLibrary),
    '0707TOYCLUB'
  );
  assert.equal(
    resolveTrackedItemBrand('MẪU 04 - Bánh gạo nhỏ', 'Phô mai sữa dừa', allProducts, customBrandLibrary),
    'Ăn Khoai Môn'
  );
  assert.equal(
    resolveTrackedItemBrand('MẪU 16 - Hộp sữa', '', allProducts, customBrandLibrary),
    'Ăn Khoai Môn'
  );
  assert.equal(
    resolveTrackedItemBrand('P01 - Mochi đào', '', allProducts, customBrandLibrary),
    'Pangyaya đợt 2'
  );

  // Accent-insensitive brand segment and legacy Ăn Khoai Môn group fallback
  assert.equal(
    resolveTrackedItemBrand('Mẫu cũ', 'do bop cua ban q · Vỏ sáp', allProducts, customBrandLibrary),
    'Đồ bóp của bạn Q'
  );
  assert.equal(
    resolveTrackedItemBrand('Mẫu cũ không còn trong menu', 'Sữa Hokkaido', allProducts, customBrandLibrary),
    'Ăn Khoai Môn'
  );

  // Generic texture notes must NOT misattribute unknown items to DODO
  assert.equal(
    resolveTrackedItemBrand('Món lạ không tồn tại XYZ', 'Kem mềm', allProducts, customBrandLibrary),
    ''
  );

  // Multi-brand order deduplicates brands while preserving order
  assert.deepEqual(
    resolveTrackedOrderBrands(
      {
        items: [
          { productName: 'D13 - Tiramisu nguyên bản mini', textureNote: 'DODO · Chọn chất: Kem mềm' },
          { productName: 'T02 - Thỏ siêu mini', textureNote: '0707TOYCLUB' },
          { productName: 'D49 - Tiramisu dâu mini', textureNote: 'DODO · Chọn chất: Nougat' },
        ],
      },
      allProducts,
      customBrandLibrary
    ),
    ['DODO', '0707TOYCLUB']
  );
});

test('buildTrackedOrderBrandFilterOptions keeps stable pills, counts multi-brand orders per brand, and shows Khác only when needed', () => {
  const known = ['0707TOYCLUB', 'Đồ bóp của bạn Q', 'DODO', 'Ăn Khoai Môn'];
  const allOrders = [{ id: 'o1' }, { id: 'o2' }, { id: 'o3' }];
  const orderBrandsMap = new Map<string, string[]>([
    ['o1', ['DODO', '0707TOYCLUB']],
    ['o2', ['Ăn Khoai Môn']],
    ['o3', []],
  ]);

  const options = buildTrackedOrderBrandFilterOptions(allOrders, [{ id: 'o1' }, { id: 'o3' }], orderBrandsMap, known);
  assert.deepEqual(options, [
    { key: '0707TOYCLUB', label: '0707TOYCLUB', count: 1 },
    { key: 'Đồ bóp của bạn Q', label: 'Đồ bóp của bạn Q', count: 0 },
    { key: 'DODO', label: 'DODO', count: 1 },
    { key: 'Ăn Khoai Môn', label: 'Ăn Khoai Môn', count: 0 },
    { key: UNASSIGNED_BRAND_FILTER, label: 'Khác', count: 1 },
  ]);

  // When every order matches a known brand, "Khác" is omitted
  const noUnknown = buildTrackedOrderBrandFilterOptions([{ id: 'o1' }, { id: 'o2' }], [{ id: 'o1' }], orderBrandsMap, known);
  assert.equal(noUnknown.some((o) => o.key === UNASSIGNED_BRAND_FILTER), false);
});

test('resolveTrackedOrderTotalAmount excludes cancelled and refunded items even when totalAmount is stale', () => {
  const allProducts = collectAllStorefrontProducts(STOREFRONT_BRAND_PAGES);

  // Partial cancellation ignores stale totalAmount=258000 and sums only active rows
  const partialTotal = resolveTrackedOrderTotalAmount(
    {
      totalAmount: 258000,
      items: [
        { productName: 'D13 - Tiramisu nguyên bản mini', textureNote: 'DODO', qty: 1, unitPrice: 111000, cancelled: true },
        { productName: 'T02 - Thỏ siêu mini', textureNote: '0707TOYCLUB', qty: 1, unitPrice: 36000 },
        { productName: 'D49 - Tiramisu dâu mini', textureNote: 'DODO', qty: 1, unitPrice: 111000, refunded: true },
      ],
    },
    allProducts,
    BUILT_IN_BRAND_LIBRARY
  );
  assert.equal(partialTotal, 36000);

  // Full cancellation/refund returns 0
  const allExcluded = resolveTrackedOrderTotalAmount(
    {
      totalAmount: 142000,
      items: [
        { productName: 'D16 - Daifuku chuột', textureNote: 'DODO', qty: 1, unitPrice: 142000, cancelled: true },
      ],
    },
    allProducts,
    BUILT_IN_BRAND_LIBRARY
  );
  assert.equal(allExcluded, 0);
});








