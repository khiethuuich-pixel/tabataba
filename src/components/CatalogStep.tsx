import { useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { GROUP_META_MAP } from '../data/catalog';
import type { CartSummary, ProductItem, SortOption } from '../types/order';
import {
  filterAndSortProducts,
  formatVnd,
  formatWeight,
  getProductGroups,
  getProductTexture,
  paginateItems,
} from '../utils/orderLogic';

interface CatalogStepProps {
  batchLabel: string;
  weightFeePerKg: number;
  pageSize: number;
  products: ProductItem[];
  cart: Record<string, number>;
  cartSummary: CartSummary;
  onUpdateQty: (productId: string, nextQty: number) => void;
  onClearCart: () => void;
  onProceedToPayment: () => void;
  onBackToRules: () => void;
}

export function CatalogStep({
  batchLabel,
  weightFeePerKg,
  pageSize,
  products,
  cart,
  cartSummary,
  onUpdateQty,
  onClearCart,
  onProceedToPayment,
  onBackToRules,
}: CatalogStepProps) {
  const [selectedGroup, setSelectedGroup] = useState<string>('Tất cả');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [onlySelected, setOnlySelected] = useState(false);
  const [page, setPage] = useState(1);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<ProductItem | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const groups = getProductGroups(products);

  const groupCounts = groups.reduce<Record<string, number>>((acc, g) => {
    acc[g] = products.filter((p) => p.group === g && p.inStock !== false).length;
    return acc;
  }, {});

  const filteredProducts = filterAndSortProducts(products, {
    group: selectedGroup,
    search: '',
    sortBy,
    onlySelected,
    cart,
  });

  const pagination = paginateItems(filteredProducts, page, pageSize);
  const activeGroupMeta = selectedGroup !== 'Tất cả' ? GROUP_META_MAP[selectedGroup] : undefined;

  const scrollToPageTop = () => {
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollLeft = 0;
    });
  };

  const handleGroupChange = (group: string) => {
    setSelectedGroup(group);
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

  return (
    <main className="w-full max-w-7xl mx-auto px-3 sm:px-6 pt-5 sm:pt-7 pb-24">
      {/* Compact Header & Policy Reminder */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-dashed border-[#F5CBD8]">
        <div>
          <p className="text-xs sm:text-sm font-semibold text-[#825B50] flex items-center flex-wrap gap-2">
            <span className="text-[#D43F6B] font-bold">Đợt order hiện tại</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{products.length} mẫu</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{groups.length} nhóm chất</span>
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#3B2118]">
            {batchLabel}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#7A554A]">
            Giá order chưa gồm phí cân ({formatVnd(weightFeePerKg)}/kg) và phí ship · Bấm vào ảnh mẫu để xem phóng to chi tiết.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToRules}
          className="self-start md:self-auto text-xs sm:text-sm font-bold text-[#7A554A] hover:text-[#D43F6B] underline underline-offset-4 whitespace-nowrap cursor-pointer"
        >
          Xem lại lưu ý đặt mua
        </button>
      </div>

      {/* Group Filter Bar + Sort Toolbar */}
      <div className="mt-6 space-y-4">
        <div
          role="tablist"
          aria-label="Phân nhóm sản phẩm"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedGroup === 'Tất cả'}
            onClick={() => handleGroupChange('Tất cả')}
            className={`px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedGroup === 'Tất cả'
                ? 'bg-[#3B2118] text-white border-[#3B2118]'
                : 'bg-[#FFEFF4] text-[#5C3B31] border-[#F5C5D4] hover:bg-[#FFE0EA] hover:text-[#3B2118]'
            }`}
          >
            Tất cả ({products.length})
          </button>

          {groups.map((group) => {
            const active = selectedGroup === group;
            return (
              <button
                key={group}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleGroupChange(group)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#3B2118] text-white border-[#3B2118]'
                    : 'bg-[#FFEFF4] text-[#5C3B31] border-[#F5C5D4] hover:bg-[#FFE0EA] hover:text-[#3B2118]'
                }`}
              >
                {group} ({groupCounts[group] || 0})
              </button>
            );
          })}
        </div>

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

        {/* Sort & Selected Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <p className="text-xs sm:text-sm font-semibold text-[#7A554A] tabular-nums">
            Hiển thị <strong className="text-[#3B2118]">{filteredProducts.length}</strong> mẫu sản phẩm
          </p>

          <div className="flex items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
            <select
              aria-label="Sắp xếp sản phẩm"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortOption);
                setPage(1);
              }}
              className="flex-1 min-w-0 sm:flex-none px-3 sm:px-3.5 py-2.5 text-base sm:text-sm font-semibold bg-white border-2 border-[#F5CBD8] rounded-2xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A] cursor-pointer"
            >
              <option value="default">Thứ tự hãng (01–58)</option>
              <option value="price_asc">Giá: Thấp đến cao</option>
              <option value="price_desc">Giá: Cao đến thấp</option>
              <option value="weight_desc">Trọng lượng: Nặng nhất</option>
              <option value="weight_asc">Trọng lượng: Nhẹ nhất</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setOnlySelected((prev) => !prev);
                setPage(1);
              }}
              aria-pressed={onlySelected}
              className={`px-3 sm:px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-2xl border-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
          <p className="font-display text-xl font-bold text-[#3B2118]">Chưa có mẫu nào được hiển thị</p>
          <p className="mt-1.5 text-sm text-[#7A554A]">
            Thử tắt lọc “Đã chọn” hoặc chuyển về tab “Tất cả” để xem đủ {products.length} mẫu nha.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedGroup('Tất cả');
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
          className="mt-6 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5"
        >
          {pagination.pageItems.map((item) => {
            const qty = cart[item.id] || 0;
            const groupMeta = GROUP_META_MAP[item.group];
            const imgSrc = item.imageUrl || groupMeta?.imageSrc || '';
            const imgKey = `${item.id}:${imgSrc}`;
            const showFallback = !imgSrc || failedImages[imgKey];
            const textureText = getProductTexture(item);

            return (
              <article
                key={item.id}
                data-product-id={item.id}
                className={`group flex flex-col bg-white rounded-2xl sm:rounded-3xl border-2 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 ${
                  qty > 0
                    ? 'border-[#F47A9A] shadow-[0_4px_0_#F8B9CA]'
                    : 'border-[#F5D3DE] shadow-[0_3px_0_#FCE6EE] hover:border-[#F49EB6]'
                }`}
              >
                {/* Clean Square Real Product Photo Frame (matches official catalog 207x204 photos) */}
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
                      alt={`${item.code} - ${item.name} (${item.group})`}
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
                      <span className="mt-1 text-xs text-[#7A554A]">{item.group}</span>
                    </div>
                  )}
                </button>

                {/* Complete Synchronized Card Details */}
                <div className="flex flex-col flex-1 p-3 sm:p-4">
                  <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-[#825B50]">
                    <span className="font-mono font-bold text-[#D43F6B] shrink-0">{item.code}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#5C3B31] shrink-0">
                      {item.weight}g
                    </span>
                  </div>

                  <h2 className="mt-1 text-[13px] sm:text-[15px] font-bold text-[#3B2118] leading-snug line-clamp-2">
                    {item.name}
                  </h2>

                  <p className="mt-1 text-[11px] sm:text-xs font-semibold text-[#8A5A67] leading-snug">
                    {item.group}
                    {item.packagingNote ? (
                      <>
                        <span aria-hidden="true" className="mx-1 text-[#E2B5C3]">·</span>
                        <span className="text-[#C8285A] font-bold">{item.packagingNote}</span>
                      </>
                    ) : null}
                  </p>

                  <p className="mt-1 text-[11px] sm:text-xs text-[#7A554A] line-clamp-2 leading-relaxed">
                    Chất: {textureText}
                  </p>

                  {/* Price & Selection Controls */}
                  <div className="mt-auto pt-2.5 sm:pt-3 mt-2.5 sm:mt-3 border-t border-dashed border-[#F7D7E2] flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-[10px] sm:text-[11px] font-semibold text-[#946C62] leading-none">
                        Giá order
                      </span>
                      <span className="mt-1 block font-mono tabular-nums text-[14px] sm:text-[15px] font-bold text-[#3B2118] leading-none">
                        {formatVnd(item.price)}
                      </span>
                    </div>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        aria-label={`Chọn ${item.code} ${item.name}`}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-bold text-[#D43F6B] bg-[#FFEFF4] border border-[#F5C5D4] hover:bg-[#D43F6B] hover:text-white hover:border-[#D43F6B] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Chọn</span>
                      </button>
                    ) : (
                      <div className="w-full sm:w-auto inline-flex items-center justify-between sm:justify-center gap-1 bg-[#FFEFF4] border border-[#F49EB6] rounded-xl p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, qty - 1)}
                          aria-label={`Giảm số lượng ${item.code} ${item.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#D43F6B] hover:bg-white transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span
                          aria-label={`Số lượng ${item.code}`}
                          className="min-w-6 text-center font-mono tabular-nums text-xs font-bold text-[#3B2118]"
                        >
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, qty + 1)}
                          aria-label={`Tăng số lượng ${item.code} ${item.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#D43F6B] hover:bg-white transition-colors cursor-pointer"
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

      {/* Dynamic Pagination Bar — Only appears when current group exceeds pageSize */}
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
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-bold bg-white border-2 border-[#F5CBD8] text-[#3B2118] hover:bg-[#FFEFF4] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap cursor-pointer"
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
                className={`w-8 h-8 sm:w-9 sm:h-9 text-xs sm:text-sm font-mono tabular-nums font-bold rounded-xl transition-colors cursor-pointer ${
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
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-bold bg-white border-2 border-[#F5CBD8] text-[#3B2118] hover:bg-[#FFEFF4] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Sau</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}

      {/* Compact Sticky Bottom Cart Bar (respects mobile 15% sticky height cap) */}
      <div className="fixed bottom-0 inset-x-0 z-20 min-h-[62px] bg-white/95 backdrop-blur-md border-t-2 border-[#F8CFD9] pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-7xl mx-auto h-[62px] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="flex items-center gap-2.5 sm:gap-3 min-w-0 text-left hover:opacity-85 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B] rounded-xl"
            aria-label="Mở giỏ hàng đã chọn"
          >
            <div className="w-9 h-9 rounded-xl bg-[#FFEFF4] border border-[#F5C5D4] text-[#D43F6B] flex items-center justify-center shrink-0">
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
                  ? `${formatWeight(cartSummary.totalWeightGram)} · Bấm xem giỏ`
                  : 'Chọn ít nhất 1 mẫu để thanh toán'}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={cartSummary.totalQty === 0}
            onClick={onProceedToPayment}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] disabled:bg-[#E7CFD6] disabled:text-[#927068] disabled:shadow-none disabled:cursor-not-allowed rounded-2xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="sm:hidden">Thanh toán QR</span>
            <span className="hidden sm:inline">Tới thanh toán QR</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Product Image Lightbox Preview */}
      {previewProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#3B2118]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Chi tiết ${previewProduct.code} ${previewProduct.name}`}
          onClick={() => setPreviewProduct(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white rounded-3xl border-2 border-[#F5CBD8] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-square w-full bg-[#FFF0F3]">
              {previewProduct.imageUrl ? (
                <img
                  src={previewProduct.imageUrl}
                  alt={`${previewProduct.code} - ${previewProduct.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : null}
              <button
                type="button"
                onClick={() => setPreviewProduct(null)}
                aria-label="Đóng xem ảnh"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 border border-[#F5C5D4] text-[#3B2118] hover:bg-[#FFEFF4] inline-flex items-center justify-center shadow cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-bold text-[#D43F6B]">{previewProduct.code}</span>
                <span className="font-mono tabular-nums font-bold text-[#5C3B31]">
                  {previewProduct.weight}g · {previewProduct.group}
                </span>
              </div>
              <h3 className="font-display text-xl font-bold text-[#3B2118] leading-snug">
                {previewProduct.name}
              </h3>
              {previewProduct.packagingNote && (
                <p className="text-xs font-bold text-[#C8285A]">
                  Bao bì: {previewProduct.packagingNote}
                </p>
              )}
              <p className="text-xs sm:text-sm text-[#5C3B31] leading-relaxed">
                <strong>Chất:</strong> {getProductTexture(previewProduct)}
              </p>

              <div className="pt-3 border-t border-dashed border-[#F5CBD8] flex items-center justify-between gap-3">
                <div>
                  <span className="block text-[11px] font-semibold text-[#946C62]">Giá order</span>
                  <span className="font-mono tabular-nums text-lg font-bold text-[#D43F6B]">
                    {formatVnd(previewProduct.price)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateQty(previewProduct.id, (cart[previewProduct.id] || 0) + 1);
                    setPreviewProduct(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] rounded-2xl transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Thêm vào giỏ</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart Summary Drawer */}
      {cartDrawerOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-[#3B2118]/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Giỏ hàng đã chọn"
        >
          <div className="w-full max-w-md bg-white h-full flex flex-col border-l-2 border-[#F5CBD8]">
            <div className="px-5 py-4 border-b border-dashed border-[#F5CBD8] flex items-center justify-between bg-[#FFF8FA]">
              <div>
                <h2 className="font-display text-xl font-bold text-[#3B2118]">Giỏ order của bạn</h2>
                <p className="text-xs font-semibold text-[#7A554A] tabular-nums">
                  {cartSummary.totalQty} món · {formatWeight(cartSummary.totalWeightGram)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Đóng giỏ hàng"
                className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-[#5C3B31] hover:bg-[#FFEFF4] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 divide-y divide-[#FCE6EE]">
              {cartSummary.items.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#7A554A]">
                  Chưa có mẫu nào được chọn.
                </div>
              ) : (
                cartSummary.items.map((line) => (
                  <div key={line.product.id} className="py-4 flex items-center justify-between gap-3">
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
                        <p className="text-xs font-mono text-[#825B50] truncate">
                          {line.product.code} · {line.product.weight}g · {line.product.group}
                        </p>
                        <p className="text-sm font-bold text-[#3B2118] truncate">
                          {line.product.name}
                          {line.product.packagingNote ? ` (${line.product.packagingNote})` : ''}
                        </p>
                        <p className="text-xs font-mono tabular-nums font-semibold text-[#D43F6B] mt-0.5">
                          {formatVnd(line.product.price)} × {line.qty} = {formatVnd(line.lineTotal)}
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1 bg-[#FFEFF4] border border-[#F5C5D4] rounded-xl p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(line.product.id, line.qty - 1)}
                        aria-label={`Giảm ${line.product.code}`}
                        className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[#D43F6B] hover:bg-white cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="min-w-6 text-center font-mono tabular-nums text-xs font-bold text-[#3B2118]">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(line.product.id, line.qty + 1)}
                        aria-label={`Tăng ${line.product.code}`}
                        className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[#D43F6B] hover:bg-white cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-5 border-t border-dashed border-[#F5CBD8] bg-[#FFF8FA] space-y-3">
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-[#7A554A] bg-white border-2 border-[#F5CBD8] hover:text-[#C82838] hover:border-[#F0A5B0] rounded-2xl transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Xóa hết</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={cartSummary.totalQty === 0}
                  onClick={() => {
                    setCartDrawerOpen(false);
                    onProceedToPayment();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] disabled:bg-[#E7CFD6] disabled:shadow-none rounded-2xl transition-all cursor-pointer"
                >
                  <span>Tới thanh toán QR</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
