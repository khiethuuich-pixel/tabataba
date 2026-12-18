import { useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Search,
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

const IMAGE_CROP_POSITIONS = [
  'object-center scale-100 group-hover:scale-[1.04]',
  'object-[18%_54%] scale-[1.32] origin-[20%_54%] group-hover:scale-[1.36]',
  'object-[52%_50%] scale-[1.28] origin-[52%_50%] group-hover:scale-[1.32]',
  'object-[84%_54%] scale-[1.32] origin-[82%_54%] group-hover:scale-[1.36]',
  'object-[35%_45%] scale-[1.16] origin-[35%_45%] group-hover:scale-[1.20]',
  'object-[68%_48%] scale-[1.18] origin-[68%_48%] group-hover:scale-[1.22]',
];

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
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [onlySelected, setOnlySelected] = useState(false);
  const [page, setPage] = useState(1);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const groups = getProductGroups(products);

  const groupCounts = groups.reduce<Record<string, number>>((acc, g) => {
    acc[g] = products.filter((p) => p.group === g && p.inStock !== false).length;
    return acc;
  }, {});

  const filteredProducts = filterAndSortProducts(products, {
    group: selectedGroup,
    search,
    sortBy,
    onlySelected,
    cart,
  });

  const pagination = paginateItems(filteredProducts, page, pageSize);
  const activeGroupMeta = selectedGroup !== 'Tất cả' ? GROUP_META_MAP[selectedGroup] : undefined;

  const handleGroupChange = (group: string) => {
    setSelectedGroup(group);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleMarkImageFailed = (key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-7 pb-24">
      {/* Compact Header & Policy Reminder */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#EAE5DF]">
        <div>
          <p className="text-xs sm:text-sm text-[#665E58] flex items-center flex-wrap gap-2">
            <span>Đợt order hiện tại</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{products.length} mẫu</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{groups.length} nhóm chất</span>
          </p>
          <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1F1B18]">
            {batchLabel}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#665E58]">
            Giá order chưa gồm phí cân ({formatVnd(weightFeePerKg)}/kg) và phí ship · Trọng lượng có thể chênh lệch nhẹ theo từng mẻ thủ công.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToRules}
          className="self-start md:self-auto text-xs sm:text-sm font-medium text-[#5C544E] hover:text-[#1F1B18] underline underline-offset-4 whitespace-nowrap cursor-pointer"
        >
          Xem lại lưu ý đặt mua
        </button>
      </div>

      {/* Group Filter Bar + Search/Sort Toolbar */}
      <div className="mt-6 space-y-4">
        <div
          role="tablist"
          aria-label="Phân nhóm sản phẩm"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedGroup === 'Tất cả'}
            onClick={() => handleGroupChange('Tất cả')}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedGroup === 'Tất cả'
                ? 'bg-[#1F1B18] text-white'
                : 'bg-[#F2EEE9] text-[#4F4742] hover:bg-[#E7E1DA] hover:text-[#1F1B18]'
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
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1F1B18] text-white'
                    : 'bg-[#F2EEE9] text-[#4F4742] hover:bg-[#E7E1DA] hover:text-[#1F1B18]'
                }`}
              >
                {group} ({groupCounts[group] || 0})
              </button>
            );
          })}
        </div>

        {/* Active Group Texture Description */}
        {activeGroupMeta && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white border border-[#EAE5DF] text-xs sm:text-sm">
            <div className="text-[#2D2724]">
              <strong className="font-semibold text-[#1F1B18]">Chất bùn dòng {activeGroupMeta.name}:</strong>{' '}
              <span className="text-[#5C544E]">{activeGroupMeta.textureDescription}</span>
            </div>
            <span className="text-xs text-[#665E58] tabular-nums">
              {pagination.needsPagination
                ? `${filteredProducts.length} mẫu · Tự động chia ${pagination.totalPages} trang`
                : `${filteredProducts.length} mẫu · Hiển thị gọn trong 1 trang`}
            </span>
          </div>
        )}

        {/* Search, Sort & Selected Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#8C7F76] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Tìm mẫu sản phẩm"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Tìm MẪU 01..58, Toast, Meiji, Dừa, Taiyaki..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E2DCD5] rounded-xl text-[#1F1B18] placeholder:text-[#9C928B] focus:outline-none focus:border-[#B83B5E] transition-colors"
            />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <select
              aria-label="Sắp xếp sản phẩm"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortOption);
                setPage(1);
              }}
              className="px-3.5 py-2.5 text-xs sm:text-sm bg-white border border-[#E2DCD5] rounded-xl text-[#1F1B18] focus:outline-none focus:border-[#B83B5E] cursor-pointer"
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
              className={`px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlySelected
                  ? 'bg-[#FDF5F7] border-[#B83B5E] text-[#B83B5E]'
                  : 'bg-white border-[#E2DCD5] text-[#4F4742] hover:border-[#CFC7BE]'
              }`}
            >
              Đã chọn ({cartSummary.totalQty})
            </button>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {pagination.pageItems.length === 0 ? (
        <div className="mt-10 bg-white border border-[#EAE5DF] rounded-2xl p-10 text-center">
          <p className="font-display text-lg font-semibold text-[#1F1B18]">Không tìm thấy mẫu phù hợp</p>
          <p className="mt-1.5 text-sm text-[#665E58]">
            Thử xóa bộ lọc tìm kiếm hoặc chuyển về tab “Tất cả” để xem đủ {products.length} mẫu.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedGroup('Tất cả');
              setSearch('');
              setOnlySelected(false);
              setPage(1);
            }}
            className="mt-4 px-4 py-2 text-sm font-medium text-white bg-[#1F1B18] hover:bg-[#36302B] rounded-lg transition-colors cursor-pointer"
          >
            Xem lại tất cả mẫu
          </button>
        </div>
      ) : (
        <div
          data-testid="catalog-grid"
          className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
        >
          {pagination.pageItems.map((item, idx) => {
            const qty = cart[item.id] || 0;
            const groupMeta = GROUP_META_MAP[item.group];
            const imgSrc = item.imageUrl || groupMeta?.imageSrc || '';
            const imgKey = `${item.id}:${imgSrc}`;
            const showFallback = !imgSrc || failedImages[imgKey];
            const cropClass = IMAGE_CROP_POSITIONS[idx % IMAGE_CROP_POSITIONS.length];
            const textureText = getProductTexture(item);

            return (
              <article
                key={item.id}
                className={`group flex flex-col bg-white rounded-2xl border overflow-hidden transition-all duration-200 hover:-translate-y-0.5 ${
                  qty > 0 ? 'border-[#B83B5E] ring-1 ring-[#B83B5E]/20' : 'border-[#EAE5DF] hover:border-[#D9D1C7]'
                }`}
              >
                {/* Uniform 4:3 Image Frame */}
                <div
                  className="relative aspect-[4/3] w-full overflow-hidden"
                  style={{ backgroundColor: groupMeta?.surfaceTint || '#F4F1EC' }}
                >
                  {!showFallback ? (
                    <img
                      src={imgSrc}
                      alt={`${item.code} - ${item.name} (${item.group})`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() => handleMarkImageFailed(imgKey)}
                      className={`w-full h-full object-cover transition-transform duration-300 ${cropClass}`}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center">
                      <span className="font-mono text-xs font-medium text-[#8C7F76]">{item.code}</span>
                      <span className="mt-1 font-display text-base font-semibold text-[#1F1B18]">
                        {item.name}
                      </span>
                      <span className="mt-1 text-xs text-[#665E58]">{item.group}</span>
                    </div>
                  )}
                </div>

                {/* Uniform Card Content */}
                <div className="flex flex-col flex-1 p-4">
                  {/* Quiet unboxed metadata (zero pill spam) */}
                  <div className="flex items-center gap-1.5 text-xs text-[#665E58] truncate">
                    <span className="font-mono font-medium text-[#4F4742] shrink-0">{item.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums shrink-0">{item.weight}g</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.group}</span>
                  </div>

                  <h2 className="mt-1.5 text-[15px] font-semibold text-[#1F1B18] leading-snug line-clamp-2">
                    {item.name}
                  </h2>

                  <p className="mt-1 text-xs text-[#665E58] line-clamp-2 leading-relaxed">
                    {textureText}
                  </p>

                  {/* Price & Selection Controls */}
                  <div className="mt-auto pt-3.5 mt-3 border-t border-[#F0ECE7] flex items-center justify-between gap-2">
                    <span className="font-mono tabular-nums text-[15px] font-semibold text-[#1F1B18]">
                      {formatVnd(item.price)}
                    </span>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        aria-label={`Chọn ${item.code} ${item.name}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#B83B5E] bg-[#FDF5F7] hover:bg-[#B83B5E] hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Chọn</span>
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1 bg-[#FDF5F7] border border-[#EBC7D1] rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, qty - 1)}
                          aria-label={`Giảm số lượng ${item.code} ${item.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#B83B5E] hover:bg-white transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span
                          aria-label={`Số lượng ${item.code}`}
                          className="min-w-6 text-center font-mono tabular-nums text-xs font-semibold text-[#1F1B18]"
                        >
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, qty + 1)}
                          aria-label={`Tăng số lượng ${item.code} ${item.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#B83B5E] hover:bg-white transition-colors cursor-pointer"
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
          className="mt-8 flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-[#EAE5DF]"
        >
          <p className="text-xs sm:text-sm text-[#665E58] tabular-nums">
            Trang <strong className="text-[#1F1B18]">{pagination.currentPage}</strong> / {pagination.totalPages} ·{' '}
            {pagination.totalItems} mẫu
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.currentPage <= 1}
              onClick={() => setPage(pagination.currentPage - 1)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs sm:text-sm font-medium bg-white border border-[#E2DCD5] text-[#1F1B18] hover:bg-[#F4F1EC] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Trước</span>
            </button>

            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                aria-current={p === pagination.currentPage ? 'page' : undefined}
                onClick={() => setPage(p)}
                className={`w-9 h-9 text-xs sm:text-sm font-mono tabular-nums font-medium rounded-lg transition-colors cursor-pointer ${
                  p === pagination.currentPage
                    ? 'bg-[#B83B5E] text-white'
                    : 'bg-white border border-[#E2DCD5] text-[#4F4742] hover:bg-[#F4F1EC]'
                }`}
              >
                {p}
              </button>
            ))}

            <button
              type="button"
              disabled={pagination.currentPage >= pagination.totalPages}
              onClick={() => setPage(pagination.currentPage + 1)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs sm:text-sm font-medium bg-white border border-[#E2DCD5] text-[#1F1B18] hover:bg-[#F4F1EC] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Sau</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}

      {/* Compact Sticky Bottom Cart Bar (respects mobile 15% sticky height cap) */}
      <div className="fixed bottom-0 inset-x-0 z-20 h-[60px] bg-white/95 backdrop-blur-md border-t border-[#EAE5DF]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="flex items-center gap-3 min-w-0 text-left hover:opacity-85 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83B5E] rounded-lg"
            aria-label="Mở giỏ hàng đã chọn"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FDF5F7] text-[#B83B5E] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1F1B18] truncate tabular-nums">
                <span>{cartSummary.totalQty} món</span>
                <span aria-hidden="true" className="text-[#C7BEB6]">·</span>
                <span className="font-mono text-[#B83B5E]">{formatVnd(cartSummary.subtotalVnd)}</span>
              </div>
              <p className="text-[11px] sm:text-xs text-[#665E58] truncate tabular-nums">
                {cartSummary.totalQty > 0
                  ? `Ước tính ${formatWeight(cartSummary.totalWeightGram)} · Bấm để xem giỏ`
                  : 'Chọn ít nhất 1 mẫu để sang bước VietQR'}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={cartSummary.totalQty === 0}
            onClick={onProceedToPayment}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#B83B5E] hover:bg-[#9E2E4E] disabled:bg-[#D4CBC5] disabled:text-[#7D736C] disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Tới thanh toán QR</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Cart Summary Drawer */}
      {cartDrawerOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-[#1F1B18]/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Giỏ hàng đã chọn"
        >
          <div className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#EAE5DF]">
            <div className="px-5 py-4 border-b border-[#EAE5DF] flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1F1B18]">Giỏ order của bạn</h2>
                <p className="text-xs text-[#665E58] tabular-nums">
                  {cartSummary.totalQty} món · {formatWeight(cartSummary.totalWeightGram)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Đóng giỏ hàng"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#5C544E] hover:bg-[#F4F1EC] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 divide-y divide-[#F0ECE7]">
              {cartSummary.items.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#665E58]">
                  Chưa có mẫu nào được chọn.
                </div>
              ) : (
                cartSummary.items.map((line) => (
                  <div key={line.product.id} className="py-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-[#665E58]">
                        {line.product.code} · {line.product.weight}g · {line.product.group}
                      </p>
                      <p className="text-sm font-semibold text-[#1F1B18] truncate">{line.product.name}</p>
                      <p className="text-xs font-mono tabular-nums text-[#B83B5E] mt-0.5">
                        {formatVnd(line.product.price)} × {line.qty} = {formatVnd(line.lineTotal)}
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-1 bg-[#F4F1EC] rounded-lg p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(line.product.id, line.qty - 1)}
                        aria-label={`Giảm ${line.product.code}`}
                        className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[#1F1B18] hover:bg-white cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="min-w-6 text-center font-mono tabular-nums text-xs font-semibold">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(line.product.id, line.qty + 1)}
                        aria-label={`Tăng ${line.product.code}`}
                        className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[#1F1B18] hover:bg-white cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-5 border-t border-[#EAE5DF] bg-[#FAF9F7] space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#5C544E]">Tổng tiền hàng (chưa gồm cân/ship)</span>
                <span className="font-mono tabular-nums text-base font-semibold text-[#B83B5E]">
                  {formatVnd(cartSummary.subtotalVnd)}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                {cartSummary.totalQty > 0 && (
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#665E58] bg-white border border-[#E2DCD5] hover:text-[#B91C1C] hover:border-[#E5B8B8] rounded-xl transition-colors cursor-pointer"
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
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#B83B5E] hover:bg-[#9E2E4E] disabled:bg-[#D4CBC5] rounded-xl transition-colors cursor-pointer"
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
