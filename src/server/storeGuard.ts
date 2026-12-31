import { DEFAULT_SHOP_SETTINGS, STOREFRONT_BRAND_PAGES } from '../data/catalog.ts';
import type {
  BrandAvailabilityConfig,
  BrandAvailabilityStatus,
  RulePage,
  SavedBrandCatalog,
  ShopSettings,
  StorefrontBrandPage,
  StoreSchedule,
  StoreScheduleStatus,
} from '../types/order.ts';

export interface ServerStoreStateSnapshot {
  schedule: StoreSchedule | null;
  activeCatalog: SavedBrandCatalog | null;
  shopSettings: Partial<ShopSettings> | null;
  ruleDeck: RulePage[] | null;
}

export function normalizeServerBrandControls(
  saved?: Record<string, BrandAvailabilityConfig> | null,
  defaults?: Record<string, BrandAvailabilityConfig> | null
): Record<string, BrandAvailabilityConfig> {
  const merged: Record<string, BrandAvailabilityConfig> = {};
  const applySource = (src?: Record<string, BrandAvailabilityConfig> | null) => {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return;
    for (const [brandId, raw] of Object.entries(src)) {
      if (!brandId || !/^[a-zA-Z0-9_-]{2,80}$/.test(brandId) || !raw || typeof raw !== 'object') {
        continue;
      }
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

export function evaluateServerStoreSchedule(
  schedule: Pick<StoreSchedule, 'mode' | 'closeAtMs'> | null | undefined,
  nowMs: number = Date.now()
): StoreScheduleStatus {
  if (!schedule) {
    return { isOpen: true, reason: 'always_open', remainingMs: 0 };
  }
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

export function evaluateServerBrandAvailability(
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

function normalizeMatchText(text: string): string {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function extractPrefixedCode(text: string): string | null {
  const norm = normalizeMatchText(text);
  const match = norm.match(/\b([tqdl])\s*0*(\d{1,3})\b/);
  if (!match) return null;
  const num = Number(match[2]);
  if (!Number.isFinite(num) || num <= 0) return null;
  return `${match[1]}${String(num).padStart(2, '0')}`;
}

function extractMauCodeNumber(text: string): number | null {
  const norm = normalizeMatchText(text);
  const match = norm.match(/\b(?:mau|m)\s*0*(\d{1,3})\b/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function buildServerBrandPages(
  activeCatalog?: SavedBrandCatalog | null
): StorefrontBrandPage[] {
  const pages = [...STOREFRONT_BRAND_PAGES];
  if (
    activeCatalog &&
    Array.isArray(activeCatalog.products) &&
    activeCatalog.products.length > 0 &&
    !pages.some((p) => p.brandId === activeCatalog.brandId)
  ) {
    pages.unshift({
      brandId: activeCatalog.brandId,
      brandName: activeCatalog.brandName || activeCatalog.brandId,
      sheetTab: activeCatalog.sheetTab || activeCatalog.brandName || 'ORDER',
      subtitle: '',
      products: activeCatalog.products,
    });
  }
  return pages;
}

export function resolveBrandPageForOrderRow(
  productNameRaw: unknown,
  textureNoteRaw: unknown,
  brandPages: StorefrontBrandPage[]
): StorefrontBrandPage | null {
  const productName = String(productNameRaw || '').trim();
  const textureNote = String(textureNoteRaw || '').trim();
  if (!productName && !textureNote) return null;

  const normNote = normalizeMatchText(textureNote);
  const normProduct = normalizeMatchText(productName);

  // 1. Exact prefixed product code match (Txx, Qxx, Dxx, Lxx)
  const prefixedCode = extractPrefixedCode(productName);
  if (prefixedCode) {
    for (const bp of brandPages) {
      const hasMatch = bp.products.some((p) => {
        const pCode = extractPrefixedCode(p.code) || extractPrefixedCode(p.id);
        return pCode === prefixedCode;
      });
      if (hasMatch) return bp;
    }
  }

  // 2. Numeric MẪU xx / Mxx code match (Ăn Khoai Môn)
  const mauNum = extractMauCodeNumber(productName);
  if (mauNum !== null) {
    for (const bp of brandPages) {
      const hasMatch = bp.products.some((p) => {
        const pNum = extractMauCodeNumber(p.code) || extractMauCodeNumber(p.id);
        return pNum === mauNum;
      });
      if (hasMatch) return bp;
    }
  }

  // 3. Explicit brand name in texture/note column (Column C)
  if (normNote) {
    // Check longest brand names first to avoid partial substring shadowing
    const sorted = [...brandPages].sort(
      (a, b) => normalizeMatchText(b.brandName).length - normalizeMatchText(a.brandName).length
    );
    for (const bp of sorted) {
      const normBrand = normalizeMatchText(bp.brandName);
      if (normBrand && normNote.includes(normBrand)) {
        return bp;
      }
    }
  }

  // 4. Exact product name match within any brand catalog
  if (normProduct) {
    const strippedRow = normProduct.replace(/^(?:mau|m|t|q|d|l)\s*0*\d{1,3}\s*/, '').trim();
    if (strippedRow.length >= 3) {
      for (const bp of brandPages) {
        if (bp.products.some((p) => normalizeMatchText(p.name) === strippedRow)) {
          return bp;
        }
      }
    }
  }

  return null;
}

export interface OrderAvailabilityCheckResult {
  ok: boolean;
  code?: 'STORE_CLOSED' | 'BRAND_UNAVAILABLE';
  brandId?: string;
  brandName?: string;
  reason?: 'hidden' | 'scheduled_upcoming' | 'expired' | 'manual_closed';
  message?: string;
}

export function validateOrderAvailability(params: {
  rows: unknown[];
  schedule: StoreSchedule | null | undefined;
  shopSettings: Partial<ShopSettings> | null | undefined;
  activeCatalog?: SavedBrandCatalog | null;
  nowMs?: number;
}): OrderAvailabilityCheckResult {
  const nowMs = params.nowMs ?? Date.now();
  const scheduleStatus = evaluateServerStoreSchedule(params.schedule, nowMs);
  if (!scheduleStatus.isOpen) {
    return {
      ok: false,
      code: 'STORE_CLOSED',
      reason: scheduleStatus.reason === 'manual_closed' ? 'manual_closed' : 'expired',
      message:
        scheduleStatus.reason === 'manual_closed'
          ? 'Cửa hàng hiện đang đóng nhận order. Không thể ghi thêm đơn mới.'
          : 'Đợt nhận order hiện tại đã hết giờ đóng sổ. Không thể ghi thêm đơn mới.',
    };
  }

  const brandPages = buildServerBrandPages(params.activeCatalog);
  const brandControls = normalizeServerBrandControls(
    params.shopSettings?.brandControls,
    DEFAULT_SHOP_SETTINGS.brandControls
  );

  for (const rawRow of params.rows) {
    const row = Array.isArray(rawRow) ? rawRow : [];
    const ownerBrand = resolveBrandPageForOrderRow(row[1], row[2], brandPages);
    if (!ownerBrand) continue;

    const status = evaluateServerBrandAvailability(brandControls[ownerBrand.brandId], nowMs);
    if (!status.isOpen) {
      const reasonMsg =
        status.reason === 'hidden'
          ? `Hãng "${ownerBrand.brandName}" hiện chưa mở nhận order (đang ẩn). Vui lòng bỏ sản phẩm của hãng này khỏi giỏ hàng.`
          : status.reason === 'scheduled_upcoming'
            ? `Hãng "${ownerBrand.brandName}" chưa đến giờ mở nhận order. Vui lòng đợi đến giờ mở.`
            : `Hãng "${ownerBrand.brandName}" đã đóng nhận order. Vui lòng bỏ sản phẩm của hãng này khỏi giỏ hàng.`;
      return {
        ok: false,
        code: 'BRAND_UNAVAILABLE',
        brandId: ownerBrand.brandId,
        brandName: ownerBrand.brandName,
        reason: status.reason === 'hidden' || status.reason === 'scheduled_upcoming' || status.reason === 'expired'
          ? status.reason
          : 'hidden',
        message: reasonMsg,
      };
    }

    const rowProductName = String(row[1] || '').trim();
    const rowPrefixedCode = extractPrefixedCode(rowProductName);
    const rowMauNum = extractMauCodeNumber(rowProductName);
    const normRowName = normalizeMatchText(rowProductName);
    const matchedProduct = ownerBrand.products.find((p) => {
      if (rowPrefixedCode) {
        const pCode = extractPrefixedCode(p.code) || extractPrefixedCode(p.id);
        return pCode === rowPrefixedCode;
      }
      if (rowMauNum !== null) {
        const pNum = extractMauCodeNumber(p.code) || extractMauCodeNumber(p.id);
        return pNum === rowMauNum;
      }
      return Boolean(normRowName && normRowName.includes(normalizeMatchText(p.name)));
    });
    if (matchedProduct?.inStock === false) {
      return {
        ok: false,
        code: 'BRAND_UNAVAILABLE',
        brandId: ownerBrand.brandId,
        brandName: ownerBrand.brandName,
        reason: 'hidden',
        message: `Mẫu "${matchedProduct.code} - ${matchedProduct.name}" hiện đã bán hết. Vui lòng bỏ sản phẩm này khỏi giỏ hàng.`,
      };
    }
  }

  return { ok: true };
}

export function mergeServerStoreStates(
  local: ServerStoreStateSnapshot,
  remote: Partial<ServerStoreStateSnapshot> | null | undefined
): ServerStoreStateSnapshot {
  if (!remote || typeof remote !== 'object') return local;

  const localSchedTs = Number(local.schedule?.updatedAtMs) || 0;
  const remoteSchedTs = Number(remote.schedule?.updatedAtMs) || 0;
  const nextSchedule =
    remote.schedule && (localSchedTs === 0 || remoteSchedTs >= localSchedTs)
      ? remote.schedule
      : local.schedule;

  const localSettings = local.shopSettings;
  const remoteSettings = remote.shopSettings;
  let nextShopSettings = localSettings;
  if (remoteSettings && typeof remoteSettings === 'object') {
    if (!localSettings) {
      nextShopSettings = remoteSettings;
    } else {
      const localBrandTs = Number(localSettings.brandControlsUpdatedAtMs) || 0;
      const remoteBrandTs = Number(remoteSettings.brandControlsUpdatedAtMs) || 0;
      const remoteHasControls = Boolean(
        remoteSettings.brandControls &&
          typeof remoteSettings.brandControls === 'object' &&
          Object.keys(remoteSettings.brandControls).length > 0
      );
      const useRemoteControls =
        remoteHasControls && (localBrandTs === 0 || remoteBrandTs >= localBrandTs);
      nextShopSettings = {
        ...localSettings,
        ...remoteSettings,
        ...(useRemoteControls
          ? {
              brandControls: remoteSettings.brandControls,
              brandControlsUpdatedAtMs: Math.max(remoteBrandTs, localBrandTs),
            }
          : localSettings.brandControls
            ? {
                brandControls: localSettings.brandControls,
                brandControlsUpdatedAtMs: localBrandTs,
              }
            : {}),
      };
    }
  }

  const nextRuleDeck =
    Array.isArray(remote.ruleDeck) && remote.ruleDeck.length > 0 ? remote.ruleDeck : local.ruleDeck;

  return {
    schedule: nextSchedule || null,
    activeCatalog: local.activeCatalog || remote.activeCatalog || null,
    shopSettings: nextShopSettings || null,
    ruleDeck: nextRuleDeck || null,
  };
}
