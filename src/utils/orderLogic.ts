import { GROUP_META_MAP, VIETNAM_BANKS } from '../data/catalog';
import type {
  CartLineItem,
  CartSummary,
  CustomerInfo,
  PaymentGateMode,
  PaymentGateResult,
  ProductItem,
  SavedBrandCatalog,
  ShopSettings,
  SortOption,
  StoreSchedule,
  StoreScheduleStatus,
  SubmittedOrder,
} from '../types/order';

export const CORE_RULE_INDICES = [0, 1, 2] as const;

export const DEFAULT_CLOSED_MESSAGE =
  'Đợt order lần này đã chốt sổ rồi nha cục dàng! Hẹn gặp bạn ở đợt mở order tiếp theo trên @BuriTabadi nhé.';

export const DEFAULT_STORE_SCHEDULE: StoreSchedule = {
  mode: 'always_open',
  closeAtMs: 0,
  batchLabel: 'Ăn Khoai Môn',
  closedMessage: DEFAULT_CLOSED_MESSAGE,
};

export function calculateCloseAtFromDuration(
  nowMs: number,
  days: number,
  hours: number,
  minutes: number
): number {
  const safeDays = Number.isFinite(days) ? Math.max(0, Math.floor(days)) : 0;
  const safeHours = Number.isFinite(hours) ? Math.max(0, Math.floor(hours)) : 0;
  const safeMinutes = Number.isFinite(minutes) ? Math.max(0, Math.floor(minutes)) : 0;
  const durationMs = ((safeDays * 24 + safeHours) * 60 + safeMinutes) * 60_000;
  return Math.round(nowMs + durationMs);
}

export function evaluateStoreSchedule(
  schedule: Pick<StoreSchedule, 'mode' | 'closeAtMs'>,
  nowMs: number = Date.now()
): StoreScheduleStatus {
  if (schedule.mode === 'manual_closed') {
    return { isOpen: false, reason: 'manual_closed', remainingMs: 0 };
  }
  if (schedule.mode === 'timed') {
    if (!Number.isFinite(schedule.closeAtMs) || schedule.closeAtMs <= 0 || nowMs >= schedule.closeAtMs) {
      return { isOpen: false, reason: 'expired', remainingMs: 0 };
    }
    return {
      isOpen: true,
      reason: 'timed_open',
      remainingMs: schedule.closeAtMs - nowMs,
    };
  }
  return { isOpen: true, reason: 'always_open', remainingMs: 0 };
}

export function formatCountdownVi(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  if (days > 0) {
    return `${days} ngày ${hh}:${mm}:${ss}`;
  }
  return `${hh}:${mm}:${ss}`;
}

export function formatCloseTimeVi(closeAtMs: number): string {
  if (!Number.isFinite(closeAtMs) || closeAtMs <= 0) return '';
  const d = new Date(closeAtMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${hh}:${mm} · ${dd}/${mo}/${yyyy}`;
}

export function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('vi-VN')}₫`;
}

export function formatWeight(grams: number): string {
  const safe = Number.isFinite(grams) ? Math.max(0, Math.round(grams)) : 0;
  if (safe >= 1000) {
    return `${safe}g (${(safe / 1000).toFixed(2)} kg)`;
  }
  return `${safe}g`;
}

export function createOrderCode(date: Date = new Date(), randomSeed?: number): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const num =
    typeof randomSeed === 'number'
      ? Math.floor(1000 + (Math.abs(randomSeed) % 9000))
      : Math.floor(1000 + Math.random() * 9000);
  return `BT${dd}${mm}-${num}`;
}

export function canUnlockAgreement(readRuleIndices: number[]): boolean {
  const set = new Set(readRuleIndices);
  return CORE_RULE_INDICES.every((idx) => set.has(idx));
}

export function countCoreRulesRead(readRuleIndices: number[]): number {
  const set = new Set(readRuleIndices);
  return CORE_RULE_INDICES.filter((idx) => set.has(idx)).length;
}

export function canNavigateToRulePage(targetIndex: number, readRuleIndices: number[]): boolean {
  if (targetIndex <= 0) return true;
  const set = new Set(readRuleIndices);
  for (let i = 0; i < targetIndex; i += 1) {
    if (!set.has(i)) return false;
  }
  return true;
}

export interface CustomerValidationErrors {
  name?: string;
  contact?: string;
}

export function validateCustomerInfo(customer: CustomerInfo): CustomerValidationErrors {
  const errors: CustomerValidationErrors = {};
  if (!customer.name.trim() || customer.name.trim().length < 2) {
    errors.name = 'Bạn nhập giúp Buri họ tên kèm tên tài khoản Zalo nha.';
  }
  if (!customer.contact.trim() || customer.contact.trim().length < 5) {
    errors.contact = 'Bạn để lại số điện thoại hoặc link Zalo để Buri tiện báo khi hàng về nhé.';
  }
  return errors;
}

export function getProductTexture(product: ProductItem): string {
  if (product.textureNote && product.textureNote.trim()) {
    return product.textureNote.trim();
  }
  return GROUP_META_MAP[product.group]?.textureDescription || product.group;
}

export function getProductGroups(products: ProductItem[]): string[] {
  const unique = Array.from(new Set(products.map((p) => p.group)));
  return unique.sort((a, b) => {
    const orderA = GROUP_META_MAP[a]?.order ?? 99;
    const orderB = GROUP_META_MAP[b]?.order ?? 99;
    if (orderA !== orderB) return orderA - orderB;
    return a.localeCompare(b, 'vi');
  });
}

export interface FilterOptions {
  group: string;
  search: string;
  sortBy: SortOption;
  onlySelected: boolean;
  cart: Record<string, number>;
}

export function filterAndSortProducts(
  products: ProductItem[],
  options: FilterOptions
): ProductItem[] {
  const q = options.search.trim().toLowerCase();

  const filtered = products.filter((item) => {
    if (item.inStock === false) return false;
    if (options.group !== 'Tất cả' && item.group !== options.group) return false;
    if (options.onlySelected && !(options.cart[item.id] > 0)) return false;
    if (q) {
      const texture = getProductTexture(item).toLowerCase();
      const haystack = `${item.code} ${item.name} ${item.group} ${texture} ${item.weight}g`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (options.sortBy === 'default') return filtered;

  return [...filtered].sort((a, b) => {
    switch (options.sortBy) {
      case 'price_asc':
        return a.price - b.price;
      case 'price_desc':
        return b.price - a.price;
      case 'weight_desc':
        return b.weight - a.weight;
      case 'weight_asc':
        return a.weight - b.weight;
      default:
        return 0;
    }
  });
}

export interface PaginationResult<T> {
  pageItems: T[];
  totalItems: number;
  totalPages: number;
  currentPage: number;
  needsPagination: boolean;
}

export function paginateItems<T>(items: T[], requestedPage: number, pageSize: number): PaginationResult<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize) || 12);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, Math.floor(requestedPage) || 1), totalPages);
  const start = (currentPage - 1) * safePageSize;
  return {
    pageItems: items.slice(start, start + safePageSize),
    totalItems,
    totalPages,
    currentPage,
    needsPagination: totalPages > 1,
  };
}

export function calculateCartSummary(
  products: ProductItem[],
  cart: Record<string, number>,
  weightFeePerKg: number = 25000
): CartSummary {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const items: CartLineItem[] = [];
  let totalQty = 0;
  let totalWeightGram = 0;
  let subtotalVnd = 0;

  for (const [productId, rawQty] of Object.entries(cart)) {
    const qty = Math.floor(Number(rawQty) || 0);
    if (qty <= 0) continue;
    const product = productMap.get(productId);
    if (!product) continue;

    const lineTotal = product.price * qty;
    const lineWeight = product.weight * qty;
    items.push({ product, qty, lineTotal, lineWeight });
    totalQty += qty;
    totalWeightGram += lineWeight;
    subtotalVnd += lineTotal;
  }

  const totalWeightKg = Number((totalWeightGram / 1000).toFixed(2));
  const estimatedWeightFeeVnd = Math.round((totalWeightGram / 1000) * weightFeePerKg);

  return {
    items,
    totalQty,
    totalWeightGram,
    totalWeightKg,
    subtotalVnd,
    estimatedWeightFeeVnd,
  };
}

export function buildVietQrUrl(
  settings: Pick<ShopSettings, 'bankId' | 'bankAccount' | 'bankHolder'>,
  amount: number,
  orderCode: string
): string {
  const bankId = encodeURIComponent((settings.bankId || 'MBB').trim().toUpperCase());
  const account = encodeURIComponent((settings.bankAccount || '').replace(/\s+/g, ''));
  const cleanAmount = Math.max(0, Math.round(amount));
  const addInfo = encodeURIComponent(orderCode.trim());
  const accountName = encodeURIComponent((settings.bankHolder || 'BURI TABADI').trim());
  return `https://img.vietqr.io/image/${bankId}-${account}-compact2.png?amount=${cleanAmount}&addInfo=${addInfo}&accountName=${accountName}`;
}

function emvTlv(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, '0')}${value}`;
}

function crc16CcittFalse(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Generates an official EMVCo / NAPAS 247 VietQR payload string scannable by all Vietnamese banking apps.
 */
export function buildVietQrEmvPayload(
  settings: Pick<ShopSettings, 'bankId' | 'bankAccount'>,
  amount: number,
  orderCode: string
): string {
  const bank = VIETNAM_BANKS.find(
    (b) => b.id.toUpperCase() === (settings.bankId || 'MBB').trim().toUpperCase()
  );
  const bankBin = bank?.bin || '970422';
  const account = (settings.bankAccount || '090123456789').replace(/\s+/g, '');
  const cleanAmount = Math.max(0, Math.round(amount));
  const cleanPurpose = orderCode.trim().replace(/[^A-Za-z0-9 -]/g, '').slice(0, 25);

  const merchantAccountSub =
    emvTlv('00', 'A000000727') +
    emvTlv('01', emvTlv('00', bankBin) + emvTlv('01', account)) +
    emvTlv('02', 'QRIBFTTA');

  const body =
    emvTlv('00', '01') +
    emvTlv('01', cleanAmount > 0 ? '12' : '11') +
    emvTlv('38', merchantAccountSub) +
    emvTlv('53', '704') +
    (cleanAmount > 0 ? emvTlv('54', String(cleanAmount)) : '') +
    emvTlv('58', 'VN') +
    (cleanPurpose ? emvTlv('62', emvTlv('08', cleanPurpose)) : '') +
    '6304';

  return `${body}${crc16CcittFalse(body)}`;
}

export function parseVndInput(raw: string): number {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
}

export interface EvaluatePaymentGateInput {
  mode: PaymentGateMode;
  orderTotal: number;
  paidAmountInput: string;
  transactionRef: string;
  hasBillFile: boolean;
  webhookVerified: boolean;
  webhookReceivedAmount?: number;
}

export function evaluatePaymentGate(input: EvaluatePaymentGateInput): PaymentGateResult {
  const orderTotal = Math.max(0, Math.round(input.orderTotal));

  if (orderTotal <= 0) {
    return {
      unlocked: false,
      status: 'idle',
      paidAmount: 0,
      shortfallVnd: 0,
      overpaidVnd: 0,
      message: 'Giỏ hàng đang trống.',
    };
  }

  if (input.mode === 'webhook_auto') {
    const received = Math.max(0, Math.round(input.webhookReceivedAmount ?? 0));
    if (input.webhookVerified && received >= orderTotal) {
      return {
        unlocked: true,
        status: 'verified',
        paidAmount: received,
        shortfallVnd: 0,
        overpaidVnd: Math.max(0, received - orderTotal),
        message: `Hệ thống đã đối chiếu tự động thành công (${formatVnd(received)}). Bạn có thể gửi đơn vào Google Sheet.`,
      };
    }
    if (received > 0 && received < orderTotal) {
      const shortfall = orderTotal - received;
      return {
        unlocked: false,
        status: 'underpaid',
        paidAmount: received,
        shortfallVnd: shortfall,
        overpaidVnd: 0,
        message: `Ngân hàng mới ghi nhận ${formatVnd(received)}, còn thiếu ${formatVnd(shortfall)}. Chưa thể ghi đơn lên Sheet.`,
      };
    }
    return {
      unlocked: false,
      status: 'idle',
      paidAmount: 0,
      shortfallVnd: orderTotal,
      overpaidVnd: 0,
      message: 'Chưa ghi nhận chuyển khoản khớp mã đơn. Vui lòng quét QR rồi bấm kiểm tra giao dịch.',
    };
  }

  // Strict manual bill + transferred amount gate
  const paidAmount = parseVndInput(input.paidAmountInput);
  if (paidAmount <= 0) {
    return {
      unlocked: false,
      status: 'idle',
      paidAmount: 0,
      shortfallVnd: orderTotal,
      overpaidVnd: 0,
      message: 'Nhập số tiền bạn đã chuyển khoản và đính kèm ảnh bill hoặc mã giao dịch để mở khóa gửi đơn.',
    };
  }

  if (paidAmount < orderTotal) {
    const shortfall = orderTotal - paidAmount;
    return {
      unlocked: false,
      status: 'underpaid',
      paidAmount,
      shortfallVnd: shortfall,
      overpaidVnd: 0,
      message: `Số tiền chuyển khoản chưa đủ: còn thiếu ${formatVnd(shortfall)}. Buri chỉ nhận chuyển khoản đủ 100% trước khi ghi vào Sheet.`,
    };
  }

  const hasRef = input.transactionRef.trim().length >= 4;
  if (!hasRef && !input.hasBillFile) {
    return {
      unlocked: false,
      status: 'missing_proof',
      paidAmount,
      shortfallVnd: 0,
      overpaidVnd: Math.max(0, paidAmount - orderTotal),
      message: 'Vui lòng đính kèm ảnh bill chuyển khoản hoặc nhập mã giao dịch ngân hàng (tối thiểu 4 ký tự).',
    };
  }

  const overpaidVnd = Math.max(0, paidAmount - orderTotal);
  return {
    unlocked: true,
    status: 'verified',
    paidAmount,
    shortfallVnd: 0,
    overpaidVnd,
    message:
      overpaidVnd > 0
        ? `Đã xác nhận đủ tiền (${formatVnd(paidAmount)}, dư ${formatVnd(overpaidVnd)} so với tổng đơn). Cổng gửi đơn đã mở.`
        : `Đã xác nhận chuyển khoản đủ 100% (${formatVnd(paidAmount)}). Cổng gửi đơn vào Google Sheet đã mở.`,
  };
}

/**
 * Formats order lines into the exact 12-column schema of Buri Tabadi - Order Google Sheet:
 * [Tên khách, Tên sản phẩm, Ghi chú chất, Số lượng, Giá ord,
 *  Đã CK, Đã đặt hàng, Hãng đã chuyển phát, Đã về kho, Tổng số món/khách, Đã huỷ, Đã hoàn tiền]
 */
export function formatOrderRowsForSheet(order: Pick<SubmittedOrder, 'orderCode' | 'customer' | 'summary'>): (string | number | boolean)[][] {
  const customerLabel = `${order.customer.name.trim()} (${order.customer.contact.trim()}) [${order.orderCode}]`;

  return order.summary.items.map((line, idx) => [
    idx === 0 ? customerLabel : '',
    `${line.product.code} - ${line.product.name}`,
    `${line.product.group} · ${getProductTexture(line.product)}`,
    line.qty,
    line.product.price.toLocaleString('vi-VN'),
    true, // Đã CK — always true because strict gate enforces 100% payment first
    false, // Đã đặt hàng
    false, // Hãng đã chuyển phát
    false, // Đã về kho
    idx === 0 ? order.summary.totalQty : '',
    false, // Đã huỷ
    false, // Đã hoàn tiền
  ]);
}

export function slugifyBrandId(brandName: string): string {
  const ascii = brandName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);

  if (ascii.length >= 2) {
    return `brand_${ascii}`;
  }

  // Deterministic hash fallback for non-ASCII brand names (e.g., Chinese brand titles like 捏个晚安)
  let hash = 2166136261;
  const trimmed = brandName.trim() || 'brand';
  for (let i = 0; i < trimmed.length; i += 1) {
    hash ^= trimmed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `brand_${(hash >>> 0).toString(36)}`;
}

export function mergeBrandLibrary(
  builtIn: SavedBrandCatalog[],
  saved: SavedBrandCatalog[]
): SavedBrandCatalog[] {
  const map = new Map<string, SavedBrandCatalog>();
  for (const item of builtIn) {
    map.set(item.brandId, item);
  }
  for (const item of saved) {
    const existing = map.get(item.brandId);
    map.set(item.brandId, {
      ...item,
      isBuiltIn: existing?.isBuiltIn || item.isBuiltIn || false,
    });
  }
  return Array.from(map.values()).sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
}

export function parseCatalogImport(rawText: string, fallbackGroup: string = 'Đợt mới'): ProductItem[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // Try JSON array first
  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry, i): ProductItem | null => {
        if (!entry || typeof entry !== 'object') return null;
        const name = String(entry.name || entry.tenSP || '').trim();
        if (!name) return null;
        const code = String(entry.code || entry.id || `MẪU ${String(i + 1).padStart(2, '0')}`).trim();
        return {
          id: String(entry.id || `IMP-${i + 1}`),
          code,
          name,
          group: String(entry.group || entry.nhom || entry.dotOrder || fallbackGroup).trim(),
          weight: Number(String(entry.weight ?? entry.soGram ?? 0).replace(/[^0-9.]/g, '')) || 0,
          price: Number(String(entry.price ?? entry.giaOrd ?? 0).replace(/[^0-9]/g, '')) || 0,
          textureNote: entry.textureNote || entry.chatBun ? String(entry.textureNote || entry.chatBun) : undefined,
          imageUrl: entry.imageUrl || entry.linkAnh ? String(entry.imageUrl || entry.linkAnh) : undefined,
          inStock: entry.inStock !== false,
        };
      })
      .filter((x): x is ProductItem => x !== null);
  }

  // Otherwise parse CSV / TSV lines: code, name, group, weight, price, textureNote?, imageUrl?
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: ProductItem[] = [];
  lines.forEach((line, idx) => {
    const delimiter = line.includes('\t') ? '\t' : ',';
    const cols = line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
    // Skip header row if detected
    if (idx === 0 && /ten|name|gia|price|mau|code/i.test(cols.join(' '))) {
      return;
    }
    if (cols.length < 2) return;

    const code = cols[0] || `MẪU ${String(items.length + 1).padStart(2, '0')}`;
    const name = cols[1];
    if (!name) return;

    const group = cols[2] || fallbackGroup;
    const weight = Number(String(cols[3] || '0').replace(/[^0-9.]/g, '')) || 0;
    const price = Number(String(cols[4] || '0').replace(/[^0-9]/g, '')) || 0;
    const textureNote = cols[5] || undefined;
    const imageUrl = cols[6] || undefined;

    items.push({
      id: `CSV-${items.length + 1}`,
      code,
      name,
      group,
      weight,
      price,
      textureNote,
      imageUrl,
      inStock: true,
    });
  });

  return items;
}
