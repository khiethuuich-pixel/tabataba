import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  MessageSquareText,
  Package,
  PackageCheck,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  SquarePen,
  Tag,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import type {
  OrderTrackingResponse,
  ProductItem,
  SavedBrandCatalog,
  SubmittedOrder,
  TrackedOrderRecord,
  TrackedOrderStage,
} from '../types/order';
import {
  buildTrackedOrderBrandFilterOptions,
  collectBrandFilterNames,
  formatVnd,
  resolveTrackedItemBrand,
  resolveTrackedOrderBrands,
  resolveTrackedOrderTotalAmount,
  resolveTrackedProductImage,
  UNASSIGNED_BRAND_FILTER,
} from '../utils/orderLogic';

interface OrderTrackingStepProps {
  batchLabel: string;
  sheetTab: string;
  sheetId: string;
  gasUrl: string;
  products: ProductItem[];
  brandLibrary: SavedBrandCatalog[];
  isStoreClosed: boolean;
  isAdmin: boolean;
  localOrderHistory: SubmittedOrder[];
  refreshNonce?: number;
  onBackToOrder: () => void;
  onOpenSettings: () => void;
  onEditOrderAsAdmin?: (order: TrackedOrderRecord) => void;
}

type FilterStage = 'all' | 'paid' | 'ordered' | 'shipped' | 'arrived' | 'cancelled';

const STAGE_FILTER_OPTIONS: { key: FilterStage; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'paid', label: 'Đã CK' },
  { key: 'ordered', label: 'Đã đặt hàng' },
  { key: 'shipped', label: 'Hãng đã chuyển' },
  { key: 'arrived', label: 'Đã về kho' },
  { key: 'cancelled', label: 'Huỷ / Hoàn tiền' },
];

const PROGRESS_STEPS: {
  key: 'paid' | 'ordered' | 'shipped' | 'arrived';
  label: string;
  shortLabel: string;
}[] = [
  { key: 'paid', label: 'Đã chuyển khoản', shortLabel: 'Đã CK' },
  { key: 'ordered', label: 'Đã đặt hàng', shortLabel: 'Đã đặt' },
  { key: 'shipped', label: 'Hãng đã chuyển phát', shortLabel: 'Hãng chuyển' },
  { key: 'arrived', label: 'Đã về kho', shortLabel: 'Về kho' },
];

function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function matchesStageFilter(order: TrackedOrderRecord, stage: FilterStage): boolean {
  if (stage === 'all') return true;
  if (stage === 'cancelled') {
    return Boolean(
      order.cancelled || order.refunded || order.stage === 'cancelled' || order.stage === 'refunded'
    );
  }
  return order.stage === stage;
}

function matchesBrandFilter(orderBrands: string[], selectedBrand: string): boolean {
  if (selectedBrand === 'all') return true;
  if (selectedBrand === UNASSIGNED_BRAND_FILTER) return orderBrands.length === 0;
  return orderBrands.includes(selectedBrand);
}

function maskLocalPhoneLast3(contact: string): string {
  const matches = String(contact || '').match(/\d{6,15}/g);
  if (matches && matches.length > 0) {
    return matches[matches.length - 1].slice(-3);
  }
  const digits = String(contact || '').replace(/\D/g, '');
  return digits.length >= 3 ? digits.slice(-3) : '';
}

function mapLocalHistoryToMaskedOrders(
  history: SubmittedOrder[],
  sheetTab: string
): TrackedOrderRecord[] {
  return history.map((order, idx) => {
    const cleanName = order.customer.name.trim() || 'Khách hàng';
    const phoneLast3 = maskLocalPhoneLast3(order.customer.contact);
    const items = order.summary.items.map((line) => ({
      productName: `${line.product.code} - ${line.product.name}`,
      textureNote: line.selectedTextureDetail || line.selectedTexture || line.product.textureNote || line.product.group || '',
      qty: line.qty,
      unitPrice: line.product.price,
      stage: 'paid' as TrackedOrderStage,
      paid: true,
      ordered: false,
      shipped: false,
      arrived: false,
      cancelled: false,
      refunded: false,
    }));
    return {
      id: `local_${order.orderCode || idx}`,
      customerName: cleanName,
      phoneLast3,
      maskedCustomerLabel: phoneLast3 ? `${cleanName} (***${phoneLast3})` : cleanName,
      sheetTab,
      totalQty: order.summary.totalQty,
      totalAmount: order.paidAmount || order.summary.subtotalVnd,
      stage: 'paid',
      paid: true,
      ordered: false,
      shipped: false,
      arrived: false,
      cancelled: false,
      refunded: false,
      items,
    };
  });
}

function getStageDisplay(stage: TrackedOrderStage): {
  label: string;
  badgeClass: string;
  Icon: typeof CheckCircle2;
} {
  switch (stage) {
    case 'arrived':
      return {
        label: 'Đã về kho',
        badgeClass: 'bg-[#EEF9F3] border-[#BFE6D0] text-[#14653E]',
        Icon: PackageCheck,
      };
    case 'shipped':
      return {
        label: 'Hãng đã chuyển phát',
        badgeClass: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]',
        Icon: Truck,
      };
    case 'ordered':
      return {
        label: 'Đã đặt hàng',
        badgeClass: 'bg-[#FFF8E6] border-[#F4DB9A] text-[#8A5A12]',
        Icon: Package,
      };
    case 'paid':
      return {
        label: 'Đã chuyển khoản',
        badgeClass: 'bg-[#FFEFF4] border-[#F5C5D4] text-[#C22F5B]',
        Icon: CheckCircle2,
      };
    case 'refunded':
      return {
        label: 'Đã hoàn tiền',
        badgeClass: 'bg-[#F3F4F6] border-[#D1D5DB] text-[#4B5563]',
        Icon: XCircle,
      };
    case 'cancelled':
      return {
        label: 'Đã huỷ',
        badgeClass: 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]',
        Icon: XCircle,
      };
    default:
      return {
        label: 'Đang đối chiếu',
        badgeClass: 'bg-[#FAF5F0] border-[#E7D6CE] text-[#6A483E]',
        Icon: Clock,
      };
  }
}

function formatSyncTime(ms: number): string {
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export function OrderTrackingStep({
  batchLabel,
  sheetTab,
  sheetId,
  gasUrl,
  products,
  brandLibrary,
  isStoreClosed,
  isAdmin,
  localOrderHistory,
  refreshNonce = 0,
  onBackToOrder,
  onOpenSettings,
  onEditOrderAsAdmin,
}: OrderTrackingStepProps) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<FilterStage>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [trackingState, setTrackingState] = useState<OrderTrackingResponse | null>(null);
  const [fetchError, setFetchError] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [previewItem, setPreviewItem] = useState<{
    imageUrl: string;
    productName: string;
    textureNote: string;
    qty: number;
  } | null>(null);

  const activeSheetTab = sheetTab.trim() || 'ORDER';

  const loadTrackedOrders = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setFetchError('');
      try {
        const params = new URLSearchParams();
        params.set('sheetTab', activeSheetTab);
        if (gasUrl.trim()) params.set('gasUrl', gasUrl.trim());
        if (sheetId.trim()) params.set('sheetId', sheetId.trim());

        const res = await fetch(`/api/orders/track?${params.toString()}`, {
          method: 'GET',
          cache: 'no-store',
        });
        const data = (await res.json().catch(() => null)) as OrderTrackingResponse | null;
        if (!res.ok || !data) {
          setFetchError('Không thể kết nối máy chủ tra cứu đơn hàng lúc này. Bạn thử bấm làm mới nha.');
          return;
        }
        setTrackingState(data);
      } catch {
        setFetchError('Kết nối mạng bị gián đoạn khi tải danh sách từ Google Sheet.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeSheetTab, gasUrl, sheetId]
  );

  useEffect(() => {
    void loadTrackedOrders(refreshNonce > 0);
  }, [loadTrackedOrders, refreshNonce]);

  const isLiveFromSheet = Boolean(trackingState?.ok && trackingState.source !== 'unavailable');

  const displayOrders = useMemo<TrackedOrderRecord[]>(() => {
    if (isLiveFromSheet && trackingState) {
      return trackingState.orders;
    }
    if (localOrderHistory.length > 0) {
      return mapLocalHistoryToMaskedOrders(localOrderHistory, activeSheetTab);
    }
    return [];
  }, [isLiveFromSheet, trackingState, localOrderHistory, activeSheetTab]);

  const knownBrandNames = useMemo(
    () => collectBrandFilterNames(products, brandLibrary),
    [products, brandLibrary]
  );

  const orderBrandsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const order of displayOrders) {
      map.set(order.id, resolveTrackedOrderBrands(order, products, brandLibrary));
    }
    return map;
  }, [displayOrders, products, brandLibrary]);

  const brandFilteredOrders = useMemo(
    () => displayOrders.filter((order) => matchesBrandFilter(orderBrandsMap.get(order.id) || [], brandFilter)),
    [displayOrders, orderBrandsMap, brandFilter]
  );

  const stageCounts = useMemo(() => {
    const counts: Record<FilterStage, number> = {
      all: brandFilteredOrders.length,
      paid: 0,
      ordered: 0,
      shipped: 0,
      arrived: 0,
      cancelled: 0,
    };
    for (const order of brandFilteredOrders) {
      if (matchesStageFilter(order, 'cancelled')) {
        counts.cancelled += 1;
      } else if (order.stage === 'arrived') {
        counts.arrived += 1;
      } else if (order.stage === 'shipped') {
        counts.shipped += 1;
      } else if (order.stage === 'ordered') {
        counts.ordered += 1;
      } else if (order.stage === 'paid') {
        counts.paid += 1;
      }
    }
    return counts;
  }, [brandFilteredOrders]);

  const stageFilteredOrders = useMemo(
    () => displayOrders.filter((order) => matchesStageFilter(order, stageFilter)),
    [displayOrders, stageFilter]
  );

  const brandFilterOptions = useMemo(
    () =>
      buildTrackedOrderBrandFilterOptions(
        displayOrders,
        stageFilteredOrders,
        orderBrandsMap,
        knownBrandNames
      ),
    [displayOrders, stageFilteredOrders, orderBrandsMap, knownBrandNames]
  );

  const hasActiveFilter = Boolean(searchQuery || stageFilter !== 'all' || brandFilter !== 'all');

  const filteredOrders = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    const digitsOnly = searchQuery.replace(/\D/g, '');

    return displayOrders.filter((order) => {
      if (!matchesStageFilter(order, stageFilter)) return false;

      const orderBrands = orderBrandsMap.get(order.id) || [];
      if (!matchesBrandFilter(orderBrands, brandFilter)) return false;

      if (!q && !digitsOnly) return true;

      const haystack = normalizeSearchText(
        [
          order.customerName,
          order.phoneLast3,
          order.maskedCustomerLabel,
          order.shopNote || '',
          ...orderBrands,
          ...order.items.map((it) => `${it.productName} ${it.textureNote} ${it.shopNote || ''}`),
        ].join(' ')
      );

      if (q && haystack.includes(q)) return true;
      if (digitsOnly && order.phoneLast3 && order.phoneLast3.includes(digitsOnly.slice(-3))) {
        return true;
      }
      return false;
    });
  }, [displayOrders, orderBrandsMap, searchQuery, stageFilter, brandFilter]);

  const resolvedTabLabel = trackingState?.sheetTab || activeSheetTab;
  const syncTimeLabel = trackingState?.updatedAtMs ? formatSyncTime(trackingState.updatedAtMs) : '';

  return (
    <main className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-9 space-y-5 sm:space-y-6">
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-dashed border-[#F5CBD8]">
        <div className="space-y-1.5 min-w-0">
          <p className="text-xs sm:text-sm font-bold text-[#825B50] flex items-center flex-wrap gap-2">
            <span>Bước 5 · Theo dõi đơn hàng</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#D43F6B]">Đợt {resolvedTabLabel}</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#9E1F4E]">
            Tra cứu trạng thái đơn hàng
          </h1>
          <p className="text-xs sm:text-sm text-[#5C3B31] max-w-2xl leading-relaxed">
            Nhập tên hoặc số điện thoại để tra đơn
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isStoreClosed && (
            <button
              type="button"
              onClick={onBackToOrder}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold text-[#5C3B31] bg-white hover:bg-[#FFEFF4] border border-[#F5C5D4] rounded-2xl transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#D43F6B]" aria-hidden="true" />
              <span>Quay lại đặt đơn</span>
            </button>
          )}
          <button
            type="button"
            data-testid="tracker-refresh-btn"
            disabled={loading || refreshing}
            onClick={() => void loadTrackedOrders(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] disabled:opacity-60 rounded-2xl transition-all cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 shrink-0 ${loading || refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Đang cập nhật...' : 'Cập nhật từ Sheet'}</span>
          </button>
        </div>
      </section>

      {/* Search & Filter Controls */}
      <section
        aria-label="Tìm kiếm và lọc đơn hàng"
        className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-4 sm:p-5 space-y-4"
      >
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#A4796E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="tracker-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tên, 3 số cuối SĐT, hãng, món..."
            aria-label="Tìm đơn hàng theo tên, 3 số cuối số điện thoại, hãng, sản phẩm hoặc ghi chú chất"
            className="w-full min-h-[48px] pl-10 pr-11 py-2.5 text-sm text-[#3B2118] placeholder:text-[#A4837A] bg-[#FFF8FA] border-2 border-[#F5CBD8] focus:border-[#D43F6B] focus:bg-white focus:outline-none rounded-2xl transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="w-10 h-10 inline-flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-[#8A635A] hover:text-[#D43F6B] rounded-xl cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Stage Filter Tabs */}
        <div
          role="tablist"
          aria-label="Lọc theo trạng thái đơn hàng"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        >
          {STAGE_FILTER_OPTIONS.map((opt) => {
            const active = stageFilter === opt.key;
            const count = stageCounts[opt.key];
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStageFilter(opt.key)}
                className={`min-h-[40px] px-3 sm:px-3.5 py-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#D43F6B] text-white border-[#D43F6B]'
                    : 'bg-[#FFF8FA] text-[#5C3B31] border-[#F5CBD8] hover:bg-[#FFEFF4]'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-md ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-[#825B50]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Brand Filter Buttons */}
        <div className="pt-3 border-t border-dashed border-[#F5CBD8] flex flex-col sm:flex-row sm:items-start gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#825B50] shrink-0 sm:min-h-[40px]">
            <Tag className="w-3.5 h-3.5 text-[#9E1F4E] shrink-0" aria-hidden="true" />
            <span>Hãng</span>
          </span>
          <div
            role="group"
            aria-label="Lọc theo hãng sản phẩm"
            data-testid="tracker-brand-filter"
            className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap no-scrollbar pb-0.5 flex-1 min-w-0"
          >
            <button
              type="button"
              data-testid="tracker-brand-pill-all"
              aria-pressed={brandFilter === 'all'}
              onClick={() => setBrandFilter('all')}
              className={`min-h-[40px] px-3 sm:px-3.5 py-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                brandFilter === 'all'
                  ? 'bg-[#3B2118] text-white border-[#3B2118]'
                  : 'bg-[#FAF5F0] text-[#5C3B31] border-[#E7D6CE] hover:bg-[#F3E8DF]'
              }`}
            >
              <span>Tất cả hãng</span>
              <span
                className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-md ${
                  brandFilter === 'all' ? 'bg-white/20 text-white' : 'bg-white text-[#825B50]'
                }`}
              >
                {stageFilteredOrders.length}
              </span>
            </button>
            {brandFilterOptions.map((opt) => {
              const active = brandFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  data-testid="tracker-brand-pill"
                  data-brand={opt.key}
                  aria-pressed={active}
                  onClick={() => setBrandFilter((prev) => (prev === opt.key ? 'all' : opt.key))}
                  className={`min-h-[40px] px-3 sm:px-3.5 py-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#3B2118] text-white border-[#3B2118]'
                      : opt.count === 0
                        ? 'bg-[#FCF9F6] text-[#9E7F74] border-[#ECE0DA] hover:bg-[#F5ECE6]'
                        : 'bg-[#FAF5F0] text-[#5C3B31] border-[#E7D6CE] hover:bg-[#F3E8DF]'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-[#825B50]'
                    }`}
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quiet Metadata + Privacy Notice Row */}
        <div className="pt-2 border-t border-dashed border-[#F5CBD8] flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A554A]">
          <p className="inline-flex items-center gap-1.5 font-semibold text-[#5C3B31]">
            <ShieldCheck className="w-4 h-4 text-[#18804E] shrink-0" aria-hidden="true" />
            <span>Bảo mật: chỉ hiển thị tên &amp; 3 số cuối SĐT (không lộ SĐT đầy đủ hay ảnh bill).</span>
          </p>
          <p className="font-mono tabular-nums text-[11px] sm:text-xs text-[#825B50]">
            {isLiveFromSheet
              ? `Đồng bộ Google Sheet${syncTimeLabel ? ` · ${syncTimeLabel}` : ''} · ${filteredOrders.length}/${displayOrders.length} đơn`
              : localOrderHistory.length > 0
                ? hasActiveFilter
                  ? `Hiển thị ${filteredOrders.length}/${displayOrders.length} đơn gửi từ máy này`
                  : `Hiển thị ${filteredOrders.length} đơn gửi từ máy này`
                : 'Chưa có dữ liệu từ Sheet'}
          </p>
        </div>
      </section>

      {/* Connection / Setup Notice when Live Sheet Sync Unavailable */}
      {(fetchError || (trackingState && !isLiveFromSheet)) && (
        <section
          role="status"
          data-testid="tracker-sync-notice"
          className="rounded-3xl bg-[#FFF9E8] border-2 border-[#F2DC9B] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertCircle className="w-5 h-5 text-[#B57B22] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-xs sm:text-sm text-[#6B4A1E] min-w-0">
              <p className="font-bold text-[#4A2E14]">
                {fetchError
                  ? 'Tạm chưa tải được dữ liệu từ Google Sheet'
                  : 'Đang chờ chủ shop cập nhật kết nối Google Sheet (bản v4)'}
              </p>
              <p className="leading-relaxed">
                {fetchError ||
                  trackingState?.message ||
                  'Chủ shop vui lòng dán Mã Apps Script v4 mới nhất và bấm Deploy → New version để khách tra cứu đơn trực tiếp từ Google Sheet.'}
              </p>
              {localOrderHistory.length > 0 && (
                <p className="text-xs font-semibold text-[#8A5A12]">
                  Bên dưới đang hiển thị tạm {localOrderHistory.length} đơn bạn đã đặt trên thiết bị này.
                </p>
              )}
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-[#3B2118] bg-white hover:bg-[#FFF3CC] border border-[#E6C775] rounded-2xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#B57B22]" aria-hidden="true" />
              <span>Mở Cài đặt Admin</span>
            </button>
          )}
        </section>
      )}

      {/* Main Orders List */}
      {loading ? (
        <section aria-label="Đang tải danh sách đơn hàng" className="space-y-4">
          {[0, 1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="bg-white border-2 border-[#F5CBD8] rounded-3xl p-5 space-y-4 animate-pulse"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="h-6 w-48 bg-[#FCE8EF] rounded-xl" />
                <div className="h-7 w-28 bg-[#FCE8EF] rounded-xl" />
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div className="h-8 bg-[#FFF3F7] rounded-xl" />
                <div className="h-8 bg-[#FFF3F7] rounded-xl" />
                <div className="h-8 bg-[#FFF3F7] rounded-xl" />
                <div className="h-8 bg-[#FFF3F7] rounded-xl" />
              </div>
              <div className="h-14 bg-[#FFF8FA] rounded-2xl" />
            </div>
          ))}
        </section>
      ) : filteredOrders.length === 0 ? (
        <section
          data-testid="tracker-empty-state"
          className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-8 sm:p-10 text-center space-y-3"
        >
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFEFF4] border border-[#F5C5D4] flex items-center justify-center text-[#D43F6B]">
            <Package className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#3B2118]">
            {hasActiveFilter
              ? 'Không tìm thấy đơn phù hợp'
              : 'Chưa có đơn hàng nào trong tab này'}
          </h2>
          <p className="text-xs sm:text-sm text-[#7A554A] max-w-md mx-auto leading-relaxed">
            {hasActiveFilter
              ? 'Thử nhập lại tên không dấu, 3 số cuối số điện thoại hoặc chọn "Tất cả" / "Tất cả hãng" để xem toàn bộ danh sách.'
              : `Tab "${resolvedTabLabel}" trên Google Sheet hiện chưa có đơn nào được ghi nhận hoặc đang chờ cập nhật kết nối.`}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStageFilter('all');
                setBrandFilter('all');
              }}
              className="mt-2 min-h-[44px] inline-flex items-center justify-center px-4 py-2 text-xs sm:text-sm font-bold text-[#D43F6B] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] rounded-2xl transition-colors cursor-pointer"
            >
              Xem tất cả đơn hàng
            </button>
          )}
        </section>
      ) : (
        <section aria-label="Danh sách đơn hàng theo dõi" className="space-y-4">
          {filteredOrders.map((order) => {
            const stageMeta = getStageDisplay(order.stage);
            const StageIcon = stageMeta.Icon;
            const isTerminated = order.cancelled || order.refunded || (order.totalQty === 0 && (order.excludedQty || 0) > 0);
            const excludedQty = order.excludedQty || 0;
            const hasExcluded = excludedQty > 0;
            const paidTotalVnd = resolveTrackedOrderTotalAmount(order, products, brandLibrary);
            const orderBrands = orderBrandsMap.get(order.id) || [];

            return (
              <article
                key={order.id}
                data-testid="tracked-order-card"
                className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl overflow-hidden"
              >
                {/* Card Header: Masked Name + Last 3 Phone Digits + Overall Status */}
                <div className="px-4 sm:px-6 py-4 bg-[#FFF8FA] border-b border-dashed border-[#F5CBD8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#3B2118] break-words">
                        {order.customerName}
                      </h2>
                      {order.phoneLast3 && (
                        <span
                          data-testid="tracked-phone-last3"
                          className="font-mono tabular-nums text-xs sm:text-sm font-bold text-[#D43F6B] bg-white border border-[#F5C5D4] px-2 py-0.5 rounded-lg"
                        >
                          ***{order.phoneLast3}
                        </span>
                      )}
                      {!isLiveFromSheet && (
                        <span className="text-[11px] font-bold text-[#8A5A12] bg-[#FFF4D6] border border-[#F2DC9B] px-2 py-0.5 rounded-lg">
                          Đơn từ thiết bị này
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#7A554A] tabular-nums">
                      <p>
                        Tổng <strong className="text-[#3B2118]">{order.totalQty}</strong> sản phẩm
                        {hasExcluded ? (
                          <span
                            data-testid="tracked-order-excluded-qty"
                            className="ml-1.5 font-semibold text-[#B91C1C]"
                          >
                            (đã trừ {excludedQty} món huỷ/hoàn)
                          </span>
                        ) : null}{' '}
                        · Tab <strong className="text-[#3B2118]">{order.sheetTab}</strong>
                      </p>
                      {orderBrands.map((brand) => {
                        const isHighlighted = brandFilter === brand;
                        return (
                          <span
                            key={brand}
                            data-testid="tracked-order-brand-tag"
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-lg border ${
                              isHighlighted
                                ? 'bg-[#3B2118] text-white border-[#3B2118]'
                                : 'bg-[#FAF5F0] text-[#5C3B31] border-[#E7D6CE]'
                            }`}
                          >
                            <Tag className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{brand}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="self-start sm:self-center flex flex-wrap items-center gap-2 shrink-0">
                    {isAdmin && isLiveFromSheet && onEditOrderAsAdmin && (
                      <button
                        type="button"
                        data-testid="tracker-admin-edit-btn"
                        onClick={() => onEditOrderAsAdmin(order)}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#3B2118] bg-white hover:bg-[#FFEFF4] border border-[#F5C5D4] rounded-xl transition-colors cursor-pointer"
                      >
                        <SquarePen className="w-3.5 h-3.5 text-[#D43F6B]" aria-hidden="true" />
                        <span>Sửa / Note đơn</span>
                      </button>
                    )}
                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-bold border rounded-xl shrink-0 ${stageMeta.badgeClass}`}
                    >
                      <StageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{stageMeta.label}</span>
                    </div>
                  </div>
                </div>

                {/* Prominent Shop Note Callout (Col P "Ghi chú shop") */}
                {order.shopNote && (
                  <div
                    data-testid="tracked-order-shop-note"
                    className="px-4 sm:px-6 py-3 bg-[#FFF9E8] border-b border-[#F2DC9B] flex items-start gap-2.5"
                  >
                    <div className="w-7 h-7 rounded-xl bg-[#FDE8B1] text-[#8A5A12] inline-flex items-center justify-center shrink-0 mt-0.5">
                      <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#8A5A12]">
                        Ghi chú từ shop
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-[#4A2E14] whitespace-pre-line break-words leading-relaxed">
                        {order.shopNote}
                      </p>
                    </div>
                  </div>
                )}

                {/* Progress Milestones (for active non-cancelled orders) */}
                {!isTerminated && (
                  <div className="px-4 sm:px-6 py-3.5 border-b border-[#FCE8EF] bg-white">
                    <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PROGRESS_STEPS.map((stepMeta, idx) => {
                        const done = Boolean(order[stepMeta.key]);
                        return (
                          <li
                            key={stepMeta.key}
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-bold ${
                              done
                                ? 'bg-[#EEF9F3] border-[#BFE6D0] text-[#14653E]'
                                : 'bg-[#FFFBFD] border-[#F5E2E8] text-[#A2857E]'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] shrink-0 ${
                                done ? 'bg-[#18804E] text-white' : 'bg-[#F5E2E8] text-[#8A6B63]'
                              }`}
                            >
                              {done ? <Check className="w-3 h-3" aria-hidden="true" /> : idx + 1}
                            </span>
                            <span className="hidden sm:inline truncate">{stepMeta.label}</span>
                            <span className="sm:hidden truncate">{stepMeta.shortLabel}</span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}

                {/* Itemized Products: Photo + Product Name + Texture Note + Qty */}
                <div className="px-4 sm:px-6 py-3.5">
                  <div className="hidden sm:grid sm:grid-cols-12 gap-3 pb-2 border-b border-[#FCE8EF] text-[11px] font-bold uppercase tracking-wider text-[#8A635A]">
                    <span className="col-span-6">Sản phẩm đã mua</span>
                    <span className="col-span-4">Ghi chú chất</span>
                    <span className="col-span-2 text-right">Số lượng</span>
                  </div>

                  <ul className="divide-y divide-[#FCE8EF]">
                    {order.items.map((item, idx) => {
                      const itemKey = `${order.id}_${idx}`;
                      const isItemExcluded = Boolean(item.cancelled || item.refunded);
                      const itemDifferentStage = isItemExcluded || item.stage !== order.stage;
                      const itemStageMeta = itemDifferentStage ? getStageDisplay(item.stage) : null;
                      const resolvedImage = resolveTrackedProductImage(
                        item.productName,
                        item.textureNote,
                        products,
                        brandLibrary
                      );
                      const hasValidImage = Boolean(resolvedImage && !failedImages[itemKey]);
                      const itemBrand =
                        orderBrands.length > 1
                          ? resolveTrackedItemBrand(item.productName, item.textureNote, products, brandLibrary)
                          : '';

                      return (
                        <li
                          key={itemKey}
                          data-testid={isItemExcluded ? 'tracked-item-excluded' : 'tracked-item-active'}
                          className={`py-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-3 items-start sm:items-center ${
                            isItemExcluded ? 'opacity-65' : ''
                          }`}
                        >
                          <div className="sm:col-span-6 flex items-center gap-3 min-w-0">
                            {hasValidImage ? (
                              <button
                                type="button"
                                data-testid="tracked-product-thumb"
                                onClick={() =>
                                  setPreviewItem({
                                    imageUrl: resolvedImage,
                                    productName: item.productName,
                                    textureNote: item.textureNote || 'Theo mẫu gốc',
                                    qty: item.qty,
                                  })
                                }
                                aria-label={`Xem phóng to ảnh ${item.productName}`}
                                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-[#F5CBD8] bg-[#FFF8FA] shrink-0 group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
                              >
                                <img
                                  src={resolvedImage}
                                  alt={item.productName}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImages((prev) => (prev[itemKey] ? prev : { ...prev, [itemKey]: true }))
                                  }
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                />
                              </button>
                            ) : (
                              <div
                                aria-hidden="true"
                                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 border-dashed border-[#F5CBD8] bg-[#FFF8FA] text-[#D89AB0] flex items-center justify-center shrink-0"
                              >
                                <Package className="w-5 h-5" />
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p
                                  className={`text-sm font-bold text-[#3B2118] break-words leading-snug ${
                                    isItemExcluded ? 'line-through decoration-[#B91C1C]/70' : ''
                                  }`}
                                >
                                  {item.productName}
                                </p>
                                {itemBrand && (
                                  <span
                                    className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold rounded-md border whitespace-nowrap ${
                                      brandFilter === itemBrand
                                        ? 'bg-[#3B2118] text-white border-[#3B2118]'
                                        : 'bg-[#FAF5F0] text-[#6A483E] border-[#E7D6CE]'
                                    }`}
                                  >
                                    {itemBrand}
                                  </span>
                                )}
                              </div>
                              <div className="sm:hidden mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                <span className="font-semibold text-[#6A483E]">
                                  {item.textureNote || 'Theo mẫu gốc'}
                                </span>
                                <span aria-hidden="true" className="text-[#E2B5C3]">·</span>
                                <span
                                  className={`font-mono tabular-nums font-bold ${
                                    isItemExcluded ? 'text-[#8A635A] line-through' : 'text-[#D43F6B]'
                                  }`}
                                >
                                  SL: ×{item.qty}
                                </span>
                              </div>
                              {itemStageMeta && (
                                <span
                                  className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold border rounded-lg ${itemStageMeta.badgeClass}`}
                                >
                                  {itemStageMeta.label}
                                  {isItemExcluded ? ' (không cộng tổng)' : ''}
                                </span>
                              )}
                              {item.shopNote && (
                                <p
                                  data-testid="tracked-item-shop-note"
                                  className="mt-1.5 inline-flex items-start gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-[#6B4A1E] bg-[#FFF9E8] border border-[#F2DC9B] rounded-lg whitespace-pre-line break-words"
                                >
                                  <MessageSquareText className="w-3.5 h-3.5 text-[#B57B22] shrink-0 mt-0.5" aria-hidden="true" />
                                  <span>{item.shopNote}</span>
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="hidden sm:block sm:col-span-4 min-w-0">
                            <p className="text-sm font-semibold text-[#6A483E] break-words">
                              {item.textureNote || 'Theo mẫu gốc'}
                            </p>
                          </div>

                          <div className="hidden sm:flex sm:col-span-2 sm:justify-end">
                            <span
                              className={`font-mono tabular-nums text-sm font-bold ${
                                isItemExcluded ? 'text-[#8A635A] line-through' : 'text-[#D43F6B]'
                              }`}
                            >
                              × {item.qty}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Total Amount Row (active items only) */}
                {(paidTotalVnd > 0 || (hasExcluded && order.totalQty === 0)) && (
                  <div
                    data-testid="tracked-order-paid-total"
                    className="px-4 sm:px-6 py-3 bg-[#FFF8FA] border-t border-dashed border-[#F5CBD8] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <span className="text-xs sm:text-sm font-bold text-[#6A483E]">
                        {hasExcluded && order.totalQty === 0
                          ? 'Tổng tiền hiệu lực (đã huỷ / hoàn toàn bộ)'
                          : hasExcluded
                            ? 'Tổng tiền hiệu lực'
                            : 'Tổng tiền đã chuyển'}
                      </span>
                      {hasExcluded && order.originalTotalAmount && order.originalTotalAmount !== paidTotalVnd ? (
                        <p className="text-[11px] text-[#8A635A] font-mono tabular-nums">
                          Ban đầu: {formatVnd(order.originalTotalAmount)}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={`font-mono tabular-nums text-sm sm:text-base font-bold ${
                        hasExcluded && order.totalQty === 0
                          ? 'text-[#6B7280]'
                          : order.paid
                            ? 'text-[#18804E]'
                            : 'text-[#D43F6B]'
                      }`}
                    >
                      {formatVnd(paidTotalVnd)}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* Lightbox Photo Preview Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Ảnh phóng to ${previewItem.productName}`}
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-50 bg-[#2A1510]/75 backdrop-blur-xs p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border-2 border-[#F5CBD8] rounded-3xl overflow-hidden shadow-2xl"
          >
            <div className="relative bg-[#FFF8FA]">
              <img
                src={previewItem.imageUrl}
                alt={previewItem.productName}
                referrerPolicy="no-referrer"
                className="w-full max-h-[65vh] object-contain bg-[#FFF8FA]"
              />
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Đóng xem ảnh phóng to"
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/95 hover:bg-[#FFEFF4] text-[#3B2118] border border-[#F5CBD8] shadow-sm inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-1 border-t border-dashed border-[#F5CBD8]">
              <p className="font-display text-base sm:text-lg font-bold text-[#3B2118]">
                {previewItem.productName}
              </p>
              <p className="text-xs sm:text-sm text-[#6A483E] font-semibold">
                Ghi chú chất: <span className="text-[#3B2118]">{previewItem.textureNote}</span> · Số lượng:{' '}
                <span className="font-mono font-bold text-[#D43F6B]">× {previewItem.qty}</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
