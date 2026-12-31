import { GROUP_META_MAP, VIETNAM_BANKS } from '../data/catalog';
import type {
  BrandAvailabilityConfig,
  BrandAvailabilityStatus,
  CartLineItem,
  CartSummary,
  CustomerInfo,
  PaymentGateMode,
  PaymentGateResult,
  ProductItem,
  RuleEntry,
  RulePage,
  SavedBrandCatalog,
  ShopSettings,
  SortOption,
  StorefrontBrandPage,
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

export function formatProductWeightLabel(product: Pick<ProductItem, 'weight' | 'weightLabel'>): string {
  if (product.weightLabel && product.weightLabel.trim()) {
    return product.weightLabel.trim();
  }
  const safe = Number.isFinite(product.weight) ? Math.max(0, Math.round(product.weight)) : 0;
  return safe > 0 ? `${safe}g` : '';
}

export function buildStorefrontBrandPages(
  builtInPages: StorefrontBrandPage[],
  activeBrandId: string,
  activeProducts: ProductItem[],
  activeBrandName: string,
  activeSheetTab: string
): StorefrontBrandPage[] {
  const pages = [...builtInPages];
  if (activeProducts.length === 0) return pages;

  const builtInIds = new Set(builtInPages.map((p) => p.brandId));
  if (!builtInIds.has(activeBrandId)) {
    pages.unshift({
      brandId: activeBrandId || slugifyBrandId(activeBrandName || 'Đợt hiện tại'),
      brandName: activeBrandName || 'Đợt hiện tại',
      sheetTab: activeSheetTab || activeBrandName || 'Đợt hiện tại',
      subtitle: 'Danh mục hãng đang mở bán.',
      products: activeProducts,
    });
  }
  return pages;
}

export function normalizeBrandControls(
  saved?: Record<string, BrandAvailabilityConfig> | null,
  defaults?: Record<string, BrandAvailabilityConfig> | null
): Record<string, BrandAvailabilityConfig> {
  const merged: Record<string, BrandAvailabilityConfig> = {};
  const applySource = (src?: Record<string, BrandAvailabilityConfig> | null) => {
    if (!src || typeof src !== 'object') return;
    for (const [brandId, raw] of Object.entries(src)) {
      if (!brandId || !raw || typeof raw !== 'object') continue;
      const openAtMs =
        Number.isFinite(Number(raw.openAtMs)) && Number(raw.openAtMs) > 0
          ? Math.round(Number(raw.openAtMs))
          : 0;
      const closeAtMs =
        Number.isFinite(Number(raw.closeAtMs)) && Number(raw.closeAtMs) > 0
          ? Math.round(Number(raw.closeAtMs))
          : 0;
      merged[brandId] = {
        enabled: raw.enabled !== false,
        ...(openAtMs > 0 ? { openAtMs } : {}),
        ...(closeAtMs > 0 ? { closeAtMs } : {}),
      };
    }
  };
  applySource(defaults);
  applySource(saved);
  return merged;
}

export function evaluateBrandAvailability(
  config: BrandAvailabilityConfig | undefined,
  nowMs: number = Date.now()
): BrandAvailabilityStatus {
  const enabled = config ? config.enabled !== false : true;
  const openAtMs =
    config && Number.isFinite(Number(config.openAtMs)) && Number(config.openAtMs) > 0
      ? Math.round(Number(config.openAtMs))
      : 0;
  const closeAtMs =
    config && Number.isFinite(Number(config.closeAtMs)) && Number(config.closeAtMs) > 0
      ? Math.round(Number(config.closeAtMs))
      : 0;

  if (!enabled) {
    return {
      visible: false,
      isOpen: false,
      reason: 'hidden',
      remainingMs: 0,
      openAtMs,
      closeAtMs,
    };
  }

  if (openAtMs > 0 && nowMs < openAtMs) {
    return {
      visible: true,
      isOpen: false,
      reason: 'scheduled_upcoming',
      remainingMs: openAtMs - nowMs,
      openAtMs,
      closeAtMs,
    };
  }

  if (closeAtMs > 0 && nowMs >= closeAtMs) {
    return {
      visible: true,
      isOpen: false,
      reason: 'expired',
      remainingMs: 0,
      openAtMs,
      closeAtMs,
    };
  }

  if (closeAtMs > 0 && nowMs < closeAtMs) {
    return {
      visible: true,
      isOpen: true,
      reason: 'timed_open',
      remainingMs: closeAtMs - nowMs,
      openAtMs,
      closeAtMs,
    };
  }

  return {
    visible: true,
    isOpen: true,
    reason: 'open_always',
    remainingMs: 0,
    openAtMs,
    closeAtMs,
  };
}

export function hasActiveBrandTimers(
  brandControls?: Record<string, BrandAvailabilityConfig> | null
): boolean {
  if (!brandControls) return false;
  return Object.values(brandControls).some(
    (cfg) =>
      cfg &&
      cfg.enabled !== false &&
      ((Number(cfg.openAtMs) || 0) > 0 || (Number(cfg.closeAtMs) || 0) > 0)
  );
}

export function filterVisibleStorefrontBrandPages(
  allPages: StorefrontBrandPage[],
  brandControls?: Record<string, BrandAvailabilityConfig> | null
): StorefrontBrandPage[] {
  if (!brandControls) return allPages;
  return allPages.filter((page) => {
    const cfg = brandControls[page.brandId];
    return cfg ? cfg.enabled !== false : true;
  });
}

export function resolveCatalogBrandPages(params: {
  allPages: StorefrontBrandPage[];
  brandControls?: Record<string, BrandAvailabilityConfig> | null;
  isAdmin: boolean;
}): StorefrontBrandPage[] {
  if (params.isAdmin) {
    return params.allPages;
  }
  return filterVisibleStorefrontBrandPages(params.allPages, params.brandControls);
}

export function resolveBrandPageForProductId(
  productId: string,
  allPages: StorefrontBrandPage[]
): StorefrontBrandPage | undefined {
  return allPages.find((bp) => bp.products.some((p) => p.id === productId));
}

export interface UnavailableCartItemInfo {
  cartKey: string;
  productId: string;
  productCode: string;
  productName: string;
  brandId: string;
  brandName: string;
  reason: 'hidden' | 'scheduled_upcoming' | 'expired';
}

export function findUnavailableCartItems(
  items: CartLineItem[],
  allPages: StorefrontBrandPage[],
  brandControls?: Record<string, BrandAvailabilityConfig> | null,
  nowMs: number = Date.now()
): UnavailableCartItemInfo[] {
  const unavailable: UnavailableCartItemInfo[] = [];
  for (const line of items) {
    const ownerBrand = resolveBrandPageForProductId(line.product.id, allPages);
    if (!ownerBrand) continue;
    const ownerProduct = ownerBrand.products.find((p) => p.id === line.product.id);
    if (line.product.inStock === false || ownerProduct?.inStock === false) {
      unavailable.push({
        cartKey: line.cartKey,
        productId: line.product.id,
        productCode: line.product.code,
        productName: line.product.name,
        brandId: ownerBrand.brandId,
        brandName: ownerBrand.brandName,
        reason: 'hidden',
      });
      continue;
    }
    const status = evaluateBrandAvailability(brandControls?.[ownerBrand.brandId], nowMs);
    if (!status.isOpen) {
      unavailable.push({
        cartKey: line.cartKey,
        productId: line.product.id,
        productCode: line.product.code,
        productName: line.product.name,
        brandId: ownerBrand.brandId,
        brandName: ownerBrand.brandName,
        reason:
          status.reason === 'hidden' ||
          status.reason === 'scheduled_upcoming' ||
          status.reason === 'expired'
            ? status.reason
            : 'hidden',
      });
    }
  }
  return unavailable;
}

export function pruneHiddenBrandItemsFromCart(
  cart: Record<string, number>,
  allPages: StorefrontBrandPage[],
  brandControls?: Record<string, BrandAvailabilityConfig> | null
): { nextCart: Record<string, number>; removedKeys: string[]; removedBrandNames: string[] } {
  const nextCart: Record<string, number> = {};
  const removedKeys: string[] = [];
  const removedBrands = new Set<string>();

  for (const [cartKey, qty] of Object.entries(cart)) {
    if (!qty || qty <= 0) continue;
    const { productId } = parseCartKey(cartKey);
    const ownerBrand = resolveBrandPageForProductId(productId, allPages);
    const ownerProduct = ownerBrand?.products.find((p) => p.id === productId);
    if (ownerBrand && (brandControls?.[ownerBrand.brandId]?.enabled === false || ownerProduct?.inStock === false)) {
      removedKeys.push(cartKey);
      removedBrands.add(ownerBrand.brandName);
      continue;
    }
    nextCart[cartKey] = qty;
  }

  return {
    nextCart,
    removedKeys,
    removedBrandNames: Array.from(removedBrands),
  };
}

export function mergeRemoteStoreSettings(
  local: ShopSettings,
  remote: Partial<ShopSettings> | null | undefined,
  defaultBrandControls?: Record<string, BrandAvailabilityConfig> | null
): ShopSettings {
  if (!remote || typeof remote !== 'object') return local;
  const localTs = Number(local.brandControlsUpdatedAtMs) || 0;
  const remoteTs = Number(remote.brandControlsUpdatedAtMs) || 0;
  const remoteHasBrandControls = Boolean(
    remote.brandControls && typeof remote.brandControls === 'object' && Object.keys(remote.brandControls).length > 0
  );
  // Keep local brandControls whenever local has a strictly newer saved timestamp
  const useRemoteBrandControls =
    remoteHasBrandControls && (localTs === 0 || remoteTs >= localTs);

  const nextBrandControls = normalizeBrandControls(
    useRemoteBrandControls ? remote.brandControls : local.brandControls,
    defaultBrandControls
  );

  return {
    ...local,
    ...remote,
    brandControls: nextBrandControls,
    brandControlsUpdatedAtMs: useRemoteBrandControls ? Math.max(remoteTs, localTs) : localTs,
  };
}

export function mergeRemoteStoreSchedule(
  local: StoreSchedule,
  remote: StoreSchedule | null | undefined
): StoreSchedule {
  if (!remote || typeof remote !== 'object') return local;
  const localTs = Number(local.updatedAtMs) || 0;
  const remoteTs = Number(remote.updatedAtMs) || 0;
  if (localTs > 0 && remoteTs < localTs) {
    return local;
  }
  return remote;
}

export function resolveVisibleBatchLabel(
  settingsBatchLabel: string,
  allPages: StorefrontBrandPage[],
  brandControls?: Record<string, BrandAvailabilityConfig> | null
): string {
  const trimmed = String(settingsBatchLabel || '').trim();
  const visiblePages = filterVisibleStorefrontBrandPages(allPages, brandControls);
  if (visiblePages.length === 0) return trimmed || 'Buri Tabadi';

  const matchedPage = allPages.find(
    (p) => p.brandName.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (matchedPage && brandControls?.[matchedPage.brandId]?.enabled === false) {
    return visiblePages.map((p) => p.brandName).join(' · ');
  }
  return trimmed || visiblePages.map((p) => p.brandName).join(' · ');
}

export const DEFAULT_ORDER_SHEET_TAB = 'ORDER';

export function resolveEffectiveSheetTab(
  settingsSheetTab: string | undefined | null,
  allPages: StorefrontBrandPage[],
  brandControls?: Record<string, BrandAvailabilityConfig> | null
): string {
  const trimmed = String(settingsSheetTab || '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'khoadmin') {
    return DEFAULT_ORDER_SHEET_TAB;
  }
  const normalizedTarget = trimmed.toLowerCase();
  const matchedPage = allPages.find(
    (p) =>
      p.sheetTab.trim().toLowerCase() === normalizedTarget ||
      p.brandName.trim().toLowerCase() === normalizedTarget
  );
  if (matchedPage && brandControls?.[matchedPage.brandId]?.enabled === false) {
    return DEFAULT_ORDER_SHEET_TAB;
  }
  return trimmed;
}

export function collectAllStorefrontProducts(pages: StorefrontBrandPage[]): ProductItem[] {
  const seen = new Set<string>();
  const all: ProductItem[] = [];
  for (const page of pages) {
    for (const product of page.products) {
      if (seen.has(product.id)) continue;
      seen.add(product.id);
      all.push(product);
    }
  }
  return all;
}

const ORDER_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 unambiguous chars (no 0/O/1/I/L)
const issuedOrderCodes = new Set<string>();

function encodeUnambiguous(value: number, length: number): string {
  const base = ORDER_CODE_ALPHABET.length;
  let remaining = Math.abs(Math.floor(value));
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out = ORDER_CODE_ALPHABET[remaining % base] + out;
    remaining = Math.floor(remaining / base);
  }
  return out;
}

function generateCryptoSuffix(length: number): string {
  const base = ORDER_CODE_ALPHABET.length;
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ORDER_CODE_ALPHABET[bytes[i] % base];
  }
  return out;
}

export function createOrderCode(
  date: Date = new Date(),
  randomSeed?: number,
  excludeCodes?: Iterable<string>
): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const msOfDay =
    date.getHours() * 3_600_000 +
    date.getMinutes() * 60_000 +
    date.getSeconds() * 1000 +
    date.getMilliseconds();

  if (typeof randomSeed === 'number') {
    const timePart = encodeUnambiguous(msOfDay, 4);
    const seedPart = encodeUnambiguous(Math.abs(Math.floor(randomSeed)), 4);
    return `BT${dd}${mm}-${timePart}${seedPart}`;
  }

  const blocked = new Set<string>(issuedOrderCodes);
  if (excludeCodes) {
    for (const c of excludeCodes) {
      if (c) blocked.add(c.toUpperCase());
    }
  }

  for (let attempt = 0; attempt < 32; attempt += 1) {
    const timePart = encodeUnambiguous((msOfDay + attempt) % 1_048_576, 4);
    const randPart = generateCryptoSuffix(4);
    const candidate = `BT${dd}${mm}-${timePart}${randPart}`;
    if (!blocked.has(candidate)) {
      issuedOrderCodes.add(candidate);
      return candidate;
    }
  }

  const fallback = `BT${dd}${mm}-${encodeUnambiguous(Date.now(), 4)}${generateCryptoSuffix(4)}`;
  issuedOrderCodes.add(fallback);
  return fallback;
}

export const PENDING_ORDER_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface PendingOrderSnapshot {
  orderCode: string;
  cartSignature: string;
  updatedAtMs: number;
}

export function computeCartSignature(cart: Record<string, number>): string {
  return Object.entries(cart)
    .map(([key, rawQty]) => [key.trim(), Math.floor(Number(rawQty) || 0)] as const)
    .filter(([key, qty]) => key.length > 0 && qty > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, qty]) => `${key}:${qty}`)
    .join('|');
}

export function resolveRestoredOrderCode(params: {
  snapshot: Partial<PendingOrderSnapshot> | null | undefined;
  cart: Record<string, number>;
  excludeCodes?: Iterable<string>;
  nowMs?: number;
  date?: Date;
}): string {
  const nowMs = params.nowMs ?? Date.now();
  const signature = computeCartSignature(params.cart);
  const savedCode = typeof params.snapshot?.orderCode === 'string' ? params.snapshot.orderCode.trim() : '';
  const savedSig = typeof params.snapshot?.cartSignature === 'string' ? params.snapshot.cartSignature : '';
  const savedTs = Number(params.snapshot?.updatedAtMs || 0);
  const blocked = new Set<string>();
  if (params.excludeCodes) {
    for (const c of params.excludeCodes) {
      if (c) blocked.add(c.trim().toUpperCase());
    }
  }
  const freshEnough = Number.isFinite(savedTs) && savedTs > 0 && nowMs - savedTs < PENDING_ORDER_TTL_MS;
  const validFormat = /^BT\d{4}-[A-Z2-9]{4,10}$/.test(savedCode);

  if (
    signature.length > 0 &&
    savedSig === signature &&
    freshEnough &&
    validFormat &&
    !blocked.has(savedCode.toUpperCase())
  ) {
    return savedCode;
  }

  return createOrderCode(params.date ?? new Date(nowMs), undefined, params.excludeCodes);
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

export interface RulePartGroup {
  id: string;
  title?: string;
  note?: string;
  entries: RuleEntry[];
}

export function groupRuleParts(page: RulePage): RulePartGroup[] {
  const hasSections = page.items.some((item) => Boolean(item.sectionTitle?.trim()));
  const rawGroups: { title?: string; note?: string; entries: RuleEntry[] }[] = [];

  if (hasSections) {
    for (const item of page.items) {
      if (item.sectionTitle?.trim()) {
        rawGroups.push({
          title: item.sectionTitle,
          note: item.sectionNote,
          entries: [item],
        });
      } else if (rawGroups.length > 0) {
        rawGroups[rawGroups.length - 1].entries.push(item);
      } else {
        rawGroups.push({ entries: [item] });
      }
    }
  } else {
    for (const item of page.items) {
      if (!item.isCalloutBox && item.heading?.trim()) {
        rawGroups.push({ entries: [item] });
      } else if (rawGroups.length > 0) {
        rawGroups[rawGroups.length - 1].entries.push(item);
      } else {
        rawGroups.push({ entries: [item] });
      }
    }
  }

  return rawGroups.map((group, idx) => ({
    ...group,
    id: `${page.id}-part-${idx}`,
  }));
}

export function getAllRulePartIds(ruleDeck: RulePage[]): string[] {
  return ruleDeck.flatMap((page) => groupRuleParts(page).map((part) => part.id));
}

export function isRulePageFullyRead(page: RulePage, readPartIds: string[]): boolean {
  const parts = groupRuleParts(page);
  if (parts.length === 0) return true;
  const checkedSet = new Set(readPartIds);
  return parts.every((part) => checkedSet.has(part.id));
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

export const CART_KEY_SEPARATOR = '::';

export function makeCartKey(productId: string, selectedTexture?: string): string {
  const cleanId = String(productId || '').trim();
  const cleanTexture = String(selectedTexture || '').trim();
  return cleanTexture ? `${cleanId}${CART_KEY_SEPARATOR}${cleanTexture}` : cleanId;
}

export function parseCartKey(cartKey: string): { productId: string; selectedTexture?: string } {
  const idx = cartKey.indexOf(CART_KEY_SEPARATOR);
  if (idx < 0) {
    return { productId: cartKey };
  }
  const productId = cartKey.slice(0, idx);
  const selectedTexture = cartKey.slice(idx + CART_KEY_SEPARATOR.length).trim() || undefined;
  return { productId, selectedTexture };
}

export function getProductTotalQtyInCart(
  productId: string,
  cart: Record<string, number>
): number {
  let total = 0;
  for (const [key, rawQty] of Object.entries(cart)) {
    const qty = Math.floor(Number(rawQty) || 0);
    if (qty <= 0) continue;
    if (parseCartKey(key).productId === productId) {
      total += qty;
    }
  }
  return total;
}

export function formatTextureOptionLabel(
  product: ProductItem,
  textureName?: string
): string | undefined {
  if (!textureName) return undefined;
  const opt = product.textureOptions?.find((t) => t.name === textureName);
  if (!opt) return textureName;
  const parts = [opt.name];
  if (opt.forceRange) parts.push(opt.forceRange);
  if (opt.note) parts.push(`(${opt.note})`);
  return parts.join(' · ');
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

export interface BrandTextureFilterOption {
  label: string;
  count: number;
  kind: 'texture_option' | 'group';
}

export function getBrandTextureFilters(products: ProductItem[]): BrandTextureFilterOption[] {
  const activeProducts = products.filter((p) => p.inStock !== false);
  const usesTextureOptions = activeProducts.some((p) => Array.isArray(p.textureOptions));

  if (usesTextureOptions) {
    const counts = new Map<string, number>();
    let unlistedCount = 0;
    for (const p of activeProducts) {
      const opts = p.textureOptions || [];
      if (opts.length === 0) {
        unlistedCount += 1;
        continue;
      }
      const seenInItem = new Set<string>();
      for (const opt of opts) {
        if (!opt.name || seenInItem.has(opt.name)) continue;
        seenInItem.add(opt.name);
        counts.set(opt.name, (counts.get(opt.name) || 0) + 1);
      }
    }
    const result: BrandTextureFilterOption[] = Array.from(counts.entries()).map(([label, count]) => ({
      label,
      count,
      kind: 'texture_option',
    }));
    if (unlistedCount > 0) {
      result.push({ label: 'Chưa nêu chất', count: unlistedCount, kind: 'texture_option' });
    }
    return result;
  }

  const groups = getProductGroups(activeProducts);
  return groups.map((g) => ({
    label: g,
    count: activeProducts.filter((p) => p.group === g).length,
    kind: 'group',
  }));
}

export function productMatchesFilterLabel(product: ProductItem, filterLabel: string): boolean {
  if (!filterLabel || filterLabel === 'Tất cả') return true;
  if (Array.isArray(product.textureOptions)) {
    if (filterLabel === 'Chưa nêu chất') {
      return product.textureOptions.length === 0;
    }
    return product.textureOptions.some((opt) => opt.name === filterLabel);
  }
  return product.group === filterLabel;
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
    if (options.group !== 'Tất cả' && !productMatchesFilterLabel(item, options.group)) return false;
    if (options.onlySelected && !(getProductTotalQtyInCart(item.id, options.cart) > 0)) return false;
    if (q) {
      const texture = getProductTexture(item).toLowerCase();
      const weightText = formatProductWeightLabel(item).toLowerCase();
      const optionNames = (item.textureOptions || []).map((o) => `${o.name} ${o.forceRange || ''}`).join(' ');
      const haystack = `${item.code} ${item.name} ${item.brandName || ''} ${item.group} ${item.packagingNote || ''} ${texture} ${optionNames} ${weightText}`.toLowerCase();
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

  for (const [cartKey, rawQty] of Object.entries(cart)) {
    const qty = Math.floor(Number(rawQty) || 0);
    if (qty <= 0) continue;
    const { productId, selectedTexture: parsedTexture } = parseCartKey(cartKey);
    const product = productMap.get(productId);
    if (!product) continue;

    const selectedTexture =
      parsedTexture ||
      (product.textureOptions && product.textureOptions.length === 1
        ? product.textureOptions[0].name
        : undefined);
    const selectedTextureDetail = formatTextureOptionLabel(product, selectedTexture);

    const lineTotal = product.price * qty;
    const lineWeight = product.weight * qty;
    items.push({
      cartKey,
      product,
      ...(selectedTexture ? { selectedTexture } : {}),
      ...(selectedTextureDetail ? { selectedTextureDetail } : {}),
      qty,
      lineTotal,
      lineWeight,
    });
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
  paidAmountInput?: string;
  transactionRef?: string;
  hasBillFile: boolean;
  billAiChecking?: boolean;
  billAiVerified?: boolean;
  billAiAmount?: number;
  billAiMessage?: string;
  hasProofToken?: boolean;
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

  // Strict server-verified AI bill gate (blocks random/fake images & self-typed amounts)
  if (input.billAiChecking) {
    return {
      unlocked: false,
      status: 'idle',
      paidAmount: 0,
      shortfallVnd: orderTotal,
      overpaidVnd: 0,
      message: 'Hệ thống đang kiểm tra ảnh bill (số tiền, tài khoản nhận và mã đơn hàng)...',
    };
  }

  if (!input.hasBillFile) {
    return {
      unlocked: false,
      status: 'missing_proof',
      paidAmount: 0,
      shortfallVnd: orderTotal,
      overpaidVnd: 0,
      message:
        'Tải lên ảnh chụp màn hình bill chuyển khoản thành công để hệ thống tự động đối chiếu STK, số tiền và mã đơn.',
    };
  }

  const aiAmount = Math.max(0, Math.round(input.billAiAmount ?? 0));
  if (!input.billAiVerified || !input.hasProofToken) {
    if (aiAmount > 0 && aiAmount < orderTotal) {
      const shortfall = orderTotal - aiAmount;
      return {
        unlocked: false,
        status: 'underpaid',
        paidAmount: aiAmount,
        shortfallVnd: shortfall,
        overpaidVnd: 0,
        message:
          input.billAiMessage ||
          `Số tiền trên bill (${formatVnd(aiAmount)}) chưa đủ tổng đơn (còn thiếu ${formatVnd(shortfall)}).`,
      };
    }
    if (aiAmount > orderTotal) {
      const overpaid = aiAmount - orderTotal;
      return {
        unlocked: false,
        status: 'overpaid',
        paidAmount: aiAmount,
        shortfallVnd: 0,
        overpaidVnd: overpaid,
        message:
          input.billAiMessage ||
          `Số tiền trên bill (${formatVnd(aiAmount)}) lớn hơn tổng đơn ${formatVnd(orderTotal)} (dư ${formatVnd(overpaid)}). Vui lòng không dùng lại bill cũ hoặc liên hệ shop nếu bạn đã chuyển nhầm.`,
      };
    }
    return {
      unlocked: false,
      status: 'underpaid',
      paidAmount: aiAmount,
      shortfallVnd: Math.max(0, orderTotal - aiAmount),
      overpaidVnd: 0,
      message:
        input.billAiMessage ||
        'Ảnh tải lên chưa đạt điều kiện xác thực bill chuyển khoản hợp lệ. Vui lòng chụp lại bill chuyển khoản thành công.',
    };
  }

  if (aiAmount < orderTotal) {
    const shortfall = orderTotal - aiAmount;
    return {
      unlocked: false,
      status: 'underpaid',
      paidAmount: aiAmount,
      shortfallVnd: shortfall,
      overpaidVnd: 0,
      message: `Số tiền trên bill chưa đủ: còn thiếu ${formatVnd(shortfall)}. Buri chỉ nhận chuyển khoản đúng 100% giá trị đơn hàng trước khi ghi vào Sheet.`,
    };
  }

  if (aiAmount > orderTotal) {
    const overpaid = aiAmount - orderTotal;
    return {
      unlocked: false,
      status: 'overpaid',
      paidAmount: aiAmount,
      shortfallVnd: 0,
      overpaidVnd: overpaid,
      message: `Số tiền trên bill (${formatVnd(aiAmount)}) không khớp tổng đơn ${formatVnd(orderTotal)} (dư ${formatVnd(overpaid)}). Vui lòng không dùng lại bill cũ hoặc liên hệ shop nếu bạn đã chuyển nhầm.`,
    };
  }

  return {
    unlocked: true,
    status: 'verified',
    paidAmount: aiAmount,
    shortfallVnd: 0,
    overpaidVnd: 0,
    message:
      input.billAiMessage ||
      `Đã xác thực bill chuyển khoản khớp chính xác (${formatVnd(aiAmount)}). Cổng gửi đơn vào Google Sheet đã mở.`,
  };
}

/**
 * Formats order lines into the exact 13-column schema of Buri Tabadi - Order Google Sheet (A..M):
 * [Tên khách, Tên sản phẩm, Ghi chú chất, Số lượng, Giá ord, Tổng tiền/khách,
 *  Đã CK, Đã đặt hàng, Hãng đã chuyển phát, Đã về kho, Tổng số món/khách, Đã huỷ, Đã hoàn tiền]
 */
export function formatOrderRowsForSheet(order: Pick<SubmittedOrder, 'orderCode' | 'customer' | 'summary'>): (string | number | boolean)[][] {
  const customerLabel = `${order.customer.name.trim()} (${order.customer.contact.trim()}) [${order.orderCode}]`;

  return order.summary.items.map((line, idx) => {
    const product = line.product;
    const variantSuffix =
      product.brandName && product.packagingNote ? ` (${product.packagingNote})` : '';
    const noteParts: string[] = [];
    if (product.brandName && product.brandName !== product.group) {
      noteParts.push(product.brandName);
    }
    if (line.selectedTexture) {
      const detail = line.selectedTextureDetail || line.selectedTexture;
      noteParts.push(`Chọn chất: ${detail}`);
      if (product.extraNote && !detail.includes(product.extraNote)) {
        noteParts.push(product.extraNote);
      }
    } else {
      const textureText = getProductTexture(product);
      if (product.group) {
        noteParts.push(product.group);
      }
      if (textureText && textureText !== product.group) {
        noteParts.push(textureText);
      }
    }

    return [
      idx === 0 ? customerLabel : '',
      `${product.code} - ${product.name}${variantSuffix}`,
      noteParts.join(' · '),
      line.qty,
      product.price.toLocaleString('vi-VN'),
      idx === 0 ? order.summary.subtotalVnd.toLocaleString('vi-VN') : '', // F: Tổng tiền/khách
      true, // G: Đã CK — always true because strict gate enforces 100% payment first
      false, // H: Đã đặt hàng
      false, // I: Hãng đã chuyển phát
      false, // J: Đã về kho
      idx === 0 ? order.summary.totalQty : '', // K: Tổng số món/khách
      false, // L: Đã huỷ
      false, // M: Đã hoàn tiền
    ];
  });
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

function normalizeMatchKey(text: string): string {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function extractPrefixedProductCode(text: string): string | null {
  const normalized = normalizeMatchKey(text);
  const match = normalized.match(/\b([tqdl])\s*0*(\d{1,3})\b/);
  if (!match) return null;
  const num = Number(match[2]);
  if (!Number.isFinite(num) || num <= 0) return null;
  return `${match[1]}${String(num).padStart(2, '0')}`;
}

function extractProductCodeNumber(text: string): number | null {
  const normalized = normalizeMatchKey(text);
  const match = normalized.match(/\b(?:mau|m)\s*0*(\d{1,3})\b/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Matches a Google Sheet tracked row (productName + textureNote) back to its catalog ProductItem.
 * Checks active catalog first, then saved/built-in brand library catalogs, with group/texture disambiguation.
 */
export function resolveTrackedProduct(
  productName: string,
  textureNote: string,
  activeProducts: ProductItem[],
  brandLibrary: SavedBrandCatalog[] = [],
  requireImage = false
): ProductItem | null {
  const rawName = String(productName || '').trim();
  const rawTexture = String(textureNote || '').trim();
  if (!rawName) return null;

  const pool: ProductItem[] = [];
  const seen = new Set<string>();
  const pushProduct = (p: ProductItem) => {
    const img = String(p.imageUrl || '').trim();
    if (requireImage && !img) return;
    const key = `${p.id}|${p.code}|${img}`;
    if (seen.has(key)) return;
    seen.add(key);
    pool.push(p);
  };

  for (const p of activeProducts) pushProduct(p);
  for (const brand of brandLibrary) {
    for (const p of brand.products || []) pushProduct(p);
  }

  if (pool.length === 0) return null;

  const normRowName = normalizeMatchKey(rawName);
  const strippedRowName = normRowName.replace(/^(?:mau|m|t|q|d|l)\s*0*\d{1,3}\s*/, '').trim();
  const normTexture = normalizeMatchKey(rawTexture);
  const prefixedCode = extractPrefixedProductCode(rawName);
  const rowCodeNum = extractProductCodeNumber(rawName);

  // 1a. Exact prefixed code match (e.g. "T01 - Mèo hồng", "Q05 - Soda dâu", "D23 - Mochi sữa", "L01 - Mèo bưởi hồng")
  if (prefixedCode) {
    const exactMatch = pool.find((p) => {
      const pCode = extractPrefixedProductCode(p.code) ?? extractPrefixedProductCode(p.id);
      return pCode === prefixedCode;
    });
    if (exactMatch) {
      return exactMatch;
    }
  }

  // 1b. Numeric MẪU code match (e.g. "MẪU 04 - Bánh gạo nhỏ" -> code number 4 -> M04)
  if (rowCodeNum !== null) {
    const codeMatches = pool.filter((p) => {
      const pCodeNum = extractProductCodeNumber(p.code) ?? extractProductCodeNumber(p.id);
      return pCodeNum === rowCodeNum;
    });
    if (codeMatches.length === 1) {
      return codeMatches[0];
    }
    if (codeMatches.length > 1) {
      const scored = codeMatches
        .map((p) => {
          const pName = normalizeMatchKey(p.name);
          const pGroup = normalizeMatchKey(p.group);
          let score = 0;
          if (
            strippedRowName &&
            (pName === strippedRowName || strippedRowName.includes(pName) || pName.includes(strippedRowName))
          ) {
            score += 4;
          }
          if (normTexture && pGroup && (normTexture.includes(pGroup) || pGroup.includes(normTexture))) {
            score += 2;
          }
          return { p, score };
        })
        .sort((a, b) => b.score - a.score);
      return scored[0].p;
    }
  }

  // 2. Product name match (preferring texture/group match when duplicate names exist across texture groups)
  const targetName = strippedRowName || normRowName;
  if (targetName) {
    let bestProduct: ProductItem | null = null;
    let bestScore = 0;

    for (const p of pool) {
      const pName = normalizeMatchKey(p.name);
      const pCodeAndName = normalizeMatchKey(`${p.code} ${p.name}`);
      const pGroup = normalizeMatchKey(p.group);
      let score = 0;

      if (pCodeAndName === normRowName) {
        score = 10;
      } else if (pName === targetName) {
        score = 8;
      } else if (pName.length >= 3 && (targetName.includes(pName) || pName.includes(targetName))) {
        score = 5;
      }

      if (score > 0 && normTexture && pGroup && (normTexture.includes(pGroup) || pGroup.includes(normTexture))) {
        score += 3;
      }

      if (score > bestScore) {
        bestScore = score;
        bestProduct = p;
      }
    }

    if (bestProduct && bestScore >= 5) {
      return bestProduct;
    }
  }

  return null;
}

/**
 * Matches a Google Sheet tracked row (productName + textureNote) back to its catalog ProductItem image.
 * Checks active catalog first, then saved/built-in brand library catalogs, with group/texture disambiguation.
 */
export function resolveTrackedProductImage(
  productName: string,
  textureNote: string,
  activeProducts: ProductItem[],
  brandLibrary: SavedBrandCatalog[] = []
): string {
  const matched = resolveTrackedProduct(productName, textureNote, activeProducts, brandLibrary, true);
  if (matched?.imageUrl) {
    return matched.imageUrl;
  }

  const normTexture = normalizeMatchKey(String(textureNote || '').trim());
  if (normTexture) {
    for (const [groupName, meta] of Object.entries(GROUP_META_MAP)) {
      const normGroup = normalizeMatchKey(groupName);
      if (normGroup && normTexture.includes(normGroup) && meta.imageSrc) {
        return meta.imageSrc;
      }
    }
  }

  return '';
}

/**
 * Resolves the total paid/transferred VND amount for a tracked order.
 * Prefers the exact Google Sheet totalAmount, falling back to item unitPrices or catalog prices
 * so live tracking works immediately even before Apps Script is re-deployed.
 */
export function resolveTrackedOrderTotalAmount(
  order: {
    totalAmount?: number;
    excludedQty?: number;
    items: Array<{
      productName: string;
      textureNote: string;
      qty: number;
      unitPrice?: number;
      cancelled?: boolean;
      refunded?: boolean;
    }>;
  },
  activeProducts: ProductItem[],
  brandLibrary: SavedBrandCatalog[] = []
): number {
  const items = Array.isArray(order.items) ? order.items : [];
  const activeItems = items.filter((item) => !item.cancelled && !item.refunded);
  if (items.length > 0 && activeItems.length === 0) {
    return 0;
  }

  const hasExcluded = activeItems.length < items.length || Number(order.excludedQty || 0) > 0;
  if (!hasExcluded) {
    const direct = Number(order.totalAmount || 0);
    if (Number.isFinite(direct) && direct > 0) {
      return Math.round(direct);
    }
  }

  let total = 0;
  for (const item of activeItems) {
    const qty = Number.isFinite(item.qty) && item.qty > 0 ? Math.round(item.qty) : 1;
    const directUnit = Number(item.unitPrice || 0);
    if (Number.isFinite(directUnit) && directUnit > 0) {
      total += Math.round(directUnit) * qty;
      continue;
    }
    const matched = resolveTrackedProduct(item.productName, item.textureNote, activeProducts, brandLibrary, false);
    if (matched && Number.isFinite(matched.price) && matched.price > 0) {
      total += Math.round(matched.price) * qty;
    }
  }
  return total;
}

export const UNASSIGNED_BRAND_FILTER = '__other__';

export interface TrackedOrderBrandFilterOption {
  key: string;
  label: string;
  count: number;
}

const AN_KHOAI_MON_CANONICAL_GROUPS = new Set([
  'pho mai sua dua',
  'sua hokkaido',
  'sua lanh ruou gao',
  'sua bo',
  'sua dam',
]);

function buildBrandLookup(activeProducts: ProductItem[], brandLibrary: SavedBrandCatalog[] = []) {
  const knownBrands: Array<{ canonical: string; norm: string }> = [];
  const seenNorms = new Set<string>();
  const productBrandByKey = new Map<string, string>();
  const productBrandById = new Map<string, string>();

  const registerBrandName = (raw?: string) => {
    const canonical = String(raw || '').trim();
    if (!canonical) return;
    const norm = normalizeMatchKey(canonical);
    if (!norm || seenNorms.has(norm)) return;
    seenNorms.add(norm);
    knownBrands.push({ canonical, norm });
  };

  for (const brand of brandLibrary) {
    const brandName = String(brand.brandName || '').trim();
    registerBrandName(brandName);
    if (!brandName) continue;
    for (const p of brand.products || []) {
      productBrandByKey.set(`${p.id}|${p.code}|${p.name}`, brandName);
      if (p.id && !productBrandById.has(p.id)) {
        productBrandById.set(p.id, brandName);
      }
    }
  }

  for (const p of activeProducts) {
    registerBrandName(p.brandName);
  }

  const knownBrandsByLength = [...knownBrands].sort((a, b) => b.norm.length - a.norm.length);
  const normToCanonical = new Map(knownBrands.map((b) => [b.norm, b.canonical]));

  return {
    knownBrands,
    knownBrandsByLength,
    normToCanonical,
    productBrandByKey,
    productBrandById,
  };
}

/**
 * Collects unique display brand names from the brand library and active products, preserving order.
 */
export function collectBrandFilterNames(
  activeProducts: ProductItem[],
  brandLibrary: SavedBrandCatalog[] = []
): string[] {
  return buildBrandLookup(activeProducts, brandLibrary).knownBrands.map((b) => b.canonical);
}

/**
 * Resolves the canonical brand name of a single tracked Sheet row using:
 * 1. Explicit brand segment inside textureNote (separated by "·", "|", or "/")
 * 2. Exact catalog product match via resolveTrackedProduct (code / name / texture group)
 * 3. Token-bounded brand name match inside textureNote or productName
 * 4. Distinctive Ăn Khoai Môn milk/coconut group labels inside textureNote
 */
export function resolveTrackedItemBrand(
  productName: string,
  textureNote: string,
  activeProducts: ProductItem[],
  brandLibrary: SavedBrandCatalog[] = []
): string {
  const rawName = String(productName || '').trim();
  const rawTexture = String(textureNote || '').trim();
  if (!rawName && !rawTexture) return '';

  const lookup = buildBrandLookup(activeProducts, brandLibrary);

  // 1. Explicit brand segment inside textureNote (matches formatOrderRowsForSheet output)
  if (rawTexture) {
    const segments = rawTexture.split(/[·|/]+/);
    for (const seg of segments) {
      const normSeg = normalizeMatchKey(seg);
      if (!normSeg) continue;
      const hit = lookup.normToCanonical.get(normSeg);
      if (hit) return hit;
    }
  }

  // 2. Match tracked row back to its catalog product (covers items without brandName in textureNote)
  if (rawName) {
    const matched = resolveTrackedProduct(rawName, rawTexture, activeProducts, brandLibrary, false);
    if (matched) {
      const explicitBrand = String(matched.brandName || '').trim();
      if (explicitBrand) {
        return lookup.normToCanonical.get(normalizeMatchKey(explicitBrand)) || explicitBrand;
      }
      const mappedBrand =
        lookup.productBrandByKey.get(`${matched.id}|${matched.code}|${matched.name}`) ||
        lookup.productBrandById.get(matched.id);
      if (mappedBrand) return mappedBrand;
    }
  }

  // 3. Space-bounded substring fallback inside textureNote or productName (longest brand first)
  const paddedTexture = rawTexture ? ` ${normalizeMatchKey(rawTexture)} ` : '';
  const paddedName = rawName ? ` ${normalizeMatchKey(rawName)} ` : '';
  for (const brand of lookup.knownBrandsByLength) {
    if (brand.norm.length < 3) continue;
    const needle = ` ${brand.norm} `;
    if ((paddedTexture && paddedTexture.includes(needle)) || (paddedName && paddedName.includes(needle))) {
      return brand.canonical;
    }
  }

  // 4. Distinctive Ăn Khoai Môn groups when an older row only contains the group name
  if (rawTexture) {
    const normTexture = normalizeMatchKey(rawTexture);
    for (const groupNorm of AN_KHOAI_MON_CANONICAL_GROUPS) {
      if (normTexture.includes(groupNorm)) {
        const canonical = lookup.normToCanonical.get('an khoai mon');
        if (canonical) return canonical;
      }
    }
  }

  return '';
}

/**
 * Returns deduplicated canonical brand names referenced by the items in a tracked order.
 */
export function resolveTrackedOrderBrands(
  order: { items: Array<{ productName: string; textureNote: string }> },
  activeProducts: ProductItem[],
  brandLibrary: SavedBrandCatalog[] = []
): string[] {
  const seen = new Set<string>();
  const brands: string[] = [];
  for (const item of order.items || []) {
    const brand = resolveTrackedItemBrand(item.productName, item.textureNote, activeProducts, brandLibrary);
    if (!brand) continue;
    const key = normalizeMatchKey(brand);
    if (seen.has(key)) continue;
    seen.add(key);
    brands.push(brand);
  }
  return brands;
}

/**
 * Builds stable brand filter pill options with per-brand order counts.
 * Uses allOrders to keep pill order and visibility stable (including "Khác" only if needed),
 * while counts reflect countedOrders (e.g. orders already narrowed by the selected status tab).
 */
export function buildTrackedOrderBrandFilterOptions(
  allOrders: Array<{ id: string }>,
  countedOrders: Array<{ id: string }>,
  orderBrandsMap: Map<string, string[]>,
  knownBrandNames: string[]
): TrackedOrderBrandFilterOption[] {
  const labelByKey = new Map<string, string>();
  const orderedKeys: string[] = [];
  const registerKey = (brandName: string) => {
    const trimmed = brandName.trim();
    if (!trimmed || labelByKey.has(trimmed)) return;
    labelByKey.set(trimmed, trimmed);
    orderedKeys.push(trimmed);
  };

  for (const name of knownBrandNames) {
    registerKey(name);
  }

  let hasUnassigned = false;
  for (const order of allOrders) {
    const brands = orderBrandsMap.get(order.id) || [];
    if (brands.length === 0) {
      hasUnassigned = true;
    } else {
      for (const b of brands) registerKey(b);
    }
  }

  const counts = new Map<string, number>();
  for (const order of countedOrders) {
    const brands = orderBrandsMap.get(order.id) || [];
    if (brands.length === 0) {
      counts.set(UNASSIGNED_BRAND_FILTER, (counts.get(UNASSIGNED_BRAND_FILTER) || 0) + 1);
    } else {
      for (const b of brands) {
        counts.set(b, (counts.get(b) || 0) + 1);
      }
    }
  }

  const options: TrackedOrderBrandFilterOption[] = orderedKeys.map((key) => ({
    key,
    label: labelByKey.get(key) || key,
    count: counts.get(key) || 0,
  }));

  if (hasUnassigned) {
    options.push({
      key: UNASSIGNED_BRAND_FILTER,
      label: 'Khác',
      count: counts.get(UNASSIGNED_BRAND_FILTER) || 0,
    });
  }

  return options;
}

export function resolveStepAccess(params: {
  isAdmin: boolean;
  readRuleIndices: number[];
  customerValid: boolean;
  cartQty: number;
}): {
  canAccessStep2: boolean;
  canAccessStep3: boolean;
  canAccessStep4: boolean;
} {
  const canAccessStep2 = params.isAdmin || canUnlockAgreement(params.readRuleIndices);
  const canAccessStep3 = params.isAdmin || (canAccessStep2 && params.customerValid);
  const canAccessStep4 = canAccessStep3 && params.cartQty > 0;
  return { canAccessStep2, canAccessStep3, canAccessStep4 };
}
