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
  PaymentGateMode,
  ShopSettings,
  SubmittedOrder,
} from '../types/order';
import {
  buildVietQrEmvPayload,
  evaluatePaymentGate,
  formatOrderRowsForSheet,
  formatVnd,
  formatWeight,
} from '../utils/orderLogic';

interface PaymentStepProps {
  orderCode: string;
  customer: CustomerInfo;
  cartSummary: CartSummary;
  settings: ShopSettings;
  submittedOrder: SubmittedOrder | null;
  onChangePaymentMode: (mode: PaymentGateMode) => void;
  onBackToCatalog: () => void;
  onBackToInfo: () => void;
  onOpenSettings: () => void;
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
  onChangePaymentMode,
  onBackToCatalog,
  onBackToInfo,
  onOpenSettings,
  onOrderConfirmed,
  onStartNewOrder,
  onNotify,
}: PaymentStepProps) {
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [billFileName, setBillFileName] = useState('');
  const [billPreviewUrl, setBillPreviewUrl] = useState('');
  const [hasCheckedGate, setHasCheckedGate] = useState(false);

  // Webhook verification state
  const [webhookChecking, setWebhookChecking] = useState(false);
  const [webhookVerified, setWebhookVerified] = useState(false);
  const [webhookReceivedAmount, setWebhookReceivedAmount] = useState(0);
  const [webhookMessage, setWebhookMessage] = useState('');

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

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
    mode: settings.paymentMode,
    orderTotal: cartSummary.subtotalVnd,
    paidAmountInput,
    transactionRef,
    hasBillFile: Boolean(billFileName),
    webhookVerified,
    webhookReceivedAmount,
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

  const handleBillFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBillFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBillPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveBill = () => {
    setBillFileName('');
    setBillPreviewUrl('');
  };

  const handleVerifyWebhook = async () => {
    setHasCheckedGate(true);
    setWebhookMessage('');

    if (!settings.gasUrl.trim()) {
      setWebhookVerified(false);
      setWebhookReceivedAmount(0);
      setWebhookMessage(
        'Chưa gắn link Google Apps Script trong Cài đặt Sheet. Hãy dán link Web App (/exec) hoặc chuyển sang chế độ Đối soát Bill & Số tiền.'
      );
      return;
    }

    setWebhookChecking(true);
    try {
      const gasUrl = settings.gasUrl.trim();
      let data: Record<string, unknown> | null = null;
      let useDirectFallback = false;

      try {
        const proxyRes = await fetch('/api/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gasUrl,
            orderCode,
            expectedAmount: cartSummary.subtotalVnd,
          }),
        });
        if (proxyRes.status === 404) {
          useDirectFallback = true;
        } else {
          data = (await proxyRes.json().catch(() => null)) as Record<string, unknown> | null;
          if (!data) {
            useDirectFallback = true;
          }
        }
      } catch {
        useDirectFallback = true;
      }

      if (useDirectFallback) {
        const url = new URL(gasUrl);
        url.searchParams.set('action', 'verify_payment');
        url.searchParams.set('order_code', orderCode);
        url.searchParams.set('expected_amount', String(cartSummary.subtotalVnd));

        const res = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
        data = (await res.json()) as Record<string, unknown>;
      }

      const received = Number(data?.received_amount || 0);
      const isVerified = Boolean(data?.verified) && received >= cartSummary.subtotalVnd;
      setWebhookReceivedAmount(received);
      setWebhookVerified(isVerified);
      setWebhookMessage(
        String(
          data?.message ||
            (isVerified
              ? 'Đã đối chiếu đủ tiền từ ngân hàng.'
              : 'Chưa nhận được giao dịch khớp mã đơn.')
        )
      );
      if (data?.tx_ref) {
        setTransactionRef(String(data.tx_ref));
      }
    } catch {
      setWebhookVerified(false);
      setWebhookMessage(
        'Không kết nối được tới Google Apps Script. Kiểm tra lại quyền truy cập Web App (Anyone) hoặc dùng chế độ Đối soát Bill.'
      );
    } finally {
      setWebhookChecking(false);
    }
  };

  const handleSubmitOrder = async () => {
    setHasCheckedGate(true);
    setSubmitError('');

    if (!gateResult.unlocked) {
      return;
    }

    setSubmitting(true);
    const draftOrder: SubmittedOrder = {
      orderCode,
      submittedAt: new Date().toISOString(),
      customer,
      summary: cartSummary,
      paidAmount: gateResult.paidAmount,
      transactionRef: transactionRef.trim() || billFileName || 'BILL-ATTACHED',
      paymentMode: settings.paymentMode,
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

        let syncedOk = false;
        let serverMsg = `Đã ghi ${sheetRows.length} dòng đơn hàng vào tab "${settings.sheetTab}" trên Google Sheet.`;
        let useDirectFallback = false;

        try {
          const proxyRes = await fetch('/api/orders/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ gasUrl, payload }),
          });

          if (proxyRes.status === 404) {
            useDirectFallback = true;
          } else {
            const proxyJson = (await proxyRes.json().catch(() => null)) as Record<string, unknown> | null;
            if (!proxyJson) {
              useDirectFallback = true;
            } else {
              syncedOk = proxyRes.ok && proxyJson.ok === true;
              if (proxyJson.message) serverMsg = String(proxyJson.message);
            }
          }
        } catch {
          useDirectFallback = true;
        }

        if (useDirectFallback) {
          const res = await fetch(gasUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload),
            redirect: 'follow',
          });

          const rawText = await res.text();
          let json: Record<string, unknown> | null = null;
          try {
            json = JSON.parse(rawText) as Record<string, unknown>;
          } catch {
            json = null;
          }

          if (!res.ok || !json) {
            setSubmitError(
              'Google Apps Script chưa trả về xác nhận hợp lệ. Hãy kiểm tra quyền Web App (Anyone) và link /exec rồi thử lại.'
            );
            setSubmitting(false);
            return;
          }

          if (json.ok === false || (typeof json.rows_written === 'number' && json.rows_written <= 0)) {
            setSubmitError(
              String(json.message || 'Google Sheet chưa ghi được dòng sản phẩm nào. Vui lòng kiểm tra lại Apps Script.')
            );
            setSubmitting(false);
            return;
          }

          syncedOk = true;
          if (json.message) serverMsg = String(json.message);
        }

        if (!syncedOk) {
          setSubmitError(serverMsg || 'Google Sheet từ chối ghi đơn do chưa đạt điều kiện thanh toán.');
          setSubmitting(false);
          return;
        }

        onOrderConfirmed({
          ...draftOrder,
          sheetSynced: true,
          syncNote: serverMsg,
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

    // No GAS URL configured yet: complete cleanly in Local Verification Mode with transparent notice
    onOrderConfirmed({
      ...draftOrder,
      sheetSynced: false,
      syncNote:
        'Đơn đã vượt qua cổng kiểm tra đủ 100% và lưu vào lịch sử trình duyệt (chế độ thử nghiệm vì chưa gắn URL Apps Script trong Cài đặt Sheet).',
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
        (l) => `- ${l.product.code} ${l.product.name} (${l.product.group}) x${l.qty}: ${formatVnd(l.lineTotal)}`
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
              <h1 className="mt-1 font-display text-xl sm:text-3xl font-bold text-[#3B2118] break-words">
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
            </div>
          </div>

          {/* Itemized Receipt */}
          <div>
            <h2 className="text-sm font-bold text-[#3B2118] mb-3">
              Chi tiết đơn hàng ({submittedOrder.summary.totalQty} món · {formatWeight(submittedOrder.summary.totalWeightGram)})
            </h2>
            <div className="divide-y divide-[#FCE6EE] border-t border-b border-dashed border-[#F5CBD8]">
              {submittedOrder.summary.items.map((line) => (
                <div key={line.product.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-bold text-[#3B2118] truncate">
                      {line.product.code} — {line.product.name}
                    </p>
                    <p className="text-xs text-[#7A554A]">
                      {line.product.group} · {line.product.weight}g × {line.qty}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-[#3B2118] shrink-0">
                    {formatVnd(line.lineTotal)}
                  </span>
                </div>
              ))}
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
            <button
              type="button"
              onClick={() => copyText(summaryText, 'biên lai đơn hàng')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-[#3B2118] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] rounded-2xl transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4 text-[#D43F6B]" aria-hidden="true" />
              <span>Copy biên lai gửi Buri</span>
            </button>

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
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#3B2118]">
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
                <div key={line.product.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-[#825B50]">
                      {line.product.code} · {line.product.group}
                    </p>
                    <p className="text-sm font-bold text-[#3B2118]">{line.product.name}</p>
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
                  <div className="py-2 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#7A554A] shrink-0">Nội dung chuyển khoản</span>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-[#3B2118] truncate">{orderCode}</span>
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

          {/* STRICT PAYMENT VERIFICATION GATE */}
          <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-4 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-dashed border-[#F5CBD8]">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#3B2118]">
                CỔNG ĐỐI SOÁT THÔNG TIN
              </h2>

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-[#FFEBF1] border border-[#F5CBD8] rounded-xl w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => onChangePaymentMode('strict_manual')}
                  className={`min-h-[40px] px-3 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    settings.paymentMode === 'strict_manual'
                      ? 'bg-white text-[#D43F6B] shadow-xs'
                      : 'text-[#6A483E] hover:text-[#3B2118]'
                  }`}
                >
                  Đối soát Bill
                </button>
                <button
                  type="button"
                  onClick={() => onChangePaymentMode('webhook_auto')}
                  className={`min-h-[40px] px-3 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    settings.paymentMode === 'webhook_auto'
                      ? 'bg-white text-[#D43F6B] shadow-xs'
                      : 'text-[#6A483E] hover:text-[#3B2118]'
                  }`}
                >
                  Webhook Tự động
                </button>
              </div>
            </div>

            {settings.paymentMode === 'strict_manual' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-1.5">
                      <label htmlFor="paid-amount-input" className="text-xs font-bold text-[#4A2E25]">
                        Số tiền đã thanh toán <span className="text-[#D43F6B]">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setPaidAmountInput(String(cartSummary.subtotalVnd));
                          setHasCheckedGate(true);
                        }}
                        className="px-2.5 py-1 text-[11px] font-bold text-[#D43F6B] bg-[#FFEFF4] hover:bg-[#FFE0EA] rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        Điền đúng tổng đơn
                      </button>
                    </div>
                    <input
                      id="paid-amount-input"
                      type="text"
                      inputMode="numeric"
                      value={paidAmountInput}
                      onChange={(e) => {
                        setPaidAmountInput(e.target.value);
                        setHasCheckedGate(true);
                      }}
                      placeholder={`Tối thiểu ${cartSummary.subtotalVnd}`}
                      className="w-full px-3.5 py-3 sm:py-2.5 text-base sm:text-sm font-mono tabular-nums bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="tx-ref-input" className="block text-xs font-bold text-[#4A2E25] mb-1.5">
                      Mã giao dịch (Nội dung chuyển khoản)
                    </label>
                    <input
                      id="tx-ref-input"
                      type="text"
                      value={transactionRef}
                      onChange={(e) => {
                        setTransactionRef(e.target.value);
                        setHasCheckedGate(true);
                      }}
                      placeholder={`Ví dụ: ${orderCode}`}
                      className="w-full px-3.5 py-3 sm:py-2.5 text-base sm:text-sm font-mono bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    />
                  </div>
                </div>

                {/* Bill Upload */}
                <div>
                  <span className="block text-xs font-bold text-[#4A2E25] mb-1.5">
                    Ảnh chụp bill thanh toán
                  </span>
                  {!billFileName ? (
                    <label className="min-h-[56px] flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-2xl border-2 border-dashed border-[#F4AFC3] bg-[#FFF8FA] hover:border-[#D43F6B] hover:bg-[#FFEFF4] active:scale-[0.99] text-xs sm:text-sm font-semibold text-[#5C3B31] cursor-pointer transition-all">
                      <Upload className="w-4 h-4 text-[#D43F6B] shrink-0" aria-hidden="true" />
                      <span>Chọn ảnh bill thanh toán từ thiết bị</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleBillFileChange}
                        className="sr-only"
                      />
                    </label>
                  ) : (
                    <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FFF8FA] border-2 border-[#F3D2DC]">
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
                          <p className="text-[11px] font-semibold text-[#18804E]">Đã đính kèm chứng từ bill</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveBill}
                        aria-label="Xóa ảnh bill"
                        className="w-11 h-11 inline-flex items-center justify-center rounded-xl text-[#7A554A] hover:text-[#C82838] hover:bg-white cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Auto Webhook Verification Panel */
              <div className="space-y-4">
                <p className="text-xs sm:text-sm text-[#5C3B31] leading-relaxed">
                  Chế độ này gọi trực tiếp API <code className="font-mono text-xs bg-[#FFEFF4] px-1.5 py-0.5 rounded text-[#3B2118]">verify_payment</code> trên Google Apps Script để đối chiếu biến động số dư từ SePay / Casso theo đúng mã đơn <strong className="font-mono text-[#3B2118]">{orderCode}</strong>.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={webhookChecking}
                    onClick={handleVerifyWebhook}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#3B2118] hover:bg-[#523024] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${webhookChecking ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{webhookChecking ? 'Đang đối chiếu ngân hàng...' : 'Kiểm tra giao dịch tự động'}</span>
                  </button>

                  {!settings.gasUrl && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="text-xs font-bold text-[#D43F6B] hover:underline cursor-pointer"
                    >
                      Cấu hình link Apps Script →
                    </button>
                  )}
                </div>

                {webhookMessage && (
                  <p className="text-xs text-[#5C3B31] bg-[#FFF8FA] border border-[#F5CBD8] rounded-xl px-3.5 py-2.5">
                    {webhookMessage}
                  </p>
                )}
              </div>
            )}

            {/* Gate Status Callout (Icon + Explicit Text — Never Hue-Only) */}
            <div
              data-testid="payment-gate-status"
              role={gateResult.status === 'underpaid' ? 'alert' : 'status'}
              className={`rounded-2xl px-4 py-3.5 text-xs sm:text-sm flex items-start gap-3 border ${
                gateResult.unlocked
                  ? 'bg-[#EEF9F3] border-[#BFE6D0] text-[#145C39]'
                  : gateResult.status === 'underpaid'
                    ? 'bg-[#FEF2F2] border-[#F5C6C6] text-[#991B1B]'
                    : gateResult.status === 'missing_proof' && hasCheckedGate
                      ? 'bg-[#FFF9E6] border-[#F2DC9B] text-[#6B4A1E]'
                      : 'bg-[#FFF9E6] border-[#F2DC9B] text-[#6B4A1E]'
              }`}
            >
              {gateResult.unlocked ? (
                <ShieldCheck className="w-5 h-5 text-[#18804E] shrink-0 mt-0.5" aria-hidden="true" />
              ) : gateResult.status === 'underpaid' ? (
                <AlertTriangle className="w-5 h-5 text-[#C82838] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 text-[#B57B22] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="space-y-0.5">
                <p className="font-bold">
                  {gateResult.unlocked
                    ? 'Đủ điều kiện ghi đơn vào Google Sheet'
                    : gateResult.status === 'underpaid'
                      ? `Chưa đủ tiền — Còn thiếu ${formatVnd(gateResult.shortfallVnd)}`
                      : 'Cổng gửi đơn đang khóa'}
                </p>
                <p className="leading-relaxed opacity-95">{gateResult.message}</p>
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
              disabled={!gateResult.unlocked || submitting}
              onClick={handleSubmitOrder}
              className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] active:scale-[0.99] disabled:bg-[#E7CFD6] disabled:text-[#927068] disabled:shadow-none disabled:cursor-not-allowed rounded-2xl transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
            >
              {gateResult.unlocked ? (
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
                  <span>Chưa xác nhận đủ tiền — Khóa gửi đơn</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
