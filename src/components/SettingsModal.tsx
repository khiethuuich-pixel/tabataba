import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Database,
  ExternalLink,
  FileText,
  RefreshCw,
  RotateCcw,
  Settings2,
  X,
} from 'lucide-react';
import {
  AI_CHI_YU_YUAN_NIE_CATALOG,
  BURI_APPS_SCRIPT_CODE,
  BURI_RULE_DECK,
  VIETNAM_BANKS,
} from '../data/catalog';
import type { ProductItem, RulePage, ShopSettings, SubmittedOrder } from '../types/order';
import { formatVnd, parseCatalogImport } from '../utils/orderLogic';

interface SettingsModalProps {
  open: boolean;
  settings: ShopSettings;
  ruleDeck: RulePage[];
  productsCount: number;
  orderHistory: SubmittedOrder[];
  onClose: () => void;
  onSaveSettings: (next: ShopSettings) => void;
  onSaveRuleDeck: (next: RulePage[]) => void;
  onReplaceCatalog: (items: ProductItem[], newBatchLabel?: string) => void;
  onNotify: (message: string) => void;
}

type ModalTab = 'connection' | 'rules' | 'catalog' | 'script';

export function SettingsModal({
  open,
  settings,
  ruleDeck,
  productsCount,
  orderHistory,
  onClose,
  onSaveSettings,
  onSaveRuleDeck,
  onReplaceCatalog,
  onNotify,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('connection');
  const [draft, setDraft] = useState<ShopSettings>(settings);
  const [draftRules, setDraftRules] = useState<RulePage[]>(ruleDeck);
  const [editingRuleIdx, setEditingRuleIdx] = useState(0);
  const [importText, setImportText] = useState('');
  const [importBatchName, setImportBatchName] = useState('');
  const [importError, setImportError] = useState('');
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  if (!open) return null;

  const sheetOpenUrl = draft.sheetId
    ? `https://docs.google.com/spreadsheets/d/${draft.sheetId.trim()}/edit`
    : '';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
    onNotify('Đã lưu cấu hình Buri Tabadi & Google Sheet.');
    onClose();
  };

  const handleFetchCatalogFromSheet = async () => {
    setImportError('');
    setSyncingSheet(true);
    try {
      if (draft.gasUrl.trim()) {
        const res = await fetch(draft.gasUrl.trim());
        const data = await res.json();
        if (data && Array.isArray(data.products) && data.products.length > 0) {
          onReplaceCatalog(data.products, draft.sheetTab || 'Google Sheet');
          onNotify(`Đã tải ${data.products.length} mẫu từ Google Apps Script.`);
          return;
        }
        setImportError(data?.message || 'Tab SanPham trên Apps Script chưa có sản phẩm mở bán.');
        return;
      }

      if (draft.sheetId.trim()) {
        const csvUrl = `https://docs.google.com/spreadsheets/d/${draft.sheetId.trim()}/gviz/tq?tqx=out:csv&sheet=SanPham`;
        const res = await fetch(csvUrl);
        if (!res.ok) throw new Error('Không thể đọc tab SanPham');
        const csvText = await res.text();
        const parsed = parseCatalogImport(csvText, draft.sheetTab || 'SanPham');
        if (parsed.length > 0) {
          onReplaceCatalog(parsed, draft.sheetTab || 'Google Sheet');
          onNotify(`Đã tải ${parsed.length} mẫu từ tab SanPham của Google Sheet.`);
          return;
        }
        setImportError('Không tìm thấy dữ liệu hợp lệ trong tab SanPham (cần có tab tên SanPham công khai).');
      }
    } catch {
      setImportError(
        'Không thể tải tự động từ Google Sheet. Hãy đảm bảo bạn đã tạo tab SanPham hoặc dán link Apps Script (/exec).'
      );
    } finally {
      setSyncingSheet(false);
    }
  };

  const handleManualImport = () => {
    setImportError('');
    try {
      const parsed = parseCatalogImport(importText, importBatchName.trim() || 'Đợt mới');
      if (parsed.length === 0) {
        setImportError('Không đọc được mẫu nào. Hãy dán đúng định dạng CSV (Mã, Tên, Nhóm, Gram, Giá) hoặc JSON.');
        return;
      }
      onReplaceCatalog(parsed, importBatchName.trim() || draft.batchLabel);
      setImportText('');
      onNotify(`Đã nạp ${parsed.length} mẫu mới vào trang đặt hàng.`);
    } catch {
      setImportError('Dữ liệu JSON không hợp lệ. Vui lòng kiểm tra lại cú pháp.');
    }
  };

  const handleResetDefaultCatalog = () => {
    onReplaceCatalog(AI_CHI_YU_YUAN_NIE_CATALOG, 'Ai Chi Yu Yuan Nie');
    setDraft((prev) => ({ ...prev, batchLabel: 'Ai Chi Yu Yuan Nie', sheetTab: 'Ai Chi Yu Yuan Nie' }));
    onNotify('Đã khôi phục đầy đủ 58 mẫu Ai Chi Yu Yuan Nie.');
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(BURI_APPS_SCRIPT_CODE);
      setCopiedScript(true);
      onNotify('Đã copy toàn bộ mã Google Apps Script.');
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      onNotify('Không thể copy tự động, hãy chọn và copy đoạn mã.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1B18]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt Shop và Google Sheet"
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-white border border-[#EAE5DF] rounded-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#EAE5DF] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1F1B18]">
              Cài đặt Buri Tabadi & Google Sheet
            </h2>
            <p className="text-xs text-[#665E58]">
              Kết nối file Buri Tabadi - Order, cấu hình VietQR, phân trang động và đổi danh mục hãng
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#5C544E] hover:bg-[#F4F1EC] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="px-6 pt-3 border-b border-[#EAE5DF] flex items-center gap-6 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('connection')}
            className={`pb-3 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'connection'
                ? 'border-[#B83B5E] text-[#B83B5E]'
                : 'border-transparent text-[#5C544E] hover:text-[#1F1B18]'
            }`}
          >
            <Settings2 className="w-4 h-4" aria-hidden="true" />
            <span>Sheet & VietQR</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`pb-3 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'rules'
                ? 'border-[#B83B5E] text-[#B83B5E]'
                : 'border-transparent text-[#5C544E] hover:text-[#1F1B18]'
            }`}
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Sửa nội dung Lưu ý</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`pb-3 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'catalog'
                ? 'border-[#B83B5E] text-[#B83B5E]'
                : 'border-transparent text-[#5C544E] hover:text-[#1F1B18]'
            }`}
          >
            <Database className="w-4 h-4" aria-hidden="true" />
            <span>Danh mục ({productsCount} mẫu)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('script')}
            className={`pb-3 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'script'
                ? 'border-[#B83B5E] text-[#B83B5E]'
                : 'border-transparent text-[#5C544E] hover:text-[#1F1B18]'
            }`}
          >
            <Code2 className="w-4 h-4" aria-hidden="true" />
            <span>Mã Apps Script</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'connection' && (
            <form id="settings-form" onSubmit={handleSave} className="space-y-6">
              {/* Google Sheet Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#1F1B18]">1. Kết nối Google Sheet</h3>
                  {sheetOpenUrl && (
                    <a
                      href={sheetOpenUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#B83B5E] hover:underline"
                    >
                      <span>Mở Buri Tabadi - Order</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="cfg-batch" className="block text-xs font-medium text-[#4F4742] mb-1">
                      Tên hãng / đợt mở bán
                    </label>
                    <input
                      id="cfg-batch"
                      type="text"
                      value={draft.batchLabel}
                      onChange={(e) => setDraft({ ...draft, batchLabel: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-tab" className="block text-xs font-medium text-[#4F4742] mb-1">
                      Tên tab nhận đơn trên Sheet
                    </label>
                    <input
                      id="cfg-tab"
                      type="text"
                      value={draft.sheetTab}
                      onChange={(e) => setDraft({ ...draft, sheetTab: e.target.value })}
                      placeholder="VD: Ai Chi Yu Yuan Nie hoặc Pangyaya đợt 2"
                      className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="cfg-gas" className="block text-xs font-medium text-[#4F4742] mb-1">
                    Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec)
                  </label>
                  <input
                    id="cfg-gas"
                    type="url"
                    value={draft.gasUrl}
                    onChange={(e) => setDraft({ ...draft, gasUrl: e.target.value })}
                    placeholder="Dán link Web App sau khi Deploy từ tab Mã Apps Script"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                  />
                </div>
              </div>

              {/* VietQR Bank Info */}
              <div className="pt-5 border-t border-[#EFEBE6] space-y-4">
                <h3 className="text-sm font-semibold text-[#1F1B18]">2. Tài khoản nhận tiền VietQR</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="cfg-bank" className="block text-xs font-medium text-[#4F4742] mb-1">
                      Ngân hàng
                    </label>
                    <select
                      id="cfg-bank"
                      value={draft.bankId}
                      onChange={(e) => setDraft({ ...draft, bankId: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                    >
                      {VIETNAM_BANKS.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cfg-stk" className="block text-xs font-medium text-[#4F4742] mb-1">
                      Số tài khoản
                    </label>
                    <input
                      id="cfg-stk"
                      type="text"
                      value={draft.bankAccount}
                      onChange={(e) => setDraft({ ...draft, bankAccount: e.target.value })}
                      className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                    />
                  </div>

                  <div>
                    <label htmlFor="cfg-holder" className="block text-xs font-medium text-[#4F4742] mb-1">
                      Chủ tài khoản (không dấu)
                    </label>
                    <input
                      id="cfg-holder"
                      type="text"
                      value={draft.bankHolder}
                      onChange={(e) => setDraft({ ...draft, bankHolder: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                    />
                  </div>
                </div>
              </div>

              {/* Pagination & Fee Config */}
              <div className="pt-5 border-t border-[#EFEBE6] space-y-4">
                <h3 className="text-sm font-semibold text-[#1F1B18]">3. Phân trang động & Phí cân</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="cfg-pagesize" className="block text-xs font-medium text-[#4F4742] mb-1">
                      Số mẫu tối đa mỗi trang (nhóm ít mẫu tự gom 1 trang)
                    </label>
                    <select
                      id="cfg-pagesize"
                      value={draft.pageSize}
                      onChange={(e) => setDraft({ ...draft, pageSize: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                    >
                      <option value={8}>8 mẫu / trang</option>
                      <option value={12}>12 mẫu / trang (Khuyên dùng)</option>
                      <option value={16}>16 mẫu / trang</option>
                      <option value={24}>24 mẫu / trang</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cfg-fee" className="block text-xs font-medium text-[#4F4742] mb-1">
                      Phí cân hiển thị tham khảo (₫/kg)
                    </label>
                    <input
                      id="cfg-fee"
                      type="number"
                      min={0}
                      step={1000}
                      value={draft.weightFeePerKg}
                      onChange={(e) =>
                        setDraft({ ...draft, weightFeePerKg: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                    />
                  </div>
                </div>
              </div>

              {/* Local Order History Preview */}
              {orderHistory.length > 0 && (
                <div className="pt-5 border-t border-[#EFEBE6] space-y-2.5">
                  <h3 className="text-sm font-semibold text-[#1F1B18]">
                    Đơn đã xác nhận trên máy này ({orderHistory.length})
                  </h3>
                  <div className="divide-y divide-[#F0ECE7] border border-[#EAE5DF] rounded-xl overflow-hidden">
                    {orderHistory.slice(0, 5).map((ord) => (
                      <div key={ord.orderCode} className="px-4 py-2.5 bg-[#FAF9F7] flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-[#B83B5E]">{ord.orderCode}</span>
                          <span className="mx-1.5 text-[#C7BEB6]">·</span>
                          <span className="font-medium text-[#1F1B18]">{ord.customer.name}</span>
                          <span className="mx-1.5 text-[#C7BEB6]">·</span>
                          <span className="text-[#665E58]">{ord.summary.totalQty} món</span>
                        </div>
                        <span className="font-mono tabular-nums font-semibold text-[#157F4D] shrink-0">
                          {formatVnd(ord.paidAmount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          )}

          {activeTab === 'rules' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 bg-[#F2EEE9] rounded-lg">
                  {draftRules.map((pg, i) => (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => setEditingRuleIdx(i)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        editingRuleIdx === i
                          ? 'bg-white text-[#1F1B18] shadow-xs'
                          : 'text-[#5C544E] hover:text-[#1F1B18]'
                      }`}
                    >
                      {pg.tabLabel}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDraftRules(BURI_RULE_DECK);
                    onSaveRuleDeck(BURI_RULE_DECK);
                    onNotify('Đã khôi phục nội dung lưu ý mặc định của Buri Tabadi.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#5C544E] bg-[#F4F1EC] hover:bg-[#EAE5DF] rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mặc định</span>
                </button>
              </div>

              {draftRules[editingRuleIdx] && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4F4742] mb-1">Tiêu đề trang</label>
                      <input
                        type="text"
                        value={draftRules[editingRuleIdx].title}
                        onChange={(e) => {
                          const next = draftRules.map((p, idx) =>
                            idx === editingRuleIdx ? { ...p, title: e.target.value } : p
                          );
                          setDraftRules(next);
                        }}
                        className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4F4742] mb-1">Dòng mô tả ngắn</label>
                      <input
                        type="text"
                        value={draftRules[editingRuleIdx].subtitle}
                        onChange={(e) => {
                          const next = draftRules.map((p, idx) =>
                            idx === editingRuleIdx ? { ...p, subtitle: e.target.value } : p
                          );
                          setDraftRules(next);
                        }}
                        className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    {draftRules[editingRuleIdx].items.map((item, itemIdx) => (
                      <div key={itemIdx} className="p-3.5 rounded-xl bg-[#FAF9F7] border border-[#EAE5DF] space-y-2">
                        <input
                          type="text"
                          aria-label={`Tiêu đề mục ${itemIdx + 1}`}
                          value={item.heading}
                          onChange={(e) => {
                            const next = draftRules.map((p, pIdx) =>
                              pIdx === editingRuleIdx
                                ? {
                                    ...p,
                                    items: p.items.map((it, j) =>
                                      j === itemIdx ? { ...it, heading: e.target.value } : it
                                    ),
                                  }
                                : p
                            );
                            setDraftRules(next);
                          }}
                          className="w-full px-3 py-1.5 text-xs sm:text-sm font-semibold bg-white border border-[#E2DCD5] rounded-lg focus:outline-none focus:border-[#B83B5E]"
                        />
                        <textarea
                          rows={2}
                          aria-label={`Nội dung mục ${itemIdx + 1}`}
                          value={item.text}
                          onChange={(e) => {
                            const next = draftRules.map((p, pIdx) =>
                              pIdx === editingRuleIdx
                                ? {
                                    ...p,
                                    items: p.items.map((it, j) =>
                                      j === itemIdx ? { ...it, text: e.target.value } : it
                                    ),
                                  }
                                : p
                            );
                            setDraftRules(next);
                          }}
                          className="w-full px-3 py-1.5 text-xs sm:text-sm bg-white border border-[#E2DCD5] rounded-lg focus:outline-none focus:border-[#B83B5E]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'catalog' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#FAF9F7] border border-[#EAE5DF]">
                <div>
                  <p className="text-sm font-semibold text-[#1F1B18]">
                    Đồng bộ trực tiếp từ tab SanPham trên Google Sheet
                  </p>
                  <p className="text-xs text-[#665E58] mt-0.5">
                    Lấy danh sách mới nhất từ Google Apps Script hoặc tab SanPham công khai.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={syncingSheet}
                  onClick={handleFetchCatalogFromSheet}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1F1B18] hover:bg-[#36302B] disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${syncingSheet ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{syncingSheet ? 'Đang tải...' : 'Tải từ Sheet'}</span>
                </button>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#1F1B18]">
                  Hoặc nạp nhanh danh mục hãng khác (CSV / JSON)
                </h3>
                <p className="text-xs text-[#665E58]">
                  Mỗi dòng CSV theo thứ tự: <code className="font-mono bg-[#F4F1EC] px-1.5 py-0.5 rounded">Mã, Tên sản phẩm, Nhóm, Gram, Giá VND, Ghi chú chất, Link ảnh</code>
                </p>

                <input
                  type="text"
                  value={importBatchName}
                  onChange={(e) => setImportBatchName(e.target.value)}
                  placeholder="Tên hãng / đợt mới (VD: Pangyaya đợt 2)"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                />

                <textarea
                  rows={5}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={`PYY-01, Khoai lang cắn dở, Pangyaya đợt 2, 180, 157000, Bùn kẹo bông\nPYY-02, Bánh gừng, Pangyaya đợt 2, 150, 148000, Kem nếp sữa`}
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg focus:outline-none focus:bg-white focus:border-[#B83B5E]"
                />

                {importError && (
                  <p role="alert" className="text-xs text-[#B91C1C]">
                    {importError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleResetDefaultCatalog}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#5C544E] bg-[#F4F1EC] hover:bg-[#EAE5DF] rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Khôi phục 58 mẫu Ai Chi Yu Yuan Nie</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleManualImport}
                    className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#B83B5E] hover:bg-[#9E2E4E] rounded-lg cursor-pointer"
                  >
                    Nạp danh mục này
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'script' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#1F1B18]">
                    Mã Google Apps Script chuẩn 13 cột cho Buri Tabadi - Order
                  </h3>
                  <p className="text-xs text-[#665E58] mt-0.5">
                    Gồm API đọc sản phẩm, chặn đơn chưa chuyển đủ 100%, và webhook SePay / Casso tự động.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1F1B18] hover:bg-[#36302B] rounded-lg cursor-pointer"
                >
                  {copiedScript ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Đã copy</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Apps Script</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="p-4 rounded-xl bg-[#1F1B18] text-[#EDE7E1] text-[11px] font-mono leading-relaxed overflow-x-auto max-h-80">
                <code>{BURI_APPS_SCRIPT_CODE}</code>
              </pre>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-[#EAE5DF] bg-[#FAF9F7] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#5C544E] hover:text-[#1F1B18] rounded-lg cursor-pointer"
          >
            Đóng
          </button>
          {activeTab === 'connection' && (
            <button
              type="submit"
              form="settings-form"
              className="px-5 py-2 text-sm font-semibold text-white bg-[#B83B5E] hover:bg-[#9E2E4E] rounded-lg transition-colors cursor-pointer"
            >
              Lưu cài đặt
            </button>
          )}
          {activeTab === 'rules' && (
            <button
              type="button"
              onClick={() => {
                onSaveRuleDeck(draftRules);
                onNotify('Đã cập nhật nội dung lưu ý Trang 1.');
                onClose();
              }}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#B83B5E] hover:bg-[#9E2E4E] rounded-lg transition-colors cursor-pointer"
            >
              Lưu nội dung lưu ý
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
