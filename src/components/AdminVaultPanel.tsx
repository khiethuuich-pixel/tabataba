import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import type { CreateVaultItemPayload, VaultStorageMode } from '../api/adminApi';
import { fetchAdminVaultImageBlobUrl } from '../api/adminApi';
import type { AdminVaultCategory, AdminVaultItem, AdminVaultStatus } from '../types/order';
import { formatVnd } from '../utils/orderLogic';

interface AdminVaultPanelProps {
  items: AdminVaultItem[];
  loading: boolean;
  saving: boolean;
  adminToken: string | null;
  gasUrl: string;
  storageMode: VaultStorageMode;
  cloudMessage: string;
  onOpenAppsScriptTab: () => void;
  onRefresh: () => Promise<void>;
  onCreateItem: (payload: CreateVaultItemPayload) => Promise<boolean>;
  onUpdateItem: (itemId: string, patch: Partial<CreateVaultItemPayload>) => Promise<boolean>;
  onDeleteItem: (itemId: string) => Promise<boolean>;
  onNotify: (message: string) => void;
}

const CATEGORY_LABELS: Record<AdminVaultCategory, string> = {
  order_bill: 'Bill khách CK',
  admin_note: 'Thông tin riêng',
  supplier_doc: 'Chứng từ hãng',
};

const STATUS_LABELS: Record<AdminVaultStatus, string> = {
  pending: 'Chờ đối soát',
  verified: 'Đã khớp tiền',
  ordered: 'Đã đặt hãng',
  delivered: 'Đã giao hàng',
};

const STATUS_STYLES: Record<AdminVaultStatus, string> = {
  pending: 'bg-[#FFF8E6] text-[#9A5B00] border-[#F6D799]',
  verified: 'bg-[#EEF9F3] text-[#145C39] border-[#BFE6D0]',
  ordered: 'bg-[#F0F5FF] text-[#1E40AF] border-[#C7D8FF]',
  delivered: 'bg-[#F3F4F6] text-[#374151] border-[#D1D5DB]',
};

function formatDateTimeVi(epochMs: number): string {
  if (!epochMs) return '';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(epochMs));
  } catch {
    return '';
  }
}

function compressVaultImage(
  file: File
): Promise<{ previewUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Tệp ảnh trống.'));
        return;
      }
      const img = new Image();
      img.onerror = () => {
        const idx = dataUrl.indexOf(',');
        resolve({
          previewUrl: dataUrl,
          base64: idx >= 0 ? dataUrl.slice(idx + 1) : '',
          mimeType: file.type || 'image/jpeg',
        });
      };
      img.onload = () => {
        const maxSide = 1280;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxSide || h > maxSide) {
          const ratio = Math.min(maxSide / w, maxSide / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const idx = dataUrl.indexOf(',');
          resolve({
            previewUrl: dataUrl,
            base64: idx >= 0 ? dataUrl.slice(idx + 1) : '',
            mimeType: file.type || 'image/jpeg',
          });
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        const idx = compressed.indexOf(',');
        resolve({
          previewUrl: compressed,
          base64: idx >= 0 ? compressed.slice(idx + 1) : '',
          mimeType: 'image/jpeg',
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function VaultSecureImage({
  item,
  adminToken,
  gasUrl,
  onZoom,
}: {
  item: AdminVaultItem;
  adminToken: string | null;
  gasUrl: string;
  onZoom: (src: string, title: string) => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadingBlob, setLoadingBlob] = useState<boolean>(Boolean(item.hasServerImage && adminToken));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setFailed(false);

    if (item.hasServerImage && adminToken) {
      setLoadingBlob(true);
      void fetchAdminVaultImageBlobUrl(adminToken, item.itemId, gasUrl).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
        if (url) setFailed(false);
        setLoadingBlob(false);
      });
    } else {
      setBlobUrl(null);
      setLoadingBlob(false);
    }

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [item.itemId, item.hasServerImage, adminToken, gasUrl]);

  if (loadingBlob && !blobUrl) {
    return (
      <div className="w-24 h-28 sm:w-28 sm:h-32 shrink-0 rounded-2xl border border-[#F5CBD8] bg-[#FFF8FA] flex flex-col items-center justify-center gap-1.5 text-[#A67F74] text-[11px] text-center p-2">
        <RefreshCw className="w-4 h-4 animate-spin text-[#D43F6B]" aria-hidden="true" />
        <span>Đang tải ảnh...</span>
      </div>
    );
  }

  const resolvedSrc = blobUrl || (item.imageUrl.startsWith('https://') ? item.imageUrl : '');
  if (!resolvedSrc || failed) {
    return (
      <div className="w-24 h-28 sm:w-28 sm:h-32 shrink-0 rounded-2xl border border-dashed border-[#F0C8D6] bg-[#FFF8FA] flex flex-col items-center justify-center gap-1 text-[#A67F74] text-[11px] text-center p-2">
        <ImageIcon className="w-5 h-5 opacity-60" aria-hidden="true" />
        <span>Không có ảnh</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onZoom(resolvedSrc, item.title)}
      className="group relative w-24 h-28 sm:w-28 sm:h-32 shrink-0 rounded-2xl overflow-hidden border-2 border-[#F5CBD8] bg-[#FFF8FA] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#D43F6B]"
      aria-label={`Phóng to ảnh ${item.title}`}
    >
      <img
        src={resolvedSrc}
        alt={item.title}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
      />
      <span className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-lg bg-[#3B2118]/75 text-white flex items-center justify-center opacity-90 group-hover:opacity-100">
        <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
      </span>
    </button>
  );
}

export function AdminVaultPanel({
  items,
  loading,
  saving,
  adminToken,
  gasUrl,
  storageMode,
  cloudMessage,
  onOpenAppsScriptTab,
  onRefresh,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
  onNotify,
}: AdminVaultPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AdminVaultCategory>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  // New vault entry draft state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AdminVaultCategory>('admin_note');
  const [status, setStatus] = useState<AdminVaultStatus>('verified');
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [orderCode, setOrderCode] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadPreview, setUploadPreview] = useState('');
  const [uploadBase64, setUploadBase64] = useState('');
  const [uploadMime, setUploadMime] = useState('image/jpeg');
  const [formError, setFormError] = useState('');

  // Inline note editing & delete confirm
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteDraft, setEditingNoteDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.customerName,
        item.customerContact,
        item.orderCode,
        item.txRef,
        item.itemsSummary,
        item.note,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, searchQuery, categoryFilter]);

  const handleSelectImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    try {
      const compressed = await compressVaultImage(file);
      setUploadPreview(compressed.previewUrl);
      setUploadBase64(compressed.base64);
      setUploadMime(compressed.mimeType);
    } catch {
      setFormError('Không thể xử lý tệp ảnh đã chọn. Vui lòng thử ảnh JPG/PNG khác.');
    }
  };

  const resetAddForm = () => {
    setTitle('');
    setCategory('admin_note');
    setStatus('verified');
    setCustomerName('');
    setCustomerContact('');
    setOrderCode('');
    setAmountInput('');
    setNote('');
    setImageUrlInput('');
    setUploadPreview('');
    setUploadBase64('');
    setUploadMime('image/jpeg');
    setFormError('');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Vui lòng nhập tiêu đề mục lưu trữ.');
      return;
    }
    const cleanAmount = Number(amountInput.replace(/[^\d]/g, '') || 0);
    const trimmedUrl = imageUrlInput.trim();
    if (trimmedUrl && !trimmedUrl.startsWith('https://')) {
      setFormError('Link ảnh/Drive phải bắt đầu bằng https://');
      return;
    }

    const ok = await onCreateItem({
      title: trimmedTitle,
      category,
      status,
      customerName: customerName.trim(),
      customerContact: customerContact.trim(),
      orderCode: orderCode.trim(),
      amountVnd: Number.isFinite(cleanAmount) ? cleanAmount : 0,
      note: note.trim(),
      imageUrl: trimmedUrl.includes('drive.google.com') ? '' : trimmedUrl,
      billDriveUrl: trimmedUrl.includes('drive.google.com') ? trimmedUrl : '',
      ...(uploadBase64 ? { imageBase64: uploadBase64, imageMimeType: uploadMime } : {}),
    });
    if (ok) {
      resetAddForm();
      setShowAddForm(false);
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Đã copy ${label}.`);
    } catch {
      onNotify(`Không thể copy tự động ${label}.`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Private Admin Banner */}
      <div className="rounded-2xl border-2 border-[#F5CBD8] bg-[#FFF8FA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-[#3B2118] inline-flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-[#D43F6B] shrink-0" aria-hidden="true" />
            <span>Kho lưu hình ảnh &amp; thông tin riêng của Admin ({items.length})</span>
          </h3>
          <p className="text-xs text-[#7A554A]">
            Chỉ hiển thị sau khi đăng nhập Admin. Mọi bill chuyển khoản khách gửi hợp lệ sẽ tự lưu vào đây, và bạn có thể tự tải thêm hình ảnh / ghi chú nội bộ.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void onRefresh()}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#5C3B31] bg-white hover:bg-[#FFEFF4] border border-[#F3D2DC] rounded-xl disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Đồng bộ</span>
          </button>
          <button
            type="button"
            data-testid="vault-toggle-add-btn"
            onClick={() => {
              setShowAddForm((prev) => !prev);
              setFormError('');
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_2px_0_#9E2448] rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{showAddForm ? 'Đóng khung thêm' : 'Thêm hình & thông tin'}</span>
          </button>
        </div>
      </div>

      {/* Permanent Cloud Persistence Indicator */}
      {storageMode === 'google_cloud' ? (
        <div
          data-testid="vault-cloud-connected"
          className="rounded-xl border border-[#BFE6D0] bg-[#EEF9F3] px-3.5 py-2.5 text-xs text-[#145C39] font-semibold"
        >
          Đã kết nối lưu trữ vĩnh viễn trên Google Sheet (tab KhoAdmin) &amp; Google Drive — mọi bill và thông tin khách luôn được giữ nguyên mỗi lần Admin đăng nhập.
        </div>
      ) : (
        <div
          data-testid="vault-cloud-upgrade-banner"
          className="rounded-xl border border-[#F6D799] bg-[#FFF8E6] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#7C4A00]"
        >
          <p className="leading-relaxed">
            <strong>{storageMode === 'key_mismatch' ? 'Cần cập nhật khóa Kho Admin: ' : 'Chưa bật lưu vĩnh viễn trên Vercel: '}</strong>
            {cloudMessage ||
              'Hãy copy Mã Apps Script v4 mới nhất trong tab "Mã Apps Script" và bấm Deploy → New version để toàn bộ bill & thông tin khách lưu vĩnh viễn trên Google Sheet + Drive.'}
          </p>
          <button
            type="button"
            onClick={onOpenAppsScriptTab}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-[#9A5B00] hover:bg-[#7C4A00] text-white font-bold text-xs cursor-pointer"
          >
            Mở Mã Apps Script v4
          </button>
        </div>
      )}

      {/* Add New Vault Item Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateSubmit}
          data-testid="vault-add-form"
          className="rounded-2xl border-2 border-[#F47A9A] bg-white p-4 sm:p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#3B2118]">Lưu mới hình ảnh &amp; thông tin vào kho</h4>
            <button
              type="button"
              onClick={() => {
                resetAddForm();
                setShowAddForm(false);
              }}
              className="text-xs font-bold text-[#7A554A] hover:text-[#3B2118] cursor-pointer"
            >
              Hủy
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="vault-title" className="block text-xs font-bold text-[#5C3B31] mb-1">
                Tiêu đề / Tên mục *
              </label>
              <input
                id="vault-title"
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Bill cọc hãng Khoai Môn đợt 2 / Thông tin khách VIP..."
                className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
              />
            </div>

            <div>
              <label htmlFor="vault-category" className="block text-xs font-bold text-[#5C3B31] mb-1">
                Phân loại
              </label>
              <select
                id="vault-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AdminVaultCategory)}
                className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
              >
                <option value="admin_note">Thông tin riêng</option>
                <option value="order_bill">Bill khách CK</option>
                <option value="supplier_doc">Chứng từ hãng</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="vault-cust-name" className="block text-xs font-bold text-[#5C3B31] mb-1">
                Tên khách / Đối tác
              </label>
              <input
                id="vault-cust-name"
                type="text"
                maxLength={120}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Tùy chọn"
                className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
              />
            </div>
            <div>
              <label htmlFor="vault-cust-phone" className="block text-xs font-bold text-[#5C3B31] mb-1">
                SĐT / Zalo
              </label>
              <input
                id="vault-cust-phone"
                type="text"
                maxLength={120}
                value={customerContact}
                onChange={(e) => setCustomerContact(e.target.value)}
                placeholder="Tùy chọn"
                className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
              />
            </div>
            <div>
              <label htmlFor="vault-order-code" className="block text-xs font-bold text-[#5C3B31] mb-1">
                Mã đơn / Mã CK
              </label>
              <input
                id="vault-order-code"
                type="text"
                maxLength={48}
                value={orderCode}
                onChange={(e) => setOrderCode(e.target.value)}
                placeholder="VD: BT1912-..."
                className="w-full px-3 py-2 text-sm font-mono bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
              />
            </div>
            <div>
              <label htmlFor="vault-amount" className="block text-xs font-bold text-[#5C3B31] mb-1">
                Số tiền (VNĐ)
              </label>
              <input
                id="vault-amount"
                type="text"
                inputMode="numeric"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="VD: 250000"
                className="w-full px-3 py-2 text-sm font-mono bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5C3B31] mb-1">
                Tải hình ảnh từ máy (JPG / PNG / WEBP)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleSelectImageFile(e)}
                className="sr-only"
                aria-label="Chọn hình ảnh tải lên kho Admin"
              />
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#D43F6B] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] rounded-xl cursor-pointer"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>{uploadPreview ? 'Đổi ảnh khác' : 'Chọn ảnh từ thiết bị'}</span>
                </button>
                {uploadPreview && (
                  <div className="flex items-center gap-2">
                    <img
                      src={uploadPreview}
                      alt="Ảnh xem trước"
                      className="w-10 h-10 rounded-lg object-cover border border-[#F5CBD8]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setUploadPreview('');
                        setUploadBase64('');
                      }}
                      className="text-xs font-bold text-[#C82838] hover:underline cursor-pointer"
                    >
                      Bỏ ảnh
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="vault-img-url" className="block text-xs font-bold text-[#5C3B31] mb-1">
                Hoặc dán link ảnh / link Google Drive (https://)
              </label>
              <input
                id="vault-img-url"
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full px-3 py-2 text-sm font-mono bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <label htmlFor="vault-note" className="block text-xs font-bold text-[#5C3B31] mb-1">
                Thông tin chi tiết / Ghi chú riêng
              </label>
              <textarea
                id="vault-note"
                rows={2}
                maxLength={1500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú nội bộ, địa chỉ giao hàng, thông tin đối chiếu..."
                className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
              />
            </div>
            <div>
              <label htmlFor="vault-status" className="block text-xs font-bold text-[#5C3B31] mb-1">
                Trạng thái
              </label>
              <select
                id="vault-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AdminVaultStatus)}
                className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
              >
                <option value="verified">Đã khớp tiền</option>
                <option value="pending">Chờ đối soát</option>
                <option value="ordered">Đã đặt hãng</option>
                <option value="delivered">Đã giao hàng</option>
              </select>
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs font-semibold text-[#C82838]">
              {formError}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              data-testid="vault-save-btn"
              className="min-h-[42px] px-5 py-2 text-xs sm:text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_2px_0_#9E2448] disabled:opacity-50 rounded-xl cursor-pointer"
            >
              {saving ? 'Đang lưu...' : 'Lưu vào kho Admin'}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: `Tất cả (${items.length})` },
              {
                id: 'order_bill',
                label: `Bill khách CK (${items.filter((i) => i.category === 'order_bill').length})`,
              },
              {
                id: 'admin_note',
                label: `Thông tin riêng (${items.filter((i) => i.category === 'admin_note').length})`,
              },
              {
                id: 'supplier_doc',
                label: `Chứng từ hãng (${items.filter((i) => i.category === 'supplier_doc').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer border ${
                categoryFilter === tab.id
                  ? 'bg-[#3B2118] text-white border-[#3B2118]'
                  : 'bg-[#FFF8FA] text-[#5C3B31] border-[#F3D2DC] hover:bg-[#FFEFF4]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64 shrink-0">
          <Search
            className="w-4 h-4 text-[#825B50] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tên khách, SĐT, mã đơn..."
            aria-label="Tìm trong kho lưu trữ Admin"
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
          />
        </div>
      </div>

      {/* Vault List */}
      {loading && items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#F5CBD8] bg-[#FFF8FA] p-8 text-center text-xs sm:text-sm text-[#7A554A]">
          Đang tải kho lưu trữ Admin...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#F5CBD8] bg-[#FFF8FA] p-8 text-center space-y-1">
          <p className="text-sm font-bold text-[#3B2118]">Chưa có mục lưu trữ nào phù hợp</p>
          <p className="text-xs text-[#7A554A]">
            Khi khách đặt đơn và xác thực bill thành công, thông tin &amp; hình ảnh bill sẽ tự động xuất hiện tại đây — hoặc bạn có thể bấm &ldquo;Thêm hình &amp; thông tin&rdquo; ở trên.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredItems.map((item) => (
            <article
              key={item.itemId}
              data-testid="vault-item-card"
              className="rounded-2xl border-2 border-[#F5CBD8] bg-white p-3.5 sm:p-4 flex gap-3.5 items-start"
            >
              <VaultSecureImage
                item={item}
                adminToken={adminToken}
                gasUrl={gasUrl}
                onZoom={(src, titleText) => setLightbox({ src, title: titleText })}
              />

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold text-[#825B50]">
                      {CATEGORY_LABELS[item.category]}
                      {item.createdAtMs ? ` · ${formatDateTimeVi(item.createdAtMs)}` : ''}
                    </span>
                    <h4 className="text-sm font-bold text-[#3B2118] break-words leading-snug">
                      {item.title}
                    </h4>
                  </div>

                  <select
                    aria-label={`Trạng thái ${item.title}`}
                    value={item.status}
                    disabled={saving}
                    onChange={(e) =>
                      void onUpdateItem(item.itemId, { status: e.target.value as AdminVaultStatus })
                    }
                    className={`text-[11px] font-bold px-2 py-1 rounded-lg border shrink-0 cursor-pointer ${STATUS_STYLES[item.status]}`}
                  >
                    {(Object.keys(STATUS_LABELS) as AdminVaultStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Key Info Grid */}
                <div className="text-xs text-[#5C3B31] space-y-1">
                  {(item.customerName || item.customerContact) && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {item.customerName && <strong className="text-[#3B2118]">{item.customerName}</strong>}
                      {item.customerContact && (
                        <button
                          type="button"
                          onClick={() => void handleCopyText(item.customerContact, 'SĐT khách')}
                          className="inline-flex items-center gap-1 font-mono text-[#D43F6B] hover:underline cursor-pointer"
                        >
                          <span>{item.customerContact}</span>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}

                  {(item.orderCode || item.amountVnd > 0) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {item.orderCode && (
                        <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded-md bg-[#FFF5F8] border border-[#F5CBD8] text-[#D43F6B]">
                          {item.orderCode}
                        </span>
                      )}
                      {item.amountVnd > 0 && (
                        <span className="font-mono font-bold text-[#145C39] tabular-nums">
                          {formatVnd(item.amountVnd)}
                        </span>
                      )}
                    </div>
                  )}

                  {item.itemsSummary && (
                    <p className="text-[11px] text-[#5C3B31] bg-[#FFF8FA] border border-[#FCE6EE] rounded-xl px-2.5 py-1.5 whitespace-pre-line line-clamp-4">
                      {item.itemsSummary}
                    </p>
                  )}

                  {editingNoteId === item.itemId ? (
                    <div className="space-y-1.5 pt-1">
                      <textarea
                        rows={2}
                        maxLength={1500}
                        value={editingNoteDraft}
                        onChange={(e) => setEditingNoteDraft(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#FFF8FA] border border-[#F47A9A] rounded-lg text-[#3B2118] focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            const ok = await onUpdateItem(item.itemId, {
                              note: editingNoteDraft.trim(),
                            });
                            if (ok) setEditingNoteId(null);
                          }}
                          className="px-2.5 py-1 text-[11px] font-bold text-white bg-[#D43F6B] rounded-lg cursor-pointer"
                        >
                          Lưu ghi chú
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingNoteId(null)}
                          className="px-2 py-1 text-[11px] font-bold text-[#7A554A] cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[11px] text-[#7A554A] break-words">
                        {item.note ? `Ghi chú: ${item.note}` : 'Chưa có ghi chú riêng'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(item.itemId);
                          setEditingNoteDraft(item.note || '');
                        }}
                        className="text-[11px] font-bold text-[#D43F6B] hover:underline shrink-0 cursor-pointer"
                      >
                        Sửa
                      </button>
                    </div>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="pt-1.5 border-t border-dashed border-[#FCE6EE] flex flex-wrap items-center justify-between gap-2">
                  {item.billDriveUrl ? (
                    <a
                      href={item.billDriveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D43F6B] hover:underline"
                    >
                      <span>Mở ảnh gốc Drive</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <span />
                  )}

                  {confirmDeleteId === item.itemId ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          await onDeleteItem(item.itemId);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 text-[11px] font-bold text-white bg-[#C82838] rounded-lg cursor-pointer"
                      >
                        Xác nhận xóa
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 text-[11px] font-bold text-[#7A554A] cursor-pointer"
                      >
                        Thôi
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.itemId)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A6F64] hover:text-[#C82838] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lightbox Image Zoom Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[60] bg-[#1F120E]/85 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Xem ảnh phóng to ${lightbox.title}`}
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-3xl max-h-[88dvh] bg-white rounded-3xl p-3 border-2 border-[#F5CBD8] shadow-2xl flex flex-col gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-2">
              <p className="text-xs sm:text-sm font-bold text-[#3B2118] truncate">{lightbox.title}</p>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Đóng ảnh phóng to"
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-[#5C3B31] hover:bg-[#FFEFF4] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <img
              src={lightbox.src}
              alt={lightbox.title}
              referrerPolicy="no-referrer"
              className="max-h-[75dvh] w-auto max-w-full object-contain rounded-2xl bg-[#FFF8FA]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
