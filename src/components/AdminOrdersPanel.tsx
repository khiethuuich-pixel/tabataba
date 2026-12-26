import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ExternalLink,
  Lock,
  MessageSquareText,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  fetchAdminOrdersViaApi,
  isAdminUnauthorizedError,
  updateAdminOrderViaApi,
} from '../api/adminApi';
import type {
  AdminEditableOrderItem,
  AdminEditableOrderRecord,
  ProductItem,
  StorefrontBrandPage,
} from '../types/order';
import { formatVnd, getProductTexture } from '../utils/orderLogic';

export interface AdminOrderFocusTarget {
  sheetTab: string;
  customerName: string;
  phoneLast3: string;
  orderCode?: string;
}

interface AdminOrdersPanelProps {
  adminToken: string | null;
  defaultSheetTab: string;
  gasUrl: string;
  allBrandPages: StorefrontBrandPage[];
  products: ProductItem[];
  focusTarget?: AdminOrderFocusTarget | null;
  onConsumeFocus?: () => void;
  onSessionExpired?: () => void;
  onOrderUpdated?: () => void;
  onOpenScriptTab?: () => void;
  onNotify: (message: string) => void;
}

const SHOP_NOTE_TEMPLATES = [
  'Hết hàng, đã đổi sang món mới theo yêu cầu khách.',
  'Hết hàng, đã huỷ & hoàn tiền món bị hết.',
  'Khách đổi chất / mẫu theo tin nhắn.',
];

function normalizeSearch(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}

function parsePriceInput(raw: string): number {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return 0;
  const num = Number(digits);
  return Number.isFinite(num) && num >= 0 ? Math.min(1_000_000_000, Math.round(num)) : 0;
}

function computeDraftTotals(items: AdminEditableOrderItem[]) {
  let activeQty = 0;
  let excludedQty = 0;
  let activeAmount = 0;
  for (const it of items) {
    const qty = Math.max(1, Math.round(Number(it.qty) || 1));
    const unitPrice = Math.max(0, Math.round(Number(it.unitPrice) || 0));
    if (it.cancelled || it.refunded) {
      excludedQty += qty;
    } else {
      activeQty += qty;
      activeAmount += unitPrice * qty;
    }
  }
  return { activeQty, excludedQty, activeAmount };
}

function getOrderBadge(order: AdminEditableOrderRecord): { label: string; cls: string } {
  const items = order.items;
  if (items.length > 0 && items.every((i) => i.refunded)) {
    return { label: 'Đã hoàn tiền', cls: 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]' };
  }
  if (items.length > 0 && items.every((i) => i.cancelled || i.refunded)) {
    return { label: 'Đã huỷ', cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]' };
  }
  const active = items.filter((i) => !i.cancelled && !i.refunded);
  if (active.some((i) => i.arrived)) {
    return { label: 'Đã về kho', cls: 'bg-[#EEF9F3] text-[#14653E] border-[#BFE6D0]' };
  }
  if (active.some((i) => i.shipped)) {
    return { label: 'Hãng chuyển', cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' };
  }
  if (active.some((i) => i.ordered)) {
    return { label: 'Đã đặt', cls: 'bg-[#FFF8E6] text-[#8A5A12] border-[#F4DB9A]' };
  }
  if (active.some((i) => i.paid)) {
    return { label: 'Đã CK', cls: 'bg-[#FFEFF4] text-[#C22F5B] border-[#F5C5D4]' };
  }
  return { label: 'Chờ duyệt', cls: 'bg-[#FAF5F0] text-[#6A483E] border-[#E7D6CE]' };
}

function buildCatalogOptionValue(p: ProductItem): string {
  return `${p.brandName || ''}|${p.id}|${p.code}`;
}

export function AdminOrdersPanel({
  adminToken,
  defaultSheetTab,
  gasUrl,
  allBrandPages,
  products,
  focusTarget,
  onConsumeFocus,
  onSessionExpired,
  onOrderUpdated,
  onOpenScriptTab,
  onNotify,
}: AdminOrdersPanelProps) {
  const [selectedTab, setSelectedTab] = useState(
    () => (focusTarget?.sheetTab || defaultSheetTab || 'ORDER').trim() || 'ORDER'
  );
  const [availableTabs, setAvailableTabs] = useState<string[]>([]);
  const [orders, setOrders] = useState<AdminEditableOrderRecord[]>([]);
  const [editSupported, setEditSupported] = useState(false);
  const [storageMode, setStorageMode] = useState<
    'apps_script' | 'redis_overlay' | 'local_overlay' | 'unavailable'
  >('unavailable');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Draft editor state
  const [draftItems, setDraftItems] = useState<AdminEditableOrderItem[]>([]);
  const [draftShopNote, setDraftShopNote] = useState('');
  const [draftVaultNote, setDraftVaultNote] = useState('');
  const [manualTotalOverride, setManualTotalOverride] = useState('');
  const [useManualTotal, setUseManualTotal] = useState(false);

  // Build deduplicated catalog pool for quick product swap dropdown
  const catalogOptions = useMemo(() => {
    const map = new Map<string, ProductItem>();
    for (const p of products) {
      map.set(buildCatalogOptionValue(p), p);
    }
    for (const page of allBrandPages) {
      for (const p of page.products) {
        const key = buildCatalogOptionValue(p);
        if (!map.has(key)) {
          map.set(key, p.brandName ? p : { ...p, brandName: page.brandName });
        }
      }
    }
    return Array.from(map.values());
  }, [products, allBrandPages]);

  const tabOptions = useMemo(() => {
    const set = new Set<string>();
    const add = (name?: string) => {
      const clean = String(name || '').trim();
      if (clean && clean.toLowerCase() !== 'khoadmin') set.add(clean);
    };
    add(selectedTab);
    add(defaultSheetTab);
    add('ORDER');
    for (const t of availableTabs) add(t);
    for (const page of allBrandPages) add(page.sheetTab);
    return Array.from(set);
  }, [selectedTab, defaultSheetTab, availableTabs, allBrandPages]);

  const loadDraftFromOrder = useCallback((order: AdminEditableOrderRecord) => {
    setSelectedOrderId(order.id);
    setDraftItems(order.items.map((it) => ({ ...it })));
    setDraftShopNote(order.shopNote || '');
    setDraftVaultNote(order.vaultNote || '');
    const autoTotals = computeDraftTotals(order.items);
    const hasCustomTotal =
      order.totalAmount > 0 && order.excludedQty === 0 && order.totalAmount !== autoTotals.activeAmount;
    setUseManualTotal(hasCustomTotal);
    setManualTotalOverride(hasCustomTotal ? String(order.totalAmount) : '');
    setErrorMsg('');
  }, []);

  const fetchOrders = useCallback(
    async (tabToLoad: string) => {
      if (!adminToken) return;
      setLoading(true);
      setErrorMsg('');
      setNoticeMsg('');
      try {
        const res = await fetchAdminOrdersViaApi(adminToken, tabToLoad, gasUrl);
        setEditSupported(res.editSupported);
        if (res.storageMode) setStorageMode(res.storageMode);
        if (res.availableTabs.length > 0) {
          setAvailableTabs(res.availableTabs);
        }
        setOrders(res.orders);
        if (res.message) {
          setNoticeMsg(res.message);
        }
        if (res.orders.length > 0) {
          if (selectedOrderId) {
            const existing = res.orders.find((o) => o.id === selectedOrderId);
            if (existing) loadDraftFromOrder(existing);
          }
        } else {
          setSelectedOrderId(null);
        }
      } catch (err) {
        if (isAdminUnauthorizedError(err)) {
          onSessionExpired?.();
          return;
        }
        setErrorMsg(err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng.');
      } finally {
        setLoading(false);
      }
    },
    [adminToken, gasUrl, loadDraftFromOrder, onSessionExpired, selectedOrderId]
  );

  useEffect(() => {
    void fetchOrders(selectedTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken, selectedTab, gasUrl]);

  // Apply deep-link focus when Admin clicked "Sửa / Note đơn" from Step 5
  useEffect(() => {
    if (!focusTarget) return;
    if (focusTarget.sheetTab && focusTarget.sheetTab !== selectedTab) {
      setSelectedTab(focusTarget.sheetTab);
      return;
    }
    if (orders.length === 0) return;
    const normFocusName = normalizeSearch(focusTarget.customerName);
    const match =
      (focusTarget.orderCode &&
        orders.find((o) => o.orderCode && o.orderCode.toUpperCase() === focusTarget.orderCode!.toUpperCase())) ||
      orders.find(
        (o) =>
          normalizeSearch(o.customerName) === normFocusName &&
          (!focusTarget.phoneLast3 || o.phoneLast3 === focusTarget.phoneLast3)
      ) ||
      orders.find((o) => normalizeSearch(o.customerName).includes(normFocusName));
    if (match) {
      loadDraftFromOrder(match);
    }
    onConsumeFocus?.();
  }, [focusTarget, orders, selectedTab, loadDraftFromOrder, onConsumeFocus]);

  const filteredOrders = useMemo(() => {
    const q = normalizeSearch(searchQuery);
    if (!q) return orders;
    return orders.filter((o) => {
      const hay = normalizeSearch(
        [
          o.customerLabel,
          o.customerName,
          o.phoneLast3,
          o.orderCode,
          o.shopNote,
          o.vaultNote,
          ...o.items.map((it) => `${it.productName} ${it.textureNote} ${it.shopNote}`),
        ].join(' ')
      );
      return hay.includes(q);
    });
  }, [orders, searchQuery]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const draftTotals = useMemo(() => computeDraftTotals(draftItems), [draftItems]);

  const handleUpdateItemField = <K extends keyof AdminEditableOrderItem>(
    index: number,
    field: K,
    value: AdminEditableOrderItem[K]
  ) => {
    setDraftItems((prev) => prev.map((it, idx) => (idx === index ? { ...it, [field]: value } : it)));
  };

  const handlePickCatalogProduct = (index: number, optionKey: string) => {
    if (!optionKey) return;
    const picked = catalogOptions.find((p) => buildCatalogOptionValue(p) === optionKey);
    if (!picked) return;
    const variantSuffix = picked.brandName && picked.packagingNote ? ` (${picked.packagingNote})` : '';
    const noteParts: string[] = [];
    if (picked.brandName && picked.brandName !== picked.group) noteParts.push(picked.brandName);
    const tex = getProductTexture(picked);
    if (picked.group) noteParts.push(picked.group);
    if (tex && tex !== picked.group) noteParts.push(tex);
    setDraftItems((prev) =>
      prev.map((it, idx) =>
        idx === index
          ? {
              ...it,
              productName: `${picked.code} - ${picked.name}${variantSuffix}`,
              textureNote: noteParts.join(' · ') || it.textureNote,
              unitPrice: picked.price || it.unitPrice,
            }
          : it
      )
    );
  };

  const handleAddItemRow = () => {
    const first = draftItems[0];
    setDraftItems((prev) => [
      ...prev,
      {
        productName: '',
        textureNote: '',
        qty: 1,
        unitPrice: 0,
        paid: first?.paid ?? true,
        ordered: false,
        shipped: false,
        arrived: false,
        cancelled: false,
        refunded: false,
        shopNote: '',
      },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (draftItems.length <= 1) return;
    setDraftItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveOrder = async () => {
    if (!adminToken || !selectedOrder) return;
    if (!editSupported) {
      onNotify('Cần copy & Deploy lại Mã Apps Script mới nhất để bật lưu chỉnh sửa trực tiếp.');
      return;
    }
    const invalidRow = draftItems.find((it) => !it.productName.trim());
    if (invalidRow) {
      setErrorMsg('Mỗi dòng sản phẩm đều cần có Tên sản phẩm (hoặc xoá dòng trống).');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      const result = await updateAdminOrderViaApi(adminToken, {
        sheetTab: selectedOrder.sheetTab,
        startRow: selectedOrder.startRow,
        originalRowCount: selectedOrder.rowCount,
        orderCode: selectedOrder.orderCode,
        expectedCustomerLabel: selectedOrder.customerLabel,
        trackedId: selectedOrder.trackedId || selectedOrder.id,
        originalFirstItem: selectedOrder.originalFirstItem || selectedOrder.items[0]?.productName || '',
        totalAmountOverride: useManualTotal ? parsePriceInput(manualTotalOverride) : null,
        shopNote: draftShopNote.trim(),
        vaultNote: draftVaultNote.trim(),
        items: draftItems.map((it) => ({
          ...it,
          productName: it.productName.trim(),
          textureNote: it.textureNote.trim(),
          qty: Math.max(1, Math.min(999, Math.round(Number(it.qty) || 1))),
          unitPrice: Math.max(0, Math.round(Number(it.unitPrice) || 0)),
          shopNote: it.shopNote.trim(),
        })),
        gasUrl,
      });

      if (result.storageMode) setStorageMode(result.storageMode);
      if (result.orders.length > 0) {
        setOrders(result.orders);
      } else if (result.order) {
        const savedOrder = result.order;
        setOrders((prev) =>
          prev.map((o) =>
            o.id === selectedOrder.id
              ? {
                  ...o,
                  ...savedOrder,
                  id: o.id,
                  billUrl: o.billUrl || savedOrder.billUrl,
                  hasOverlay: true,
                }
              : o
          )
        );
      }
      if (result.availableTabs.length > 0) setAvailableTabs(result.availableTabs);
      if (result.order) {
        loadDraftFromOrder({
          ...selectedOrder,
          ...result.order,
          id: result.orders.length > 0 ? result.order.id : selectedOrder.id,
        });
      }
      onOrderUpdated?.();
      onNotify(result.message);
    } catch (err) {
      if (isAdminUnauthorizedError(err)) {
        onSessionExpired?.();
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu chỉnh sửa đơn hàng.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-testid="admin-orders-panel" className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#F5CBD8]">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold text-[#3B2118]">
            Sửa đơn &amp; Ghi chú shop (đồng bộ Sheet + KhoAdmin)
          </h3>
          <p className="text-xs text-[#7A554A] mt-0.5">
            Đổi sản phẩm khi hết hàng, tích huỷ/hoàn tiền (tự trừ tổng SL &amp; tổng tiền), ghi chú cho khách (cột P) và note nội bộ (KhoAdmin).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="admin-orders-tab-select" className="sr-only">
            Chọn tab đơn hàng
          </label>
          <select
            id="admin-orders-tab-select"
            data-testid="admin-orders-tab-select"
            value={selectedTab}
            onChange={(e) => {
              setSelectedOrderId(null);
              setSelectedTab(e.target.value);
            }}
            className="min-h-[38px] px-3 py-1.5 text-xs font-bold text-[#3B2118] bg-[#FFF8FA] border border-[#F3D2DC] rounded-xl focus:outline-none focus:border-[#D43F6B]"
          >
            {tabOptions.map((tab) => (
              <option key={tab} value={tab}>
                Tab: {tab}
              </option>
            ))}
          </select>

          <button
            type="button"
            data-testid="admin-orders-refresh-btn"
            disabled={loading}
            onClick={() => void fetchOrders(selectedTab)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#5C3B31] bg-[#FFF8FA] hover:bg-[#FFEFF4] border border-[#F3D2DC] rounded-xl disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Tải lại</span>
          </button>
        </div>
      </div>

      {/* Storage mode / upgrade notice */}
      {noticeMsg && (storageMode === 'redis_overlay' || storageMode === 'local_overlay' || !editSupported) && (
        <div
          role="status"
          data-testid="admin-orders-upgrade-notice"
          className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            storageMode === 'redis_overlay'
              ? 'border-[#BFE6D0] bg-[#EEF9F3] text-[#145C39]'
              : 'border-[#F2DC9B] bg-[#FFF9E8] text-[#6B4A1E]'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                storageMode === 'redis_overlay' ? 'text-[#18804E]' : 'text-[#B57B22]'
              }`}
              aria-hidden="true"
            />
            <p className="leading-relaxed">{noticeMsg}</p>
          </div>
          {onOpenScriptTab && (
            <button
              type="button"
              onClick={onOpenScriptTab}
              className="min-h-[36px] px-3 py-1.5 text-xs font-bold text-[#3B2118] bg-white hover:bg-[#FFF3CC] border border-[#E6C775] rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mở Mã Apps Script
            </button>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-[#F5B5C9] bg-[#FFF0F5] px-3.5 py-2.5 text-xs font-semibold text-[#A62B50]"
        >
          {errorMsg}
        </div>
      )}

      {/* Master-Detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Order List */}
        <div
          className={`lg:col-span-5 space-y-2.5 ${
            selectedOrder ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#A4796E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="admin-orders-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên khách, SĐT, mã BT..., tên món..."
              className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs bg-[#FFF8FA] border border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#D43F6B]"
            />
          </div>

          {loading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-20 rounded-2xl bg-[#FFF8FA] border border-[#F5CBD8] animate-pulse" />
              ))}
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#F0C8D6] bg-[#FFF8FA] p-6 text-center text-xs text-[#7A554A]">
              Không tìm thấy đơn nào trong tab <strong>{selectedTab}</strong>.
            </div>
          ) : (
            <div className="space-y-2 max-h-[58dvh] overflow-y-auto pr-1">
              {filteredOrders.map((order) => {
                const isSelected = order.id === selectedOrderId;
                const badge = getOrderBadge(order);
                return (
                  <button
                    key={order.id}
                    type="button"
                    data-testid="admin-order-list-item"
                    onClick={() => loadDraftFromOrder(order)}
                    className={`w-full text-left p-3 rounded-2xl border-2 transition-all cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-[#FFEFF4] border-[#D43F6B]'
                        : 'bg-white border-[#F5CBD8] hover:bg-[#FFF8FA]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#3B2118] truncate">
                          {order.customerName}
                          {order.phoneLast3 && (
                            <span className="ml-1.5 font-mono text-xs text-[#D43F6B]">
                              ***{order.phoneLast3}
                            </span>
                          )}
                        </p>
                        {order.orderCode && (
                          <p className="font-mono text-[11px] text-[#8A635A]">{order.orderCode}</p>
                        )}
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-bold border rounded-lg shrink-0 ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6A483E] tabular-nums">
                      <span>
                        SL hiệu lực: <strong>{order.totalActiveQty}</strong>
                        {order.excludedQty > 0 && (
                          <span className="text-[#B91C1C]"> (trừ {order.excludedQty} huỷ/hoàn)</span>
                        )}
                      </span>
                      <span className="font-mono font-bold text-[#3B2118]">
                        {formatVnd(order.excludedQty > 0 ? order.totalActiveAmount : order.totalAmount || order.totalActiveAmount)}
                      </span>
                    </div>

                    {(order.shopNote || order.vaultNote || order.hasOverlay) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {order.hasOverlay && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-[#EEF9F3] border border-[#BFE6D0] text-[#14653E]">
                            <span>Đã sửa trên web</span>
                          </span>
                        )}
                        {order.shopNote && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-[#FFF9E8] border border-[#F2DC9B] text-[#8A5A12] max-w-full truncate">
                            <MessageSquareText className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{order.shopNote}</span>
                          </span>
                        )}
                        {order.vaultNote && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-[#F3E8FF] border border-[#D8B4FE] text-[#6B21A8]">
                            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Có note nội bộ</span>
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Order Editor */}
        <div
          className={`lg:col-span-7 ${
            selectedOrder ? 'block' : 'hidden lg:block'
          }`}
        >
          {!selectedOrder ? (
            <div className="rounded-2xl border border-dashed border-[#F0C8D6] bg-[#FFF8FA] p-10 text-center space-y-1.5">
              <MessageSquareText className="w-7 h-7 text-[#D43F6B] mx-auto opacity-80" aria-hidden="true" />
              <p className="text-sm font-bold text-[#3B2118]">Chọn 1 đơn bên trái để sửa hoặc ghi chú</p>
              <p className="text-xs text-[#7A554A]">
                Hỗ trợ đổi sản phẩm từ danh mục, tích huỷ/hoàn tiền, sửa cột P Ghi chú shop và note nội bộ trong KhoAdmin.
              </p>
            </div>
          ) : (
            <div
              data-testid="admin-order-editor"
              className="rounded-2xl border-2 border-[#F5CBD8] bg-white p-4 space-y-4"
            >
              {/* Mobile back to list */}
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="lg:hidden inline-flex items-center gap-1 text-xs font-bold text-[#D43F6B] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Quay lại danh sách đơn</span>
              </button>

              {/* Editor Header */}
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-dashed border-[#F5CBD8]">
                <div className="min-w-0 space-y-0.5">
                  <h4 className="font-display text-base font-bold text-[#3B2118] break-words">
                    {selectedOrder.customerLabel}
                  </h4>
                  <p className="text-[11px] text-[#7A554A] font-mono tabular-nums">
                    Tab: {selectedOrder.sheetTab}
                    {selectedOrder.startRow > 0 ? ` · Dòng #${selectedOrder.startRow}` : ''}
                    {selectedOrder.orderCode ? ` · ${selectedOrder.orderCode}` : ''}
                  </p>
                </div>
                {selectedOrder.billUrl && (
                  <a
                    href={selectedOrder.billUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-[#D43F6B] bg-[#FFEFF4] border border-[#F5C5D4] rounded-xl hover:bg-[#FFE0EA]"
                  >
                    <span>Xem bill gốc</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>

              {/* Items List Editor */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#8A635A]">
                    Sản phẩm trong đơn ({draftItems.length} dòng)
                  </span>
                  <button
                    type="button"
                    data-testid="admin-order-add-item-btn"
                    disabled={!editSupported}
                    onClick={handleAddItemRow}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-[#145C39] bg-[#EEF9F3] hover:bg-[#DFF3E8] border border-[#BFE6D0] rounded-xl disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Thêm món đổi/thêm</span>
                  </button>
                </div>

                {draftItems.map((item, idx) => {
                  const isExcluded = item.cancelled || item.refunded;
                  return (
                    <div
                      key={`${selectedOrder.id}-item-${idx}`}
                      data-testid="admin-order-item-row"
                      className={`rounded-2xl border p-3 space-y-2.5 ${
                        isExcluded
                          ? 'bg-[#FEF2F2]/60 border-[#FECACA]'
                          : 'bg-[#FFF8FA] border-[#F3D2DC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-bold text-[#8A635A]">Dòng {idx + 1}</span>
                          {isExcluded && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FEE2E2] text-[#B91C1C] rounded-md">
                              Không cộng tổng
                            </span>
                          )}
                        </div>
                        {draftItems.length > 1 && (
                          <button
                            type="button"
                            disabled={!editSupported}
                            onClick={() => handleRemoveItemRow(idx)}
                            aria-label={`Xoá dòng ${idx + 1}`}
                            className="p-1 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-lg disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {/* Quick swap picker */}
                      <div>
                        <select
                          aria-label={`Chọn nhanh sản phẩm thay thế cho dòng ${idx + 1}`}
                          disabled={!editSupported}
                          defaultValue=""
                          onChange={(e) => {
                            handlePickCatalogProduct(idx, e.target.value);
                            e.currentTarget.value = '';
                          }}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#F3D2DC] rounded-xl text-[#5C3B31] focus:outline-none focus:border-[#D43F6B]"
                        >
                          <option value="">⇄ Chọn nhanh món đổi từ danh mục...</option>
                          {catalogOptions.map((p) => {
                            const optKey = buildCatalogOptionValue(p);
                            return (
                              <option key={optKey} value={optKey}>
                                [{p.brandName || 'SP'}] {p.code} - {p.name} ({formatVnd(p.price)})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <div className="sm:col-span-6">
                          <label className="block text-[10px] font-bold text-[#7A554A] mb-0.5">
                            Tên sản phẩm (cột B)
                          </label>
                          <input
                            type="text"
                            disabled={!editSupported}
                            value={item.productName}
                            onChange={(e) => handleUpdateItemField(idx, 'productName', e.target.value)}
                            placeholder="VD: D05 - Tên sản phẩm"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#D43F6B]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-[#7A554A] mb-0.5">
                            SL (cột D)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={999}
                            disabled={!editSupported}
                            value={item.qty}
                            onChange={(e) =>
                              handleUpdateItemField(
                                idx,
                                'qty',
                                Math.max(1, Math.min(999, Math.round(Number(e.target.value) || 1)))
                              )
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#D43F6B]"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className="block text-[10px] font-bold text-[#7A554A] mb-0.5">
                            Giá ord (cột E)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            disabled={!editSupported}
                            value={item.unitPrice}
                            onChange={(e) =>
                              handleUpdateItemField(idx, 'unitPrice', Math.max(0, Math.round(Number(e.target.value) || 0)))
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#D43F6B]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-[#7A554A] mb-0.5">
                          Ghi chú chất (cột C)
                        </label>
                        <input
                          type="text"
                          disabled={!editSupported}
                          value={item.textureNote}
                          onChange={(e) => handleUpdateItemField(idx, 'textureNote', e.target.value)}
                          placeholder="VD: DODO · Chọn chất: Kem mềm"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#D43F6B]"
                        />
                      </div>

                      {/* Status checkboxes */}
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {(
                          [
                            ['paid', 'Đã CK', 'bg-[#FFEFF4] border-[#F5C5D4] text-[#C22F5B]'],
                            ['ordered', 'Đã đặt', 'bg-[#FFF8E6] border-[#F4DB9A] text-[#8A5A12]'],
                            ['shipped', 'Hãng chuyển', 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'],
                            ['arrived', 'Về kho', 'bg-[#EEF9F3] border-[#BFE6D0] text-[#14653E]'],
                            ['cancelled', 'Đã huỷ', 'bg-[#FEE2E2] border-[#FCA5A5] text-[#B91C1C]'],
                            ['refunded', 'Đã hoàn tiền', 'bg-[#E5E7EB] border-[#9CA3AF] text-[#374151]'],
                          ] as const
                        ).map(([key, label, activeCls]) => {
                          const checked = Boolean(item[key]);
                          return (
                            <label
                              key={key}
                              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold border rounded-lg cursor-pointer select-none ${
                                checked ? activeCls : 'bg-white border-[#ECE0DA] text-[#8A635A]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={!editSupported}
                                checked={checked}
                                onChange={(e) => handleUpdateItemField(idx, key, e.target.checked)}
                                className="accent-[#D43F6B] w-3.5 h-3.5"
                              />
                              <span>{label}</span>
                            </label>
                          );
                        })}
                      </div>

                      {idx > 0 && (
                        <div>
                          <label className="block text-[10px] font-bold text-[#7A554A] mb-0.5">
                            Ghi chú riêng cho dòng này (tuỳ chọn · cột P dòng {idx + 1})
                          </label>
                          <input
                            type="text"
                            disabled={!editSupported}
                            value={item.shopNote}
                            onChange={(e) => handleUpdateItemField(idx, 'shopNote', e.target.value)}
                            placeholder="VD: Đổi từ món cũ hết hàng"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#D43F6B]"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Computed Totals Summary */}
              <div className="rounded-2xl bg-[#FFF8FA] border border-[#F3D2DC] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#5C3B31]">
                    SL hiệu lực: <strong className="font-mono text-[#D43F6B]">{draftTotals.activeQty}</strong> món
                    {draftTotals.excludedQty > 0 && (
                      <span className="ml-1.5 text-[#B91C1C]">
                        (đã trừ {draftTotals.excludedQty} huỷ/hoàn)
                      </span>
                    )}
                  </span>
                  <span className="font-bold text-[#5C3B31]">
                    Tổng tiền tự tính:{' '}
                    <strong className="font-mono text-[#145C39]">{formatVnd(draftTotals.activeAmount)}</strong>
                  </span>
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6A483E] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!editSupported}
                    checked={useManualTotal}
                    onChange={(e) => {
                      setUseManualTotal(e.target.checked);
                      if (e.target.checked && !manualTotalOverride) {
                        setManualTotalOverride(String(draftTotals.activeAmount));
                      }
                    }}
                    className="accent-[#D43F6B]"
                  />
                  <span>Ghi đè số tiền cột F thủ công (ví dụ khi chênh lệch cọc/bù tiền)</span>
                </label>
                {useManualTotal && (
                  <input
                    type="text"
                    disabled={!editSupported}
                    value={manualTotalOverride}
                    onChange={(e) => setManualTotalOverride(e.target.value)}
                    placeholder="VD: 250000"
                    className="w-full sm:w-48 px-2.5 py-1.5 text-xs font-mono bg-white border border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#D43F6B]"
                  />
                )}
              </div>

              {/* Public Shop Note (Col P) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="admin-shop-note-input" className="text-xs font-bold text-[#8A5A12] inline-flex items-center gap-1.5">
                    <MessageSquareText className="w-4 h-4 text-[#B57B22]" aria-hidden="true" />
                    <span>Ghi chú shop (khách nhìn thấy trên thẻ đơn · cột P)</span>
                  </label>
                  <span className="font-mono text-[10px] text-[#8A635A]">{draftShopNote.length}/400</span>
                </div>
                <textarea
                  id="admin-shop-note-input"
                  data-testid="admin-shop-note-input"
                  rows={3}
                  maxLength={400}
                  disabled={!editSupported}
                  value={draftShopNote}
                  onChange={(e) => setDraftShopNote(e.target.value)}
                  placeholder="VD: D02 hết hàng, shop đã đổi sang D05 (Kem mềm) theo yêu cầu khách."
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF5] border-2 border-[#F2DC9B] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#D43F6B]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {SHOP_NOTE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      disabled={!editSupported}
                      onClick={() =>
                        setDraftShopNote((prev) =>
                          prev.trim() ? `${prev.trim()}\n${tpl}`.slice(0, 400) : tpl
                        )
                      }
                      className="px-2 py-1 text-[10px] font-semibold text-[#6B4A1E] bg-[#FFF9E8] hover:bg-[#FFF0C4] border border-[#F2DC9B] rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      + {tpl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Private Internal Note (KhoAdmin) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="admin-vault-note-input" className="text-xs font-bold text-[#6B21A8] inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Note nội bộ (chỉ Admin xem · đồng bộ KhoAdmin)</span>
                  </label>
                  <span className="font-mono text-[10px] text-[#8A635A]">{draftVaultNote.length}/1500</span>
                </div>
                <textarea
                  id="admin-vault-note-input"
                  data-testid="admin-vault-note-input"
                  rows={2}
                  maxLength={1500}
                  disabled={!editSupported}
                  value={draftVaultNote}
                  onChange={(e) => setDraftVaultNote(e.target.value)}
                  placeholder="Ghi chú riêng cho chủ shop (VD: STK hoàn tiền, đã thu thêm chênh lệch...)"
                  className="w-full px-3 py-2 text-xs bg-[#FAF5FF] border border-[#E9D5FF] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#9333EA]"
                />
              </div>

              {/* Save Action */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-dashed border-[#F5CBD8]">
                <button
                  type="button"
                  data-testid="admin-order-save-btn"
                  disabled={!editSupported || saving}
                  onClick={() => void handleSaveOrder()}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
                >
                  {saving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Đang lưu &amp; đồng bộ...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {storageMode === 'redis_overlay' || storageMode === 'local_overlay'
                          ? 'Lưu thay đổi (Web + KhoAdmin)'
                          : 'Lưu & đồng bộ Sheet + KhoAdmin'}
                      </span>
                    </>
                  )}
                </button>
              </div>
              {editSupported && (
                <p className="text-[11px] text-[#7A554A] flex items-center gap-1 justify-end">
                  <Check className="w-3.5 h-3.5 text-[#14653E]" aria-hidden="true" />
                  <span>Cột N (Hình Bill) &amp; cột O (Link Drive) được giữ nguyên an toàn.</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
