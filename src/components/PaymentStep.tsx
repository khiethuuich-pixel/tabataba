import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Lock,
  PackageSearch,
  RefreshCw,
  Send,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { BURI_LOGO_IMAGE, BURI_PAYMENT_QR_IMAGE, VIETNAM_BANKS } from '../data/catalog';
import type {
  CartSummary,
  CustomerInfo,
  ShopSettings,
  SubmittedOrder,
} from '../types/order';
import {
  buildVietQrEmvPayload,
  evaluatePaymentGate,
  formatOrderRowsForSheet,
  formatProductWeightLabel,
  formatVnd,
  formatWeight,
} from '../utils/orderLogic';

interface PaymentStepProps {
  orderCode: string;
  customer: CustomerInfo;
  cartSummary: CartSummary;
  settings: ShopSettings;
  submittedOrder: SubmittedOrder | null;
  unavailableItems?: Array<{
    cartKey: string;
    productCode: string;
    productName: string;
    brandName: string;
    reason: 'hidden' | 'scheduled_upcoming' | 'expired';
  }>;
  isStoreClosed?: boolean;
  onBackToCatalog: () => void;
  onBackToInfo: () => void;
  onOpenSettings: () => void;
  onOpenOrderTracking?: () => void;
  onOrderConfirmed: (order: SubmittedOrder) => void;
  onStartNewOrder: () => void;
  onNotify: (message: string) => void;
}

export function PaymentStep({
  orderCode,
  customer,
  cartSummary,
  settings,
  submittedOrder,
  unavailableItems = [],
  isStoreClosed = false,
  onBackToCatalog,
  onBackToInfo,
  onOpenSettings,
  onOpenOrderTracking,
  onOrderConfirmed,
  onStartNewOrder,
  onNotify,
}: PaymentStepProps) {
  const [transactionRef, setTransactionRef] = useState('');
  const [billFileName, setBillFileName] = useState('');
  const [billPreviewUrl, setBillPreviewUrl] = useState('');
  const [billImageBase64, setBillImageBase64] = useState('');
  const [billThumbBase64, setBillThumbBase64] = useState('');
  const [billMimeType, setBillMimeType] = useState('image/jpeg');
  const [billAiChecking, setBillAiChecking] = useState(false);
  const [billAiVerified, setBillAiVerified] = useState(false);
  const [billAiAmount, setBillAiAmount] = useState(0);
  const [billAiMessage, setBillAiMessage] = useState('');
  const [paymentProofToken, setPaymentProofToken] = useState('');

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  void onOpenSettings;

  // Invalidate any previously verified proof if order code or subtotal changes
  useEffect(() => {
    setTransactionRef('');
    setBillFileName('');
    setBillPreviewUrl('');
    setBillAiVerified(false);
    setBillAiAmount(0);
    setBillAiMessage('');
    setBillImageBase64('');
    setBillThumbBase64('');
    setBillMimeType('image/jpeg');
    setPaymentProofToken('');
    setSubmitError('');
  }, [orderCode, cartSummary.subtotalVnd]);

  const bankName =
    VIETNAM_BANKS.find((b) => b.id === settings.bankId)?.name || settings.bankId;
  const emvPayload = buildVietQrEmvPayload(settings, cartSummary.subtotalVnd, orderCode);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(emvPayload, {
      width: 360,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [emvPayload]);

  const gateResult = evaluatePaymentGate({
    mode: 'strict_manual',
    orderTotal: cartSummary.subtotalVnd,
    hasBillFile: Boolean(billFileName),
    billAiChecking,
    billAiVerified,
    billAiAmount,
    billAiMessage,
    hasProofToken: Boolean(paymentProofToken),
  });

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onNotify(`Đã copy ${label}`);
    } catch {
      onNotify(`Không thể tự copy ${label}, vui lòng chọn thủ công.`);
    }
  };

  const handleDownloadQrImage = async () => {
    if (!qrDataUrl) return;
    const triggerDownload = (href: string) => {
      const link = document.createElement('a');
      link.href = href;
      link.download = `BuriTabadi-QR-${orderCode}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    try {
      const loadImg = (src: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        });

      const [posterImg, qrImg] = await Promise.all([
        loadImg(BURI_PAYMENT_QR_IMAGE),
        loadImg(qrDataUrl),
      ]);

      const canvas = document.createElement('canvas');
      canvas.width = posterImg.naturalWidth || 900;
      canvas.height = posterImg.naturalHeight || 1125;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        triggerDownload(qrDataUrl);
      } else {
        ctx.drawImage(posterImg, 0, 0, canvas.width, canvas.height);
        const boxX = canvas.width * 0.164;
        const boxY = canvas.height * 0.341;
        const boxW = canvas.width * 0.672;
        const boxH = canvas.height * 0.393;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        const pad = Math.min(boxW, boxH) * 0.04;
        const qrSide = Math.min(boxW - pad * 2, boxH - pad * 2);
        const qrX = boxX + (boxW - qrSide) / 2;
        const qrY = boxY + (boxH - qrSide) / 2;
        ctx.drawImage(qrImg, qrX, qrY, qrSide, qrSide);
        triggerDownload(canvas.toDataURL('image/png'));
      }
      onNotify('Đã tải ảnh mã QR! Mở app ngân hàng rồi chọn quét QR từ thư viện ảnh nha.');
    } catch {
      triggerDownload(qrDataUrl);
      onNotify('Đã tải ảnh mã QR vào thiết bị của bạn.');
    }
  };

  const compressImageForBillVerify = (
    file: File
  ): Promise<{ previewUrl: string; base64: string; thumbBase64: string; mimeType: string }> =>
    new Promise((resolve, reject) => {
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
          const commaIdx = dataUrl.indexOf(',');
          resolve({
            previewUrl: dataUrl,
            base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '',
            thumbBase64: '',
            mimeType: file.type || 'image/jpeg',
          });
        };
        img.onload = () => {
          const naturalW = img.naturalWidth || img.width;
          const naturalH = img.naturalHeight || img.height;
          const renderJpeg = (maxSide: number, quality: number): string => {
            let w = naturalW;
            let h = naturalH;
            if (w > maxSide || h > maxSide) {
              const ratio = Math.min(maxSide / w, maxSide / h);
              w = Math.max(1, Math.round(w * ratio));
              h = Math.max(1, Math.round(h * ratio));
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) return '';
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            return canvas.toDataURL('image/jpeg', quality);
          };

          const compressedUrl = renderJpeg(1280, 0.85);
          if (!compressedUrl) {
            const commaIdx = dataUrl.indexOf(',');
            resolve({
              previewUrl: dataUrl,
              base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '',
              thumbBase64: '',
              mimeType: file.type || 'image/jpeg',
            });
            return;
          }
          const thumbUrl = renderJpeg(320, 0.72);
          const commaIdx = compressedUrl.indexOf(',');
          const thumbCommaIdx = thumbUrl.indexOf(',');
          resolve({
            previewUrl: compressedUrl,
            base64: commaIdx >= 0 ? compressedUrl.slice(commaIdx + 1) : '',
            thumbBase64: thumbCommaIdx >= 0 ? thumbUrl.slice(thumbCommaIdx + 1) : '',
            mimeType: 'image/jpeg',
          });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });

  const handleBillFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBillFileName(file.name);
    setBillAiVerified(false);
    setBillAiAmount(0);
    setBillAiMessage('');
    setPaymentProofToken('');
    setSubmitError('');
    setBillAiChecking(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30_000);
    try {
      const { previewUrl, base64, thumbBase64, mimeType } = await compressImageForBillVerify(file);
      setBillPreviewUrl(previewUrl);
      setBillImageBase64(base64);
      setBillThumbBase64(thumbBase64);
      setBillMimeType(mimeType);

      const res = await fetch('/api/payments/verify-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          orderCode,
          expectedAmount: cartSummary.subtotalVnd,
          bankAccount: settings.bankAccount,
          bankHolder: settings.bankHolder,
          mimeType,
          imageBase64: base64,
        }),
      });

      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!data) {
        setBillAiVerified(false);
        setBillAiMessage(
          res.status === 504 || res.status === 408
            ? 'Hệ thống AI kiểm tra bill đang phản hồi chậm. Vui lòng thử tải lại ảnh bill sau ít giây (mã đơn của bạn vẫn được giữ nguyên).'
            : 'Không thể kết nối máy chủ kiểm tra bill lúc này. Vui lòng thử lại.'
        );
        return;
      }

      const verified = data.verified === true && typeof data.paymentProofToken === 'string' && data.paymentProofToken.length > 10;
      const amount = Math.max(0, Math.round(Number(data.verifiedAmount || 0)));
      const msg = String(
        data.message ||
          (verified
            ? 'Đã xác thực ảnh bill chuyển khoản thành công.'
            : 'Ảnh tải lên không phải bill chuyển khoản hợp lệ.')
      );

      setBillAiVerified(verified);
      setBillAiAmount(amount);
      setBillAiMessage(msg);
      if (verified) {
        setPaymentProofToken(String(data.paymentProofToken));
        if (typeof data.txRef === 'string' && data.txRef.trim()) {
          setTransactionRef(data.txRef.trim());
        }
        onNotify('Bill hợp lệ! Cổng gửi đơn vào Google Sheet đã mở.');
      } else {
        setPaymentProofToken('');
      }
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      setBillAiVerified(false);
      setPaymentProofToken('');
      setBillAiMessage(
        isTimeout
          ? 'Hệ thống AI kiểm tra bill đang phản hồi chậm. Vui lòng thử tải lại ảnh bill sau ít giây (mã đơn và giỏ hàng vẫn được giữ nguyên).'
          : 'Không thể đọc ảnh bill lúc này. Vui lòng chụp lại màn hình bill rõ nét hơn.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      setBillAiChecking(false);
    }
  };

  const handleRemoveBill = () => {
    setBillFileName('');
    setBillPreviewUrl('');
    setBillImageBase64('');
    setBillThumbBase64('');
    setBillMimeType('image/jpeg');
    setBillAiVerified(false);
    setBillAiAmount(0);
    setBillAiMessage('');
    setPaymentProofToken('');
    setSubmitError('');
  };

  const hasUnavailableItems = unavailableItems.length > 0;
  const checkoutBlocked = isStoreClosed || hasUnavailableItems;
  const unavailableBrandsText = Array.from(new Set(unavailableItems.map((i) => i.brandName))).join(', ');
  const checkoutBlockedMessage = isStoreClosed
    ? 'Cửa hàng hiện đã đóng nhận order nên không thể gửi đơn mới.'
    : unavailableItems[0]?.reason === 'scheduled_upcoming'
      ? `Hãng ${unavailableBrandsText} chưa đến giờ mở nhận order. Vui lòng quay lại giỏ và bỏ sản phẩm của hãng này.`
      : unavailableItems[0]?.reason === 'hidden'
        ? `Hãng ${unavailableBrandsText} hiện chưa mở nhận order. Vui lòng quay lại giỏ và bỏ sản phẩm của hãng này.`
        : `Hãng ${unavailableBrandsText} đã đóng nhận order. Vui lòng quay lại giỏ và bỏ sản phẩm của hãng này.`;

  const handleSubmitOrder = async () => {
    setSubmitError('');

    if (checkoutBlocked) {
      setSubmitError(checkoutBlockedMessage);
      return;
    }

    if (!gateResult.unlocked || !paymentProofToken) {
      setSubmitError('Đơn hàng chưa vượt qua bước xác thực ảnh bill chuyển khoản hợp lệ.');
      return;
    }

    setSubmitting(true);
    const draftOrder: SubmittedOrder = {
      orderCode,
      submittedAt: new Date().toISOString(),
      customer,
      summary: cartSummary,
      paidAmount: gateResult.paidAmount,
      transactionRef: transactionRef.trim() || `VERIFIED-${orderCode}`,
      paymentMode: 'strict_manual',
      sheetSynced: false,
      syncNote: '',
    };

    const sheetRows = formatOrderRowsForSheet(draftOrder);

    if (settings.gasUrl.trim()) {
      try {
        const gasUrl = settings.gasUrl.trim();
        const payload = {
          daThanhToanDu: true,
          order_code: draftOrder.orderCode,
          sheet_tab: settings.sheetTab,
          customer_name: customer.name,
          customer_contact: customer.contact,
          customer_note: customer.note,
          order_subtotal: cartSummary.subtotalVnd,
          paid_amount: draftOrder.paidAmount,
          tx_ref: draftOrder.transactionRef,
          total_qty: cartSummary.totalQty,
          total_gram: cartSummary.totalWeightGram,
          sheet_rows: sheetRows,
          rows: sheetRows,
        };

        const proxyRes = await fetch('/api/orders/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gasUrl,
            payload,
            paymentProofToken,
            ...(billImageBase64
              ? {
                  billImage: {
                    base64: billImageBase64,
                    thumbnailBase64: billThumbBase64 || undefined,
                    mimeType: billMimeType,
                  },
                }
              : {}),
          }),
        });

        const proxyJson = (await proxyRes.json().catch(() => null)) as Record<string, unknown> | null;
        const syncedOk = proxyRes.ok && proxyJson?.ok === true;
        const serverMsg = String(
          proxyJson?.message ||
            `Đã ghi ${sheetRows.length} dòng đơn hàng vào tab "${settings.sheetTab}" trên Google Sheet.`
        );
        const syncedBillUrl =
          typeof proxyJson?.bill_url === 'string' && proxyJson.bill_url.startsWith('https://')
            ? proxyJson.bill_url
            : undefined;

        if (!syncedOk) {
          setSubmitError(serverMsg || 'Google Sheet từ chối ghi đơn do chưa đạt điều kiện thanh toán.');
          setSubmitting(false);
          return;
        }

        onOrderConfirmed({
          ...draftOrder,
          sheetSynced: true,
          syncNote: serverMsg,
          billUrl: syncedBillUrl,
        });
      } catch {
        setSubmitError(
          'Gửi tới Google Apps Script thất bại do mạng hoặc cấu hình Web App. Vui lòng thử bấm gửi lại sau vài giây.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // No GAS URL configured yet
    onOrderConfirmed({
      ...draftOrder,
      sheetSynced: false,
      syncNote:
        'Đơn đã vượt qua cổng kiểm tra đủ 100% và lưu vào lịch sử trình duyệt (chưa gắn URL Apps Script trong Cài đặt Admin).',
    });
    setSubmitting(false);
  };

  // ==================== CONFIRMED RECEIPT VIEW ====================
  if (submittedOrder) {
    const sheetRows = formatOrderRowsForSheet(submittedOrder);
    const summaryText = [
      `BURI TABADI — XÁC NHẬN ĐƠN ORDER`,
      `Mã đơn: ${submittedOrder.orderCode}`,
      `Khách: ${submittedOrder.customer.name} (${submittedOrder.customer.contact})`,
      ...submittedOrder.summary.items.map(
        (l) =>
          `- ${l.product.code} ${l.product.name} (${l.selectedTextureDetail || l.selectedTexture || l.product.group}) x${l.qty}: ${formatVnd(l.lineTotal)}`
      ),
      `Tổng SL: ${submittedOrder.summary.totalQty} món (${formatWeight(submittedOrder.summary.totalWeightGram)})`,
      `Tổng tiền hàng: ${formatVnd(submittedOrder.summary.subtotalVnd)}`,
      `Đã chuyển khoản: ${formatVnd(submittedOrder.paidAmount)} (Ref: ${submittedOrder.transactionRef})`,
    ].join('\n');

    return (
      <main className="w-full max-w-3xl mx-auto px-3 sm:px-6 py-6 sm:py-10">
        <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-4 sm:p-8 space-y-6">
          <div className="flex items-start gap-3.5 sm:gap-4 pb-5 sm:pb-6 border-b border-dashed border-[#F5CBD8]">
            <div className="shrink-0 rounded-full p-0.5 bg-white ring-2 ring-[#F89BB4]">
              <img
                src={BURI_LOGO_IMAGE}
                alt="Logo Buri Tabadi"
                referrerPolicy="no-referrer"
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover bg-[#FFE9F0]"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#18804E] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Đã xác nhận chuyển khoản đủ 100%</span>
              </p>
              <h1 className="mt-1 font-display text-xl sm:text-3xl font-bold text-[#9E1F4E] break-words">
                Đặt order thành công · {submittedOrder.orderCode}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[#5C3B31]">{submittedOrder.syncNote}</p>
            </div>
          </div>

          {/* Receipt Customer + Payment Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-2xl bg-[#FFF8FA] border border-[#F5CBD8] space-y-1">
              <p className="text-xs font-bold text-[#825B50]">Người đặt</p>
              <p className="font-bold text-[#3B2118]">{submittedOrder.customer.name}</p>
              <p className="text-xs text-[#5C3B31]">{submittedOrder.customer.contact}</p>
              {submittedOrder.customer.note && (
                <p className="text-xs text-[#7A554A] pt-1">Ghi chú: {submittedOrder.customer.note}</p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#FFF8FA] border border-[#F5CBD8] space-y-1">
              <p className="text-xs font-bold text-[#825B50]">Thanh toán đã xác nhận</p>
              <p className="font-mono tabular-nums font-bold text-[#18804E] text-base">
                {formatVnd(submittedOrder.paidAmount)}
              </p>
              <p className="text-xs font-mono text-[#5C3B31]">Mã tham chiếu: {submittedOrder.transactionRef}</p>
              <p className="text-xs text-[#7A554A]">
                Tab Sheet đích: <strong className="text-[#3B2118]">{settings.sheetTab}</strong> ({sheetRows.length} dòng)
              </p>
              {submittedOrder.billUrl && (
                <a
                  href={submittedOrder.billUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-[#D43F6B] hover:underline"
                >
                  <FileCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Xem ảnh bill đã lưu trên Google Sheet</span>
                </a>
              )}
            </div>
          </div>

          {/* Itemized Receipt */}
          <div>
            <h2 className="text-sm font-bold text-[#3B2118] mb-3">
              Chi tiết đơn hàng ({submittedOrder.summary.totalQty} món
              {submittedOrder.summary.totalWeightGram > 0
                ? ` · ${formatWeight(submittedOrder.summary.totalWeightGram)}`
                : ''})
            </h2>
            <div className="divide-y divide-[#FCE6EE] border-t border-b border-dashed border-[#F5CBD8]">
              {submittedOrder.summary.items.map((line) => {
                const weightLabel = formatProductWeightLabel(line.product);
                return (
                  <div key={line.cartKey} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-bold text-[#3B2118] truncate">
                        {line.product.code} — {line.product.name}
                        {line.product.packagingNote ? ` (${line.product.packagingNote})` : ''}
                      </p>
                      <p className="text-xs text-[#7A554A]">
                        {line.product.brandName || line.product.group}
                        {line.selectedTexture ? ` · Chất: ${line.selectedTextureDetail || line.selectedTexture}` : ''}
                        {weightLabel ? ` · ${weightLabel}` : ''} × {line.qty}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-[#3B2118] shrink-0">
                      {formatVnd(line.lineTotal)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="pt-4 flex items-center justify-between text-sm">
              <span className="text-[#5C3B31] font-semibold">Tổng tiền order (chưa gồm phí cân & ship)</span>
              <span className="font-mono tabular-nums text-lg font-bold text-[#D43F6B]">
                {formatVnd(submittedOrder.summary.subtotalVnd)}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => copyText(summaryText, 'biên lai đơn hàng')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-[#3B2118] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] rounded-2xl transition-colors cursor-pointer"
              >
                <Copy className="w-4 h-4 text-[#D43F6B]" aria-hidden="true" />
                <span>Copy biên lai gửi Buri</span>
              </button>

              {onOpenOrderTracking && (
                <button
                  type="button"
                  onClick={onOpenOrderTracking}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-[#D43F6B] bg-white hover:bg-[#FFF5F8] border border-[#F5C5D4] rounded-2xl transition-colors cursor-pointer"
                >
                  <PackageSearch className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Theo dõi đơn (Tab 5)</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onStartNewOrder}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] rounded-2xl transition-all cursor-pointer"
            >
              <span>Tạo đơn order mới</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  // ==================== CHECKOUT + STRICT PAYMENT GATE ====================
  return (
    <main className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3.5 sm:gap-4 pb-5 sm:pb-6 border-b border-dashed border-[#F5CBD8]">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-semibold text-[#825B50] flex items-center flex-wrap gap-2">
            <span>Bước 4 / 4</span>
            <span aria-hidden="true">·</span>
            <span>
              Mã đơn: <strong className="font-mono text-[#D43F6B] break-all">{orderCode}</strong>
            </span>
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#9E1F4E]">
            Xác nhận đơn và thanh toán
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#5C3B31]">
            Hệ thống chỉ ghi nhận đơn khi kiểm tra đã thanh toán đủ và có bill chuyển khoản đúng giá trị đơn hàng
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToCatalog}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#7A554A] hover:text-[#D43F6B] whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Quay lại chọn mẫu</span>
        </button>
      </div>

      <div className="mt-6 sm:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-start">
        {/* Left Column (5 cols): Order & Customer Summary */}
        <section aria-label="Tóm tắt đơn hàng" className="lg:col-span-5 space-y-5 sm:space-y-6 min-w-0">
          <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-4 sm:p-6 space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3.5 sm:pb-4 border-b border-dashed border-[#F5CBD8]">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#3B2118]">
                Thông tin người nhận
              </h2>
              <button
                type="button"
                onClick={onBackToInfo}
                className="text-xs font-bold text-[#D43F6B] hover:underline shrink-0 cursor-pointer"
              >
                Chỉnh sửa
              </button>
            </div>

            <dl className="space-y-2.5 text-xs sm:text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[#7A554A] shrink-0">Họ và tên (tên Zalo)</dt>
                <dd className="font-bold text-[#3B2118] text-right break-words min-w-0">{customer.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#7A554A] shrink-0">Số điện thoại liên hệ</dt>
                <dd className="font-bold text-[#3B2118] text-right break-all min-w-0">{customer.contact}</dd>
              </div>
            </dl>
          </div>

          <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-dashed border-[#F5CBD8]">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#3B2118]">
                Danh sách sản phẩm đã chọn ({cartSummary.totalQty} món)
              </h2>
              <button
                type="button"
                onClick={onBackToCatalog}
                className="text-xs font-bold text-[#D43F6B] hover:underline shrink-0 cursor-pointer"
              >
                Đổi sản phẩm - Chọn thêm
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-[#FCE6EE] pr-1">
              {cartSummary.items.map((line) => (
                <div key={line.cartKey} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-[#825B50]">
                      {line.product.code} · {line.product.brandName || line.product.group}
                    </p>
                    <p className="text-sm font-bold text-[#3B2118]">
                      {line.product.name}
                      {line.product.packagingNote ? ` (${line.product.packagingNote})` : ''}
                    </p>
                    {line.selectedTexture && (
                      <p className="text-xs font-bold text-[#9E1F4E]">
                        Chất: {line.selectedTextureDetail || line.selectedTexture}
                      </p>
                    )}
                    <p className="text-xs text-[#7A554A] tabular-nums">
                      {formatVnd(line.product.price)} × {line.qty}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-bold text-[#3B2118] shrink-0">
                    {formatVnd(line.lineTotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-dashed border-[#F5CBD8] flex items-baseline justify-between">
              <span className="font-bold text-[#3B2118]">Tổng đơn</span>
              <span
                data-testid="step3-total-amount"
                className="font-mono tabular-nums text-xl font-bold text-[#D43F6B]"
              >
                {formatVnd(cartSummary.subtotalVnd)}
              </span>
            </div>
          </div>
        </section>

        {/* Right Column (7 cols): VietQR + Strict Verification Gate */}
        <section aria-label="Mã VietQR và cổng kiểm tra thanh toán" className="lg:col-span-7 space-y-5 sm:space-y-6 min-w-0">
          {/* Dynamic VietQR Card */}
          <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-4 sm:p-6">
            <div className="flex flex-col md:flex-row gap-5 sm:gap-6 items-center md:items-start">
              {/* Official Buri Tabadi Poster with Live Dynamic VietQR (auto-fills exact amount & order code) */}
              <div className="w-full max-w-[256px] sm:max-w-[264px] shrink-0 flex flex-col items-center">
                <div className="relative w-full rounded-2xl overflow-hidden border-2 border-[#F5CBD8] shadow-xs bg-[#FFEFF4]">
                  <img
                    src={BURI_PAYMENT_QR_IMAGE}
                    alt="Khung mã QR thanh toán Buri Tabadi Vietcombank"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto block select-none"
                  />
                  {/* Exact mask over the white rounded QR box in the poster */}
                  <div className="absolute left-[16.4%] top-[34.1%] w-[67.2%] h-[39.3%] rounded-[8%] bg-white flex items-center justify-center p-[2.8%]">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        data-testid="dynamic-vietqr-img"
                        alt={`Mã VietQR động thanh toán ${formatVnd(cartSummary.subtotalVnd)} - Nội dung ${orderCode}`}
                        className="h-full w-auto max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-[11px] font-semibold text-[#7A554A] text-center">
                        Đang tạo mã QR...
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!qrDataUrl}
                  onClick={() => void handleDownloadQrImage()}
                  className="mt-3 w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-[#D43F6B] bg-[#FFEFF4] hover:bg-[#FFE0EA] active:scale-[0.98] border border-[#F5C5D4] disabled:opacity-50 rounded-2xl transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Tải ảnh mã QR về máy</span>
                </button>
                <p className="mt-2 text-[11px] text-center text-[#5C3B31] leading-snug">
                  Quét hoặc tải ảnh lên app ngân hàng để tự điền đúng <strong>{formatVnd(cartSummary.subtotalVnd)}</strong> &amp; nội dung <strong className="font-mono">{orderCode}</strong>
                </p>
              </div>

              {/* Banking Transfer Details */}
              <div className="flex-1 w-full space-y-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#3B2118]">
                    Chuyển đúng tổng tiền - Không tự ý thay đổi mã đơn hàng
                  </h2>
                  <p className="text-xs text-[#7A554A] mt-0.5">
                    Giữ nguyên số tiền và nội dung chuyển khoản đã được tạo tự động để đối soát
                  </p>
                </div>

                <div className="divide-y divide-[#FCE6EE] border-t border-b border-dashed border-[#F5CBD8] text-sm">
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#7A554A] shrink-0">Ngân hàng</span>
                    <span className="font-bold text-[#3B2118] text-right">{bankName}</span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#7A554A] shrink-0">Chủ tài khoản</span>
                    <span className="font-bold text-[#3B2118] text-right">{settings.bankHolder}</span>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#7A554A] shrink-0">Số tài khoản</span>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono tabular-nums font-bold text-[#3B2118] truncate">
                        {settings.bankAccount}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(settings.bankAccount, 'số tài khoản')}
                        aria-label="Copy số tài khoản"
                        className="min-h-[40px] min-w-[40px] px-2.5 inline-flex items-center justify-center gap-1 rounded-xl text-xs font-bold text-[#D43F6B] bg-[#FFEFF4] hover:bg-[#FFE0EA] active:scale-95 border border-[#F5C5D4] transition-all shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="sm:hidden">Copy</span>
                      </button>
                    </div>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#7A554A] shrink-0">Số tiền cần thanh toán</span>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono tabular-nums font-bold text-[#D43F6B] truncate">
                        {formatVnd(cartSummary.subtotalVnd)}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(String(cartSummary.subtotalVnd), 'số tiền')}
                        aria-label="Copy số tiền cần thanh toán"
                        className="min-h-[40px] min-w-[40px] px-2.5 inline-flex items-center justify-center gap-1 rounded-xl text-xs font-bold text-[#D43F6B] bg-[#FFEFF4] hover:bg-[#FFE0EA] active:scale-95 border border-[#F5C5D4] transition-all shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="sm:hidden">Copy</span>
                      </button>
                    </div>
                  </div>
                  <div className="py-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                    <span className="text-xs text-[#7A554A] shrink-0">Nội dung chuyển khoản</span>
                    <div className="flex items-center justify-end gap-2 ml-auto">
                      <span
                        data-testid="payment-order-code"
                        className="font-mono font-bold text-[#D43F6B] bg-[#FFF5F8] border border-[#F8D4E0] px-2.5 py-1 rounded-lg text-[13px] tracking-tight whitespace-nowrap select-all"
                      >
                        {orderCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(orderCode, 'nội dung chuyển khoản')}
                        aria-label="Copy nội dung chuyển khoản"
                        className="min-h-[40px] min-w-[40px] px-2.5 inline-flex items-center justify-center gap-1 rounded-xl text-xs font-bold text-[#D43F6B] bg-[#FFEFF4] hover:bg-[#FFE0EA] active:scale-95 border border-[#F5C5D4] transition-all shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="sm:hidden">Copy</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* STRICT AI BILL VERIFICATION GATE */}
          <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-4 sm:p-6 space-y-5">
            <div className="pb-4 border-b border-dashed border-[#F5CBD8]">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#3B2118]">
                CỔNG XÁC THỰC ẢNH BILL CHUYỂN KHOẢN
              </h2>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl bg-[#FFF8FA] border border-[#F5CBD8] px-4 py-3 text-xs text-[#5C3B31] space-y-1">
                <p className="font-bold text-[#3B2118]">Điều kiện ảnh bill hợp lệ:</p>
                <p>
                  1. Chụp rõ màn hình <strong className="text-[#3B2118]">Chuyển tiền thành công</strong> tới STK{' '}
                  <strong className="font-mono text-[#3B2118]">{settings.bankAccount}</strong> ({settings.bankHolder}).
                </p>
                <p>
                  2. Số tiền khớp chính xác <strong className="font-mono text-[#D43F6B]">{formatVnd(cartSummary.subtotalVnd)}</strong> và nội dung chứa đúng mã đơn{' '}
                  <strong className="font-mono text-[#3B2118]">{orderCode}</strong>.
                </p>
              </div>

              {checkoutBlocked && (
                <div
                  data-testid="payment-brand-blocked-alert"
                  role="alert"
                  className="rounded-2xl bg-[#FEF2F2] border-2 border-[#F5C6C6] px-4 py-3.5 text-xs sm:text-sm text-[#991B1B] space-y-2"
                >
                  <p className="font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Không thể thanh toán đơn này</span>
                  </p>
                  <p className="leading-relaxed">{checkoutBlockedMessage}</p>
                  {!isStoreClosed && (
                    <button
                      type="button"
                      onClick={onBackToCatalog}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#C82838] hover:bg-[#A61E2C] rounded-xl cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Quay lại giỏ để bỏ sản phẩm</span>
                    </button>
                  )}
                </div>
              )}

              {/* AI-Verified Bill Upload */}
              <div>
                <span className="block text-xs font-bold text-[#4A2E25] mb-1.5">
                  Tải lên ảnh chụp bill chuyển khoản thành công <span className="text-[#D43F6B]">*</span>
                </span>
                {!billFileName ? (
                  <label
                    className={`min-h-[60px] flex items-center justify-center gap-2.5 px-4 py-4 rounded-2xl border-2 border-dashed text-xs sm:text-sm font-bold transition-all ${
                      checkoutBlocked
                        ? 'border-[#E8D5DC] bg-[#F7F1F3] text-[#9C7D85] cursor-not-allowed'
                        : 'border-[#F4AFC3] bg-[#FFF8FA] hover:border-[#D43F6B] hover:bg-[#FFEFF4] active:scale-[0.99] text-[#5C3B31] cursor-pointer'
                    }`}
                  >
                    <Upload className="w-4 h-4 text-[#D43F6B] shrink-0" aria-hidden="true" />
                    <span>
                      {checkoutBlocked
                        ? 'Đang khóa tải bill do có hãng chưa mở / đã đóng'
                        : 'Chọn ảnh bill chuyển khoản từ điện thoại / máy tính'}
                    </span>
                    <input
                      data-testid="bill-upload-input"
                      type="file"
                      disabled={checkoutBlocked}
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleBillFileChange(e)}
                      className="sr-only"
                    />
                  </label>
                ) : (
                  <div
                    className={`flex items-center justify-between gap-3 p-3 rounded-2xl border-2 ${
                      billAiChecking
                        ? 'bg-[#FFF9E6] border-[#F2DC9B]'
                        : billAiVerified
                          ? 'bg-[#EEF9F3] border-[#BFE6D0]'
                          : 'bg-[#FEF2F2] border-[#F5C6C6]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {billPreviewUrl ? (
                        <img
                          src={billPreviewUrl}
                          alt="Xem trước bill chuyển khoản"
                          className="w-12 h-12 rounded-xl object-cover border border-[#F5CBD8] shrink-0"
                        />
                      ) : (
                        <FileCheck2 className="w-5 h-5 text-[#18804E] shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#3B2118] truncate">{billFileName}</p>
                        <p
                          className={`text-[11px] font-bold flex items-center gap-1.5 ${
                            billAiChecking
                              ? 'text-[#8B5E1A]'
                              : billAiVerified
                                ? 'text-[#18804E]'
                                : 'text-[#C82838]'
                          }`}
                        >
                          {billAiChecking && (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {billAiChecking
                              ? 'Đang kiểm tra ảnh bill...'
                              : billAiVerified
                                ? `Đã xác thực hợp lệ (${formatVnd(billAiAmount)})`
                                : 'Ảnh bill bị từ chối — vui lòng chọn lại bill đúng'}
                          </span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={billAiChecking}
                      onClick={handleRemoveBill}
                      aria-label="Xóa ảnh bill để chọn lại"
                      className="w-11 h-11 inline-flex items-center justify-center rounded-xl text-[#7A554A] hover:text-[#C82838] hover:bg-white disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Gate Status Callout (Icon + Explicit Text — Never Hue-Only) */}
            <div
              data-testid="payment-gate-status"
              role={gateResult.status === 'underpaid' || gateResult.status === 'overpaid' || checkoutBlocked ? 'alert' : 'status'}
              className={`rounded-2xl px-4 py-3.5 text-xs sm:text-sm flex items-start gap-3 border ${
                checkoutBlocked
                  ? 'bg-[#FEF2F2] border-[#F5C6C6] text-[#991B1B]'
                  : gateResult.unlocked
                    ? 'bg-[#EEF9F3] border-[#BFE6D0] text-[#145C39]'
                    : gateResult.status === 'underpaid' || gateResult.status === 'overpaid'
                      ? 'bg-[#FEF2F2] border-[#F5C6C6] text-[#991B1B]'
                      : 'bg-[#FFF9E6] border-[#F2DC9B] text-[#6B4A1E]'
              }`}
            >
              {checkoutBlocked ? (
                <Lock className="w-4 h-4 text-[#C82838] shrink-0 mt-0.5" aria-hidden="true" />
              ) : gateResult.unlocked ? (
                <ShieldCheck className="w-5 h-5 text-[#18804E] shrink-0 mt-0.5" aria-hidden="true" />
              ) : gateResult.status === 'underpaid' || gateResult.status === 'overpaid' ? (
                <AlertTriangle className="w-5 h-5 text-[#C82838] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 text-[#B57B22] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="space-y-0.5">
                <p className="font-bold">
                  {checkoutBlocked
                    ? 'Cổng gửi đơn đang khóa do hãng chưa mở / đã đóng'
                    : gateResult.unlocked
                      ? 'Đủ điều kiện ghi đơn vào Google Sheet'
                      : billAiChecking
                        ? 'Đang kiểm duyệt ảnh bill...'
                        : gateResult.status === 'overpaid'
                          ? `Sai số tiền — Dư ${formatVnd(gateResult.overpaidVnd)}`
                          : gateResult.status === 'underpaid'
                            ? billFileName && billAiAmount === 0
                              ? 'Ảnh bill không hợp lệ — Bị từ chối'
                              : `Chưa đủ tiền — Còn thiếu ${formatVnd(gateResult.shortfallVnd)}`
                            : 'Cổng gửi đơn đang khóa'}
                </p>
                <p className="leading-relaxed opacity-95">
                  {checkoutBlocked ? checkoutBlockedMessage : gateResult.message}
                </p>
              </div>
            </div>

            {submitError && (
              <p role="alert" className="text-xs sm:text-sm font-semibold text-[#C82838] bg-[#FEF2F2] border border-[#F5C6C6] rounded-2xl px-4 py-3">
                {submitError}
              </p>
            )}

            {/* Final Locked/Unlocked Submit CTA */}
            <button
              type="button"
              data-testid="submit-order-btn"
              disabled={!gateResult.unlocked || submitting || billAiChecking || checkoutBlocked}
              onClick={() => void handleSubmitOrder()}
              className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] active:scale-[0.99] disabled:bg-[#E7CFD6] disabled:text-[#927068] disabled:shadow-none disabled:cursor-not-allowed rounded-2xl transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
            >
              {checkoutBlocked ? (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>Không thể gửi đơn — Hãng chưa mở hoặc đã đóng</span>
                </>
              ) : gateResult.unlocked ? (
                <>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Đang ghi đơn vào Google Sheet...'
                      : 'Gửi đơn vào Google Sheet & Hoàn tất'}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {billAiChecking
                      ? 'Đang kiểm tra ảnh bill...'
                      : 'Chưa xác thực thanh toán hợp lệ — Khóa gửi đơn'}
                  </span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
