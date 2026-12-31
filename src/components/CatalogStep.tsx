import { useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  Info,
  Lock,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { GROUP_META_MAP } from '../data/catalog';
import type {
  BrandAvailabilityConfig,
  CartSummary,
  ProductItem,
  SortOption,
  StorefrontBrandPage,
} from '../types/order';
import {
  evaluateBrandAvailability,
  filterAndSortProducts,
  formatCloseTimeVi,
  formatCountdownVi,
  formatProductWeightLabel,
  formatVnd,
  getBrandTextureFilters,
  getProductTexture,
  getProductTotalQtyInCart,
  makeCartKey,
  paginateItems,
} from '../utils/orderLogic';

interface CatalogStepProps {
  batchLabel: string;
  weightFeePerKg: number;
  pageSize: number;
  products: ProductItem[];
  brandPages?: StorefrontBrandPage[];
  brandControls?: Record<string, BrandAvailabilityConfig>;
  nowMs?: number;
  activeBrandPageId?: string;
  allProducts?: ProductItem[];
  onSelectBrandPage?: (brandId: string) => void;
  cart: Record<string, number>;
  cartSummary: CartSummary;
  onUpdateQty: (productId: string, nextQty: number) => void;
  onClearCart: () => void;
  onProceedToPayment: () => void;
  onBackToRules: () => void;
}

export function CatalogStep({
  batchLabel,
  weightFeePerKg: _weightFeePerKg,
  pageSize,
  products,
  brandPages,
  brandControls,
  nowMs = Date.now(),
  activeBrandPageId,
  allProducts,
  onSelectBrandPage,
  cart,
  cartSummary,
  onUpdateQty,
  onClearCart,
  onProceedToPayment,
  onBackToRules,
}: CatalogStepProps) {
  const [selectedGroup, setSelectedGroup] = useState<string>('Tất cả');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [onlySelected, setOnlySelected] = useState(false);
  const [page, setPage] = useState(1);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<ProductItem | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [selectedTextures, setSelectedTextures] = useState<Record<string, string>>({});

  const hasExplicitBrandPages = Array.isArray(brandPages);
  const resolvedBrandPages: StorefrontBrandPage[] = hasExplicitBrandPages
    ? brandPages
    : [
        {
          brandId: 'default',
          brandName: batchLabel,
          sheetTab: batchLabel,
          subtitle: '',
          products,
        },
      ];

  if (resolvedBrandPages.length === 0) {
    return (
      <main className="w-full max-w-3xl mx-auto px-3 sm:px-6 py-12 text-center">
        <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-8 sm:p-10 space-y-3">
          <p className="font-display text-2xl font-bold text-[#9E1F4E]">
            Hiện chưa có hãng nào đang mở bán
          </p>
          <p className="text-sm text-[#7A554A] leading-relaxed">
            Buri Tabadi đang cập nhật danh mục các hãng mở đợt mới. Các cục dàng quay lại sau ít phút nha!
          </p>
          <button
            type="button"
            onClick={onBackToRules}
            className="mt-2 inline-flex items-center justify-center px-5 py-2.5 text-sm font-bold text-[#D43F6B] bg-[#FFEFF4] border border-[#F5C5D4] hover:bg-[#FFE0EA] rounded-2xl transition-colors cursor-pointer"
          >
            Xem lại lưu ý đặt mua
          </button>
        </div>
      </main>
    );
  }

  const activeBrandIndex = Math.max(
    0,
    resolvedBrandPages.findIndex((bp) => bp.brandId === activeBrandPageId)
  );
  const activeBrandPage = resolvedBrandPages[activeBrandIndex] || resolvedBrandPages[0];
  const activeBrandStatus = evaluateBrandAvailability(
    brandControls?.[activeBrandPage.brandId],
    nowMs
  );
  const currentProducts = activeBrandPage.products;
  const combinedProducts = allProducts && allProducts.length > 0 ? allProducts : currentProducts;

  const productBrandIdMap = new Map<string, string>();
  for (const bp of resolvedBrandPages) {
    for (const p of bp.products) {
      productBrandIdMap.set(p.id, bp.brandId);
    }
  }
  const getProductBrandStatus = (productId: string) => {
    const bid = productBrandIdMap.get(productId) || activeBrandPage.brandId;
    return evaluateBrandAvailability(brandControls?.[bid], nowMs);
  };

  const brandFilters = getBrandTextureFilters(currentProducts);
  const hasMultipleGroups = brandFilters.length > 1;
  const hasMultipleBrands = resolvedBrandPages.length > 1;
  const brandUsesPerItemTextureOptions = currentProducts.some(
    (p) => Array.isArray(p.textureOptions) && p.textureOptions.length > 0
  );

  // Count how many units in cart belong to each brand page (supporting composite productId::texture keys)
  const brandCartCounts = resolvedBrandPages.reduce<Record<string, number>>((acc, bp) => {
    acc[bp.brandId] = bp.products.reduce(
      (sum, p) => sum + getProductTotalQtyInCart(p.id, cart),
      0
    );
    return acc;
  }, {});

  // Resolve the active texture choice for a product (defaults to active texture filter if valid, or first option)
  const resolveActiveTexture = (item: ProductItem): string | undefined => {
    const opts = item.textureOptions;
    if (!opts || opts.length === 0) return undefined;
    if (opts.length === 1) return opts[0].name;
    const explicit = selectedTextures[item.id];
    if (explicit && opts.some((o) => o.name === explicit)) {
      return explicit;
    }
    if (selectedGroup !== 'Tất cả' && opts.some((o) => o.name === selectedGroup)) {
      return selectedGroup;
    }
    return opts[0].name;
  };

  // When "Đã chọn" filter is active, show all selected products across every brand page so customers can review seamlessly
  const filterSource = onlySelected ? combinedProducts : currentProducts;
  const effectiveGroup = onlySelected || !hasMultipleGroups ? 'Tất cả' : selectedGroup;

  const filteredProducts = filterAndSortProducts(filterSource, {
    group: effectiveGroup,
    search: searchQuery,
    sortBy,
    onlySelected,
    cart,
  });

  const activeProductCount = currentProducts.filter((p) => p.inStock !== false).length;

  // For small-to-medium brands (like Đồ bóp của bạn Q with 14 items), avoid splitting just 2 leftover items onto a second sub-page
  const effectivePageSize =
    activeProductCount <= 16 && !onlySelected && !searchQuery.trim()
      ? Math.max(pageSize, activeProductCount)
      : pageSize;

  const pagination = paginateItems(filteredProducts, page, effectivePageSize);
  const activeGroupMeta =
    !onlySelected && effectiveGroup !== 'Tất cả' ? GROUP_META_MAP[effectiveGroup] : undefined;

  const scrollToPageTop = () => {
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollLeft = 0;
    });
  };

  const handleSwitchBrandPage = (brandId: string) => {
    onSelectBrandPage?.(brandId);
    setSelectedGroup('Tất cả');
    setSearchQuery('');
    setOnlySelected(false);
    setPage(1);
    scrollToPageTop();
  };

  const handleGroupChange = (group: string) => {
    setSelectedGroup(group);
    setOnlySelected(false);
    setPage(1);
    scrollToPageTop();
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    scrollToPageTop();
  };

  const handleMarkImageFailed = (key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const hasAnyWeightInCurrentBrand = currentProducts.some((p) => p.weight > 0);

  return (
    <main className="w-full max-w-7xl mx-auto px-3 sm:px-6 pt-5 sm:pt-7 pb-24">
      {/* Clean Underlined Brand Tab Bar — Click Any Brand Tab to View Its Catalog Independently */}
      {hasMultipleBrands && (
        <nav
          aria-label="Chọn hãng sản phẩm"
          data-testid="brand-page-switcher"
          className="mb-5 border-b-2 border-[#F8CFD9]"
        >
          <div
            role="tablist"
            aria-label="Danh sách hãng sản phẩm"
            className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar snap-x -mb-[2px]"
          >
            {resolvedBrandPages.map((bp) => {
              const isActive = bp.brandId === activeBrandPage.brandId;
              const selectedCount = brandCartCounts[bp.brandId] || 0;
              const bpStatus = evaluateBrandAvailability(brandControls?.[bp.brandId], nowMs);
              return (
                <button
                  key={bp.brandId}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`brand-tab-${bp.brandId}`}
                  onClick={() => handleSwitchBrandPage(bp.brandId)}
                  className={`relative min-h-[46px] py-2.5 px-1 inline-flex items-center gap-1.5 text-[13px] sm:text-[15px] font-bold transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#D43F6B] ${
                    isActive
                      ? 'text-[#D43F6B]'
                      : 'text-[#6A483E] hover:text-[#3B2118]'
                  }`}
                >
                  <span>{bp.brandName}</span>
                  {selectedCount > 0 && (
                    <span className="font-mono tabular-nums text-xs sm:text-[13px] text-[#D43F6B]">
                      ({selectedCount})
                    </span>
                  )}
                  {bpStatus.reason === 'hidden' && (
                    <span
                      data-testid={`brand-tab-hidden-${bp.brandId}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F3EBEE] text-[11px] font-semibold text-[#7A554A]"
                    >
                      <EyeOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Đang ẩn</span>
                    </span>
                  )}
                  {bpStatus.reason === 'scheduled_upcoming' && (
                    <span className="text-[11px] font-semibold text-[#9A5B13]">· Sắp mở</span>
                  )}
                  {bpStatus.reason === 'expired' && (
                    <span className="text-[11px] font-semibold text-[#B42318]">· Đã đóng</span>
                  )}
                  {bpStatus.reason === 'timed_open' && (
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-[#D43F6B]">
                      · {formatCountdownVi(bpStatus.remainingMs)}
                    </span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full bg-[#F47A9A]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Per-Brand Schedule Callout (Hidden Admin View / Upcoming / Timed Countdown / Expired) */}
      {!onlySelected && activeBrandStatus.reason === 'hidden' && (
        <div
          data-testid="brand-hidden-admin-banner"
          className="mb-5 flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[#F7F1F3] border border-[#E5D3D9] text-xs sm:text-sm font-bold text-[#5C3B31]"
        >
          <span className="inline-flex items-center gap-1.5">
            <EyeOff className="w-4 h-4 shrink-0 text-[#7A554A]" aria-hidden="true" />
            <span>
              Hãng {activeBrandPage.brandName} đang tắt với khách — chỉ Admin mới thấy để dò mẫu &amp; giá.
            </span>
          </span>
          <span className="text-xs font-semibold text-[#7A554A]">
            Đang khóa thêm vào giỏ · Khách không thấy tab này
          </span>
        </div>
      )}

      {!onlySelected && activeBrandStatus.reason === 'timed_open' && (
        <div
          data-testid="brand-countdown-banner"
          className="mb-5 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[#FFEFF4] border border-[#F5CBD8] text-xs sm:text-sm font-bold text-[#3B2118] tabular-nums"
        >
          <span className="inline-flex items-center gap-1.5 text-[#D43F6B]">
            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {activeBrandPage.brandName} tự đóng sau:{' '}
              <strong className="font-mono">{formatCountdownVi(activeBrandStatus.remainingMs)}</strong>
            </span>
          </span>
          <span className="text-xs font-semibold text-[#7A554A]">
            Đóng lúc {formatCloseTimeVi(activeBrandStatus.closeAtMs)}
          </span>
        </div>
      )}

      {!onlySelected && activeBrandStatus.reason === 'scheduled_upcoming' && (
        <div
          data-testid="brand-upcoming-banner"
          className="mb-5 flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[#FFF9E6] border border-[#F2DC9B] text-xs sm:text-sm font-bold text-[#7A4B11] tabular-nums"
        >
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 shrink-0 text-[#B57B22]" aria-hidden="true" />
            <span>
              Hãng {activeBrandPage.brandName} sẽ mở nhận order sau{' '}
              <strong className="font-mono">{formatCountdownVi(activeBrandStatus.remainingMs)}</strong> (lúc{' '}
              {formatCloseTimeVi(activeBrandStatus.openAtMs)})
            </span>
          </span>
          <span className="text-xs font-semibold opacity-90">Bạn có thể xem trước các mẫu bên dưới</span>
        </div>
      )}

      {!onlySelected && activeBrandStatus.reason === 'expired' && (
        <div
          data-testid="brand-expired-banner"
          className="mb-5 flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[#FEF2F2] border border-[#F5C6C6] text-xs sm:text-sm font-bold text-[#991B1B]"
        >
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Hãng {activeBrandPage.brandName} đã đóng nhận order lúc{' '}
              {formatCloseTimeVi(activeBrandStatus.closeAtMs)}.
            </span>
          </span>
          <span className="text-xs font-semibold opacity-90">Chọn hãng khác đang mở để đặt hàng nha</span>
        </div>
      )}

      {/* Compact Brand Header & Policy Reminder */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-dashed border-[#F5CBD8]">
        <div>
          <p className="text-xs sm:text-sm font-semibold text-[#825B50] flex items-center flex-wrap gap-2">
            <span className="tabular-nums text-[#D43F6B] font-bold">{activeProductCount} mẫu</span>
            {hasMultipleGroups && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {brandUsesPerItemTextureOptions
                    ? `${brandFilters.filter((f) => f.label !== 'Chưa nêu chất').length} phân loại chất`
                    : `${brandFilters.length} nhóm chất`}
                </span>
              </>
            )}
          </p>
          <h1
            data-testid="active-brand-heading"
            className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#9E1F4E]"
          >
            {onlySelected ? 'Các mẫu bạn đã chọn' : activeBrandPage.brandName}
          </h1>
          {onlySelected ? (
            <p className="mt-1.5 text-xs sm:text-sm text-[#7A554A] leading-relaxed">
              Đang hiển thị tất cả mẫu bạn đã chọn ({cartSummary.totalQty} món).
            </p>
          ) : (
            <div
              data-testid="brand-price-notice"
              className="mt-2.5 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFF3F7] border border-[#F5CBD8] text-xs sm:text-[13px] font-semibold text-[#8C2B4B]"
            >
              <Info className="w-3.5 h-3.5 text-[#D43F6B] shrink-0" aria-hidden="true" />
              <span>Giá order chưa gồm phí cân và phí ship.</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onBackToRules}
          className="self-start md:self-auto text-xs sm:text-sm font-bold text-[#7A554A] hover:text-[#D43F6B] underline underline-offset-4 whitespace-nowrap cursor-pointer"
        >
          Xem lại lưu ý đặt mua
        </button>
      </div>

      {/* Group Filter Bar + Search & Sort Toolbar */}
      <div className="mt-5 space-y-4">
        {hasMultipleGroups && !onlySelected && (
          <div
            role="tablist"
            aria-label="Lọc theo phân loại chất"
            data-testid="texture-filter-bar"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x scroll-px-3 pb-1 -mx-3 px-3 sm:mx-0 sm:px-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedGroup === 'Tất cả'}
              onClick={() => handleGroupChange('Tất cả')}
              className={`min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer ${
                selectedGroup === 'Tất cả'
                  ? 'bg-[#3B2118] text-white border-[#3B2118]'
                  : 'bg-[#FFEFF4] text-[#5C3B31] border-[#F5C5D4] hover:bg-[#FFE0EA] hover:text-[#3B2118]'
              }`}
            >
              Tất cả ({activeProductCount})
            </button>

            {brandFilters.map((filterOpt) => {
              const active = selectedGroup === filterOpt.label;
              return (
                <button
                  key={filterOpt.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleGroupChange(filterOpt.label)}
                  className={`min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer ${
                    active
                      ? 'bg-[#3B2118] text-white border-[#3B2118]'
                      : 'bg-[#FFEFF4] text-[#5C3B31] border-[#F5C5D4] hover:bg-[#FFE0EA] hover:text-[#3B2118]'
                  }`}
                >
                  {filterOpt.label} ({filterOpt.count})
                </button>
              );
            })}
          </div>
        )}

        {/* Active Group Texture Description */}
        {activeGroupMeta && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[#FFEFF4] border border-dashed border-[#F79AB3] text-xs sm:text-sm">
            <div className="text-[#3B2118]">
              <strong className="font-bold text-[#D43F6B]">Chất dòng {activeGroupMeta.name}:</strong>{' '}
              <span className="text-[#5C3B31]">{activeGroupMeta.textureDescription}</span>
            </div>
            <span className="text-xs font-semibold text-[#7A554A] tabular-nums">
              {pagination.needsPagination
                ? `${filteredProducts.length} mẫu · Chia ${pagination.totalPages} trang`
                : `${filteredProducts.length} mẫu · Hiển thị gọn trong 1 trang`}
            </span>
          </div>
        )}

        {/* Search, Sort & Selected Filter */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-4 h-4 text-[#946C62] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={`Tìm mã hoặc tên mẫu trong ${activeBrandPage.brandName}...`}
                aria-label="Tìm kiếm mẫu sản phẩm"
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-base sm:text-sm bg-white border-2 border-[#F5CBD8] rounded-2xl text-[#3B2118] placeholder:text-[#A37B70] focus:outline-none focus:border-[#F47A9A]"
              />
            </div>

            <p className="hidden lg:block text-xs sm:text-sm font-semibold text-[#7A554A] tabular-nums shrink-0">
              Hiển thị <strong className="text-[#3B2118]">{filteredProducts.length}</strong> mẫu
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 w-full md:w-auto">
            <select
              aria-label="Sắp xếp sản phẩm"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortOption);
                setPage(1);
              }}
              className="min-h-[44px] flex-1 min-w-0 sm:flex-none px-3 sm:px-3.5 py-2 text-base sm:text-sm font-semibold bg-white border-2 border-[#F5CBD8] rounded-2xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A] cursor-pointer"
            >
              <option value="default">Thứ tự hãng</option>
              <option value="price_asc">Giá: Thấp đến cao</option>
              <option value="price_desc">Giá: Cao đến thấp</option>
              {hasAnyWeightInCurrentBrand && (
                <>
                  <option value="weight_desc">Trọng lượng: Nặng nhất</option>
                  <option value="weight_asc">Trọng lượng: Nhẹ nhất</option>
                </>
              )}
            </select>

            <button
              type="button"
              onClick={() => {
                setOnlySelected((prev) => !prev);
                setPage(1);
              }}
              aria-pressed={onlySelected}
              className={`min-h-[44px] px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-bold rounded-2xl border-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlySelected
                  ? 'bg-[#FFEFF4] border-[#D43F6B] text-[#D43F6B]'
                  : 'bg-white border-[#F5CBD8] text-[#5C3B31] hover:border-[#F47A9A]'
              }`}
            >
              Đã chọn ({cartSummary.totalQty})
            </button>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {pagination.pageItems.length === 0 ? (
        <div className="mt-10 bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-10 text-center">
          <p className="font-display text-xl font-bold text-[#3B2118]">Chưa có mẫu nào khớp bộ lọc</p>
          <p className="mt-1.5 text-sm text-[#7A554A]">
            Thử xóa từ khóa tìm kiếm, tắt lọc “Đã chọn” hoặc chuyển về tab “Tất cả” để xem đủ {activeProductCount} mẫu của {activeBrandPage.brandName} nha.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedGroup('Tất cả');
              setSearchQuery('');
              setOnlySelected(false);
              setPage(1);
            }}
            className="mt-4 px-5 py-2.5 text-sm font-bold text-white bg-[#3B2118] hover:bg-[#523024] rounded-2xl transition-colors cursor-pointer"
          >
            Xem lại tất cả mẫu
          </button>
        </div>
      ) : (
        <div
          data-testid="catalog-grid"
          className="mt-5 sm:mt-6 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-5"
        >
          {pagination.pageItems.map((item) => {
            const hasTextureOptions = Array.isArray(item.textureOptions);
            const textureOpts = item.textureOptions || [];
            const hasMultipleTextureChoices = textureOpts.length > 1;
            const activeTextureName = resolveActiveTexture(item);
            const activeTextureObj = textureOpts.find((o) => o.name === activeTextureName);
            const activeCartKey = makeCartKey(
              item.id,
              textureOpts.length > 0 ? activeTextureName : undefined
            );
            const activeQty = cart[activeCartKey] || 0;
            const totalItemQty = getProductTotalQtyInCart(item.id, cart);
            const groupMeta = GROUP_META_MAP[item.group];
            const imgSrc = item.imageUrl || groupMeta?.imageSrc || '';
            const imgKey = `${item.id}:${imgSrc}`;
            const showFallback = !imgSrc || failedImages[imgKey];
            const textureText = getProductTexture(item);
            const weightDisplay = formatProductWeightLabel(item);
            const showGroupLine =
              !hasTextureOptions &&
              (onlySelected ||
                item.group !== activeBrandPage.brandName ||
                Boolean(item.packagingNote));

            const itemBrandStatus = getProductBrandStatus(item.id);
            const itemCanOrder = itemBrandStatus.isOpen;

            return (
              <article
                key={item.id}
                data-product-id={item.id}
                className={`group flex flex-col bg-white rounded-2xl sm:rounded-3xl border-2 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 ${
                  totalItemQty > 0
                    ? 'border-[#F47A9A] shadow-[0_4px_0_#F8B9CA]'
                    : 'border-[#F5D3DE] shadow-[0_3px_0_#FCE6EE] hover:border-[#F49EB6]'
                }`}
              >
                {/* Clean Square Real Product Photo Frame */}
                <button
                  type="button"
                  onClick={() => setPreviewProduct(item)}
                  aria-label={`Xem phóng to ${item.code} ${item.name}`}
                  className="relative aspect-square w-full overflow-hidden text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#D43F6B]"
                  style={{ backgroundColor: groupMeta?.surfaceTint || '#FFF0F3' }}
                >
                  {!showFallback ? (
                    <img
                      src={imgSrc}
                      alt={`${item.code} - ${item.name} (${item.brandName || item.group})`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() => handleMarkImageFailed(imgKey)}
                      className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                      <span className="font-mono text-xs font-semibold text-[#A07168]">{item.code}</span>
                      <span className="mt-1 font-display text-sm sm:text-base font-bold text-[#3B2118]">
                        {item.name}
                      </span>
                      <span className="mt-1 text-xs text-[#7A554A]">{item.brandName || item.group}</span>
                    </div>
                  )}
                </button>

                {/* Complete Synchronized Card Details */}
                <div className="flex flex-col flex-1 p-2.5 sm:p-4">
                  <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-[#825B50]">
                    <span className="font-mono font-bold text-[#D43F6B] shrink-0">{item.code}</span>
                    {weightDisplay ? (
                      <span className="font-mono tabular-nums font-semibold text-[#5C3B31] shrink-0">
                        {weightDisplay}
                      </span>
                    ) : null}
                  </div>

                  <h2 className="mt-1 text-[13px] sm:text-[15px] font-bold text-[#3B2118] leading-snug line-clamp-2">
                    {item.name}
                  </h2>

                  {showGroupLine && (
                    <p className="mt-1 text-[11px] sm:text-xs font-semibold text-[#8A5A67] leading-snug">
                      {onlySelected && item.brandName ? (
                        <>
                          <span>{item.brandName}</span>
                          {item.packagingNote ? (
                            <>
                              <span aria-hidden="true" className="mx-1 text-[#E2B5C3]">·</span>
                              <span className="text-[#C8285A] font-bold">{item.packagingNote}</span>
                            </>
                          ) : null}
                        </>
                      ) : item.group !== activeBrandPage.brandName ? (
                        <>
                          <span>{item.group}</span>
                          {item.packagingNote ? (
                            <>
                              <span aria-hidden="true" className="mx-1 text-[#E2B5C3]">·</span>
                              <span className="text-[#C8285A] font-bold">{item.packagingNote}</span>
                            </>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-[#C8285A] font-bold">{item.packagingNote}</span>
                      )}
                    </p>
                  )}

                  {/* Per-Product Brand-Specific Texture Picker (Only for catalogs with selectable textures) */}
                  {hasTextureOptions ? (
                    <div className="mt-2 space-y-1.5" data-testid={`texture-picker-${item.id}`}>
                      {hasMultipleTextureChoices ? (
                        <>
                          <span className="block text-[10px] sm:text-[11px] font-bold text-[#825B50]">
                            Chọn phân loại chất:
                          </span>
                          <div
                            role="radiogroup"
                            aria-label={`Chọn chất cho ${item.code} ${item.name}`}
                            className="flex flex-wrap gap-1"
                          >
                            {textureOpts.map((opt) => {
                              const isChosen = opt.name === activeTextureName;
                              const optQty = cart[makeCartKey(item.id, opt.name)] || 0;
                              return (
                                <button
                                  key={opt.name}
                                  type="button"
                                  role="radio"
                                  aria-checked={isChosen}
                                  data-testid={`texture-opt-${item.id}-${opt.name}`}
                                  onClick={() =>
                                    setSelectedTextures((prev) => ({ ...prev, [item.id]: opt.name }))
                                  }
                                  className={`px-2 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                                    isChosen
                                      ? 'bg-[#D43F6B] text-white border-[#D43F6B]'
                                      : optQty > 0
                                        ? 'bg-[#FFEFF4] text-[#9E1F4E] border-[#F47A9A]'
                                        : 'bg-[#FFF8FA] text-[#5C3B31] border-[#F3D2DC] hover:bg-[#FFEFF4]'
                                  }`}
                                >
                                  <span>{opt.name}</span>
                                  {optQty > 0 && (
                                    <span className="ml-1 font-mono tabular-nums opacity-95">
                                      ({optQty})
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {activeTextureObj && (
                            <p className="text-[11px] text-[#7A554A] leading-snug tabular-nums">
                              {activeTextureObj.forceRange ? (
                                <>
                                  Lực tay: <strong className="font-mono text-[#5C3B31]">{activeTextureObj.forceRange}</strong>
                                </>
                              ) : null}
                              {activeTextureObj.note ? ` · ${activeTextureObj.note}` : ''}
                            </p>
                          )}
                        </>
                      ) : textureOpts.length === 1 ? (
                        <div className="inline-flex flex-wrap items-center gap-1 px-2 py-1 rounded-lg bg-[#FFF5F8] border border-[#F3D2DC] text-[11px] text-[#5C3B31]">
                          <strong className="text-[#9E1F4E]">{textureOpts[0].name}</strong>
                          {textureOpts[0].forceRange && (
                            <span className="font-mono tabular-nums text-[#7A554A]">
                              · {textureOpts[0].forceRange}
                            </span>
                          )}
                        </div>
                      ) : null}

                      {item.extraNote &&
                        (!activeTextureObj?.note || !item.extraNote.includes(activeTextureObj.note)) && (
                          <p className="text-[11px] text-[#7A554A] leading-snug">{item.extraNote}</p>
                        )}
                    </div>
                  ) : (
                    textureText &&
                    textureText !== item.group && (
                      <p className="mt-1 text-[11px] sm:text-xs text-[#7A554A] line-clamp-3 leading-relaxed">
                        {textureText}
                      </p>
                    )
                  )}

                  {/* Price & Selection Controls */}
                  <div className="mt-auto pt-2.5 sm:pt-3 border-t border-dashed border-[#F7D7E2] flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-[10px] sm:text-[11px] font-semibold text-[#946C62] leading-none">
                        Giá order
                      </span>
                      <span className="mt-1 block font-mono tabular-nums text-[14px] sm:text-[15px] font-bold text-[#3B2118] leading-none">
                        {formatVnd(item.price)}
                      </span>
                    </div>

                    {activeQty === 0 ? (
                      <button
                        type="button"
                        disabled={!itemCanOrder}
                        onClick={() => onUpdateQty(activeCartKey, 1)}
                        aria-label={`Chọn ${item.code} ${item.name}${activeTextureName ? ` (${activeTextureName})` : ''}`}
                        className="w-full sm:w-auto min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-bold text-[#D43F6B] bg-[#FFEFF4] border border-[#F5C5D4] hover:bg-[#D43F6B] hover:text-white hover:border-[#D43F6B] active:scale-[0.98] disabled:bg-[#F5EDF0] disabled:text-[#9C7D85] disabled:border-[#E8D5DC] disabled:cursor-not-allowed rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {itemCanOrder ? (
                          <>
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Chọn</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {itemBrandStatus.reason === 'scheduled_upcoming'
                                ? 'Sắp mở'
                                : itemBrandStatus.reason === 'hidden'
                                  ? 'Đang ẩn'
                                  : 'Đã đóng'}
                            </span>
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="w-full sm:w-auto min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-between sm:justify-center gap-1 bg-[#FFEFF4] border border-[#F49EB6] rounded-xl p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(activeCartKey, activeQty - 1)}
                          aria-label={`Giảm số lượng ${item.code} ${item.name}${activeTextureName ? ` (${activeTextureName})` : ''}`}
                          className="w-10 h-10 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg text-[#D43F6B] hover:bg-white active:scale-95 transition-all cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span
                          aria-label={`Số lượng ${item.code}${activeTextureName ? ` ${activeTextureName}` : ''}`}
                          className="min-w-6 text-center font-mono tabular-nums text-xs font-bold text-[#3B2118]"
                        >
                          {activeQty}
                        </span>
                        <button
                          type="button"
                          disabled={!itemCanOrder}
                          onClick={() => onUpdateQty(activeCartKey, activeQty + 1)}
                          aria-label={`Tăng số lượng ${item.code} ${item.name}${activeTextureName ? ` (${activeTextureName})` : ''}`}
                          className="w-10 h-10 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg text-[#D43F6B] hover:bg-white active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Dynamic Sub-Pagination Bar — Only appears when current brand/group exceeds effectivePageSize */}
      {pagination.needsPagination && (
        <nav
          aria-label="Phân trang danh mục"
          data-testid="catalog-pagination"
          className="mt-8 flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-dashed border-[#F5CBD8]"
        >
          <p className="text-xs sm:text-sm font-semibold text-[#7A554A] tabular-nums">
            Trang <strong className="text-[#3B2118]">{pagination.currentPage}</strong> / {pagination.totalPages} ·{' '}
            {pagination.totalItems} mẫu
          </p>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              disabled={pagination.currentPage <= 1}
              onClick={() => handlePageChange(pagination.currentPage - 1)}
              className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 text-xs sm:text-sm font-bold bg-white border-2 border-[#F5CBD8] text-[#3B2118] hover:bg-[#FFEFF4] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Trước</span>
            </button>

            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                aria-current={p === pagination.currentPage ? 'page' : undefined}
                onClick={() => handlePageChange(p)}
                className={`min-w-[40px] min-h-[44px] sm:min-w-[38px] sm:min-h-[40px] text-xs sm:text-sm font-mono tabular-nums font-bold rounded-xl transition-colors cursor-pointer ${
                  p === pagination.currentPage
                    ? 'bg-[#D43F6B] text-white'
                    : 'bg-white border-2 border-[#F5CBD8] text-[#5C3B31] hover:bg-[#FFEFF4]'
                }`}
              >
                {p}
              </button>
            ))}

            <button
              type="button"
              disabled={pagination.currentPage >= pagination.totalPages}
              onClick={() => handlePageChange(pagination.currentPage + 1)}
              className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 text-xs sm:text-sm font-bold bg-white border-2 border-[#F5CBD8] text-[#3B2118] hover:bg-[#FFEFF4] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Sau</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}

      {/* Compact Sticky Bottom Cart Bar (respects mobile 15% sticky height cap) */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur-md border-t-2 border-[#F8CFD9] pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-7xl mx-auto h-[62px] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="min-h-[44px] flex items-center gap-2.5 sm:gap-3 min-w-0 text-left hover:opacity-85 active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B] rounded-xl"
            aria-label="Mở giỏ hàng đã chọn"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FFEFF4] border border-[#F5C5D4] text-[#D43F6B] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-bold text-[#3B2118] truncate tabular-nums">
                <span>{cartSummary.totalQty} món</span>
                <span aria-hidden="true" className="text-[#E2B5C3]">·</span>
                <span className="font-mono text-[#D43F6B]">{formatVnd(cartSummary.subtotalVnd)}</span>
              </div>
              <p className="text-[11px] sm:text-xs text-[#7A554A] truncate tabular-nums">
                {cartSummary.totalQty > 0
                  ? 'Chạm để xem giỏ hàng'
                  : 'Chọn ít nhất 1 mẫu để thanh toán'}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={cartSummary.totalQty === 0}
            onClick={onProceedToPayment}
            className="min-h-[44px] inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] active:scale-[0.98] disabled:bg-[#E7CFD6] disabled:text-[#927068] disabled:shadow-none disabled:cursor-not-allowed rounded-2xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="sm:hidden">Thanh toán QR</span>
            <span className="hidden sm:inline">Tới thanh toán QR</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Product Image Lightbox (Bottom Sheet on Mobile, Centered Card on Desktop) */}
      {previewProduct && (() => {
        const previewTextureOpts = previewProduct.textureOptions || [];
        const previewActiveTexture = resolveActiveTexture(previewProduct);
        const previewCartKey = makeCartKey(
          previewProduct.id,
          previewTextureOpts.length > 0 ? previewActiveTexture : undefined
        );
        const previewQty = cart[previewCartKey] || 0;
        const previewBrandStatus = getProductBrandStatus(previewProduct.id);
        const previewCanOrder = previewBrandStatus.isOpen;
        const previewWeight = formatProductWeightLabel(previewProduct);
        const previewMetaParts = [
          previewWeight,
          previewProduct.brandName || previewProduct.group,
        ].filter(Boolean);
        return (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#3B2118]/55 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={`Chi tiết ${previewProduct.code} ${previewProduct.name}`}
            onClick={() => setPreviewProduct(null)}
          >
            <div
              className="w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain bg-white rounded-t-3xl sm:rounded-3xl border-t-2 sm:border-2 border-[#F5CBD8] shadow-xl animate-sheet-up"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Mobile Grab Handle */}
              <div className="sm:hidden pt-2.5 pb-1.5 flex justify-center bg-white">
                <div className="w-10 h-1.5 rounded-full bg-[#E8C2CE]" aria-hidden="true" />
              </div>

              <div className="relative aspect-square w-full max-h-[46dvh] sm:max-h-none bg-[#FFF0F3]">
                {previewProduct.imageUrl ? (
                  <img
                    src={previewProduct.imageUrl}
                    alt={`${previewProduct.code} - ${previewProduct.name}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain sm:object-cover"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => setPreviewProduct(null)}
                  aria-label="Đóng xem ảnh"
                  className="absolute top-3 right-3 w-11 h-11 rounded-full bg-white/95 border border-[#F5C5D4] text-[#3B2118] hover:bg-[#FFEFF4] active:scale-95 inline-flex items-center justify-center shadow cursor-pointer transition-all"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-[#D43F6B]">{previewProduct.code}</span>
                  <span className="font-mono tabular-nums font-bold text-[#5C3B31]">
                    {previewMetaParts.join(' · ')}
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold text-[#3B2118] leading-snug">
                  {previewProduct.name}
                </h3>
                {previewProduct.packagingNote && (
                  <p className="text-xs font-bold text-[#C8285A]">
                    {previewProduct.brandName ? 'Phân loại / Lưu ý: ' : 'Bao bì: '}
                    {previewProduct.packagingNote}
                  </p>
                )}

                {previewTextureOpts.length > 1 ? (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-xs font-bold text-[#3B2118]">Chọn phân loại chất:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {previewTextureOpts.map((opt) => {
                        const chosen = opt.name === previewActiveTexture;
                        const optQty = cart[makeCartKey(previewProduct.id, opt.name)] || 0;
                        return (
                          <button
                            key={opt.name}
                            type="button"
                            onClick={() =>
                              setSelectedTextures((prev) => ({
                                ...prev,
                                [previewProduct.id]: opt.name,
                              }))
                            }
                            className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                              chosen
                                ? 'bg-[#D43F6B] text-white border-[#D43F6B]'
                                : 'bg-[#FFF8FA] text-[#5C3B31] border-[#F3D2DC] hover:bg-[#FFEFF4]'
                            }`}
                          >
                            <span>{opt.name}</span>
                            {opt.forceRange ? (
                              <span className="ml-1 font-mono font-normal opacity-90">
                                · {opt.forceRange}
                              </span>
                            ) : null}
                            {optQty > 0 ? <span className="ml-1 font-mono">({optQty})</span> : null}
                          </button>
                        );
                      })}
                    </div>
                    {previewProduct.extraNote && (
                      <p className="text-xs text-[#7A554A] leading-relaxed">
                        {previewProduct.extraNote}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-[#5C3B31] leading-relaxed">
                    <strong>Mô tả / Chất:</strong>{' '}
                    {(() => {
                      const texture = getProductTexture(previewProduct);
                      if (
                        previewProduct.brandName &&
                        previewProduct.group &&
                        previewProduct.group !== previewProduct.brandName &&
                        !texture.toLowerCase().includes(previewProduct.group.toLowerCase())
                      ) {
                        return `${previewProduct.group} · ${texture}`;
                      }
                      return texture;
                    })()}
                  </p>
                )}

                <div className="pt-3 border-t border-dashed border-[#F5CBD8] flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-[11px] font-semibold text-[#946C62]">Giá order</span>
                    <span className="font-mono tabular-nums text-lg font-bold text-[#D43F6B]">
                      {formatVnd(previewProduct.price)}
                    </span>
                  </div>

                  {previewQty > 0 ? (
                    <div className="inline-flex items-center gap-1.5 bg-[#FFEFF4] border border-[#F49EB6] rounded-2xl p-1">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(previewCartKey, previewQty - 1)}
                        aria-label={`Giảm số lượng ${previewProduct.code}`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-[#D43F6B] hover:bg-white active:scale-95 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <span className="min-w-7 text-center font-mono tabular-nums text-sm font-bold text-[#3B2118]">
                        {previewQty}
                      </span>
                      <button
                        type="button"
                        disabled={!previewCanOrder}
                        onClick={() => onUpdateQty(previewCartKey, previewQty + 1)}
                        aria-label={`Tăng số lượng ${previewProduct.code}`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-[#D43F6B] hover:bg-white active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!previewCanOrder}
                      onClick={() => {
                        onUpdateQty(previewCartKey, 1);
                        if (previewTextureOpts.length <= 1) {
                          setPreviewProduct(null);
                        }
                      }}
                      className="min-h-[48px] inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:scale-[0.98] disabled:bg-[#E7CFD6] disabled:text-[#927068] disabled:shadow-none disabled:cursor-not-allowed rounded-2xl transition-all cursor-pointer"
                    >
                      {previewCanOrder ? (
                        <>
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {previewActiveTexture ? `Thêm (${previewActiveTexture})` : 'Thêm vào giỏ'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {previewBrandStatus.reason === 'scheduled_upcoming'
                              ? 'Chưa đến giờ mở'
                              : previewBrandStatus.reason === 'hidden'
                                ? 'Đang ẩn (chỉ xem)'
                                : 'Hãng đã đóng'}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Cart Summary Drawer (Slide-Up Bottom Sheet on Mobile, Side Drawer on Desktop) */}
      {cartDrawerOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end sm:items-stretch sm:justify-end bg-[#3B2118]/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Giỏ hàng đã chọn"
          onClick={() => setCartDrawerOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white max-h-[85dvh] sm:max-h-none sm:h-full flex flex-col rounded-t-3xl sm:rounded-none border-t-2 sm:border-t-0 sm:border-l-2 border-[#F5CBD8] overflow-hidden animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Grab Handle */}
            <div className="sm:hidden pt-2.5 pb-0.5 bg-[#FFF8FA] flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-[#E8C2CE]" aria-hidden="true" />
            </div>

            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-dashed border-[#F5CBD8] flex items-center justify-between bg-[#FFF8FA] shrink-0">
              <div>
                <h2 className="font-display text-xl font-bold text-[#3B2118]">Giỏ order của bạn</h2>
                <p className="text-xs font-semibold text-[#7A554A] tabular-nums">
                  {cartSummary.totalQty} món đã chọn
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Đóng giỏ hàng"
                className="w-11 h-11 inline-flex items-center justify-center rounded-xl text-[#5C3B31] hover:bg-[#FFEFF4] active:scale-95 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 divide-y divide-[#FCE6EE]">
              {cartSummary.items.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#7A554A]">
                  Chưa có mẫu nào được chọn.
                </div>
              ) : (
                cartSummary.items.map((line) => {
                  const weightDisplay = formatProductWeightLabel(line.product);
                  const metaLine = [
                    line.product.code,
                    weightDisplay,
                    line.product.brandName || line.product.group,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  const lineBrandStatus = getProductBrandStatus(line.product.id);
                  const lineCanOrder = lineBrandStatus.isOpen;

                  return (
                    <div key={line.cartKey} className="py-3.5 sm:py-4 flex items-center justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {line.product.imageUrl && (
                          <img
                            src={line.product.imageUrl}
                            alt={line.product.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-xl object-cover border border-[#F5D3DE] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-[#825B50] truncate">{metaLine}</p>
                          <p className="text-sm font-bold text-[#3B2118] truncate">
                            {line.product.name}
                            {line.product.packagingNote ? ` (${line.product.packagingNote})` : ''}
                          </p>
                          {line.selectedTexture && (
                            <p className="text-xs font-bold text-[#9E1F4E] truncate">
                              Chất: {line.selectedTextureDetail || line.selectedTexture}
                            </p>
                          )}
                          {!lineCanOrder && (
                            <p className="text-[11px] font-bold text-[#B42318] inline-flex items-center gap-1 mt-0.5">
                              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>
                                {lineBrandStatus.reason === 'scheduled_upcoming'
                                  ? 'Hãng chưa đến giờ mở — hãy bỏ khỏi giỏ'
                                  : lineBrandStatus.reason === 'hidden'
                                    ? 'Hãng chưa mở nhận order — hãy bỏ khỏi giỏ'
                                    : 'Hãng đã đóng nhận order — hãy bỏ khỏi giỏ'}
                              </span>
                            </p>
                          )}
                          <p className="text-xs font-mono tabular-nums font-semibold text-[#D43F6B] mt-0.5">
                            {formatVnd(line.product.price)} × {line.qty} = {formatVnd(line.lineTotal)}
                          </p>
                        </div>
                      </div>

                      <div className="inline-flex items-center gap-0.5 bg-[#FFEFF4] border border-[#F5C5D4] rounded-xl p-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(line.cartKey, line.qty - 1)}
                          aria-label={`Giảm ${line.product.code}${line.selectedTexture ? ` ${line.selectedTexture}` : ''}`}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#D43F6B] hover:bg-white active:scale-95 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-6 text-center font-mono tabular-nums text-xs font-bold text-[#3B2118]">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          disabled={!lineCanOrder}
                          onClick={() => onUpdateQty(line.cartKey, line.qty + 1)}
                          aria-label={`Tăng ${line.product.code}${line.selectedTexture ? ` ${line.selectedTexture}` : ''}`}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#D43F6B] hover:bg-white active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {(() => {
              const hasUnavailableInCart = cartSummary.items.some(
                (line) => !getProductBrandStatus(line.product.id).isOpen
              );
              return (
                <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-dashed border-[#F5CBD8] bg-[#FFF8FA] space-y-3 shrink-0">
                  {hasUnavailableInCart && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#F5C6C6] rounded-xl px-3 py-2"
                    >
                      Giỏ có sản phẩm thuộc hãng chưa mở hoặc đã đóng. Vui lòng bấm giảm về 0 để bỏ khỏi giỏ trước khi thanh toán.
                    </p>
                  )}
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#5C3B31] font-semibold">Tổng tiền hàng (chưa gồm cân/ship)</span>
                    <span className="font-mono tabular-nums text-base font-bold text-[#D43F6B]">
                      {formatVnd(cartSummary.subtotalVnd)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {cartSummary.totalQty > 0 && (
                      <button
                        type="button"
                        onClick={onClearCart}
                        className="min-h-[48px] inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-[#7A554A] bg-white border-2 border-[#F5CBD8] hover:text-[#C82838] hover:border-[#F0A5B0] rounded-2xl transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Xóa hết</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={cartSummary.totalQty === 0 || hasUnavailableInCart}
                      onClick={() => {
                        setCartDrawerOpen(false);
                        onProceedToPayment();
                      }}
                      className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] active:scale-[0.99] disabled:bg-[#E7CFD6] disabled:text-[#927068] disabled:shadow-none disabled:cursor-not-allowed rounded-2xl transition-all cursor-pointer"
                    >
                      <span>Tới thanh toán QR</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </main>
  );
}
