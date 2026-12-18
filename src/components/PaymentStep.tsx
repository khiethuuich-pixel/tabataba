import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  FileCheck2,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { BURI_LOGO_IMAGE, VIETNAM_BANKS } from '../data/catalog';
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
  onBackToRules: () => void;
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
  onBackToRules,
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
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#3B2118',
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
      const url = new URL(settings.gasUrl.trim());
      url.searchParams.set('action', 'verify_payment');
      url.searchParams.set('order_code', orderCode);
      url.searchParams.set('expected_amount', String(cartSummary.subtotalVnd));

      const res = await fetch(url.toString(), { method: 'GET' });
      const data = await res.json();

      const received = Number(data.received_amount || 0);
      setWebhookReceivedAmount(received);
      setWebhookVerified(Boolean(data.verified) && received >= cartSummary.subtotalVnd);
      setWebhookMessage(
        String(
          data.message ||
            (data.verified
              ? 'Đã đối chiếu đủ tiền từ ngân hàng.'
              : 'Chưa nhận được giao dịch khớp mã đơn.')
        )
      );
      if (data.tx_ref) {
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
        };

        const res = await fetch(settings.gasUrl.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload),
        });

        let syncedOk = res.ok;
        let serverMsg = `Đã ghi ${sheetRows.length} dòng đơn hàng vào tab "${settings.sheetTab}" trên Google Sheet.`;
        try {
          const json = await res.json();
          if (json && typeof json.ok === 'boolean') {
            syncedOk = json.ok;
            if (json.message) serverMsg = String(json.message);
          }
        } catch {
          // Some Apps Script responses return opaque text on CORS; treat HTTP 200 as sent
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
          'Gửi tới Google Apps Script thất bại do mạng hoặc CORS. Bạn có thể kiểm tra lại URL Web App trong Cài đặt Sheet rồi thử lại.'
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
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-4 pb-6 border-b border-dashed border-[#F5CBD8]">
            <div className="shrink-0 rounded-full p-0.5 bg-white ring-2 ring-[#F89BB4]">
              <img
                src={BURI_LOGO_IMAGE}
                alt="Logo Buri Tabadi"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover bg-[#FFE9F0]"
              />
            </div>
            <div>
              <p className="text-xs font-bold text-[#18804E] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Đã xác nhận chuyển khoản đủ 100%</span>
              </p>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#3B2118]">
                Đặt order thành công · {submittedOrder.orderCode}
              </h1>
              <p className="mt-1.5 text-sm text-[#5C3B31]">{submittedOrder.syncNote}</p>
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
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-dashed border-[#F5CBD8]">
        <div>
          <p className="text-xs sm:text-sm font-semibold text-[#825B50] flex items-center flex-wrap gap-2">
            <span>Bước 3 / 3</span>
            <span aria-hidden="true">·</span>
            <span>
              Mã đơn: <strong className="font-mono text-[#D43F6B]">{orderCode}</strong>
            </span>
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#3B2118]">
            Xác nhận đơn & Thanh toán VietQR
          </h1>
          <p className="mt-1 text-sm text-[#5C3B31]">
            Hệ thống chỉ mở khóa gửi đơn vào Google Sheet sau khi kiểm tra chuyển khoản đủ 100% giá trị đơn hàng.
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

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (5 cols): Order & Customer Summary */}
        <section aria-label="Tóm tắt đơn hàng" className="lg:col-span-5 space-y-6">
          <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-dashed border-[#F5CBD8]">
              <h2 className="font-display text-xl font-bold text-[#3B2118]">
                Thông tin người nhận
              </h2>
              <button
                type="button"
                onClick={onBackToRules}
                className="text-xs font-bold text-[#D43F6B] hover:underline cursor-pointer"
              >
                Chỉnh sửa
              </button>
            </div>

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#7A554A]">Tên khách</dt>
                <dd className="font-bold text-[#3B2118] text-right">{customer.name}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#7A554A]">Liên hệ</dt>
                <dd className="font-bold text-[#3B2118] text-right">{customer.contact}</dd>
              </div>
              {customer.note && (
                <div className="flex justify-between gap-4">
                  <dt className="text-[#7A554A] shrink-0">Ghi chú</dt>
                  <dd className="text-[#5C3B31] text-right">{customer.note}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-dashed border-[#F5CBD8]">
              <h2 className="font-display text-xl font-bold text-[#3B2118]">
                Danh sách mẫu ({cartSummary.totalQty} món)
              </h2>
              <button
                type="button"
                onClick={onBackToCatalog}
                className="text-xs font-bold text-[#D43F6B] hover:underline cursor-pointer"
              >
                Đổi món
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-[#FCE6EE] pr-1">
              {cartSummary.items.map((line) => (
                <div key={line.product.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-[#825B50]">
                      {line.product.code} · {line.product.weight}g · {line.product.group}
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

            <div className="pt-4 border-t border-dashed border-[#F5CBD8] space-y-2 text-sm">
              <div className="flex items-center justify-between text-[#5C3B31]">
                <span>Tổng trọng lượng ước tính</span>
                <span className="font-mono tabular-nums font-bold text-[#3B2118]">
                  {formatWeight(cartSummary.totalWeightGram)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#7A554A]">
                <span>Phí cân tạm tính ({formatVnd(settings.weightFeePerKg)}/kg — đóng khi hàng về)</span>
                <span className="font-mono tabular-nums">~{formatVnd(cartSummary.estimatedWeightFeeVnd)}</span>
              </div>
              <div className="pt-3 mt-2 border-t border-dashed border-[#F5CBD8] flex items-baseline justify-between">
                <span className="font-bold text-[#3B2118]">Tổng tiền cần chuyển khoản</span>
                <span
                  data-testid="step3-total-amount"
                  className="font-mono tabular-nums text-xl font-bold text-[#D43F6B]"
                >
                  {formatVnd(cartSummary.subtotalVnd)}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column (7 cols): VietQR + Strict Verification Gate */}
        <section aria-label="Mã VietQR và cổng kiểm tra thanh toán" className="lg:col-span-7 space-y-6">
          {/* Dynamic VietQR Card */}
          <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-6">
            <div className="flex flex-col md:flex-row gap-6 items-center md:items-start">
              {/* Stitched Pink QR Frame */}
              <div className="w-56 shrink-0 bg-[#FFEFF4] border-2 border-dashed border-[#F79AB3] rounded-2xl p-3.5 flex flex-col items-center">
                <div className="w-full flex items-center justify-between text-[11px] font-bold text-[#5C3B31] mb-2 px-0.5">
                  <span className="text-[#D43F6B]">VietQR</span>
                  <span className="font-mono text-[#7A554A]">NAPAS 247</span>
                </div>
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`Mã VietQR thanh toán đơn ${orderCode} số tiền ${formatVnd(cartSummary.subtotalVnd)}`}
                    className="w-48 h-48 object-contain rounded-xl bg-white border border-[#F5CBD8]"
                  />
                ) : (
                  <div className="w-48 h-48 rounded-xl bg-white border border-[#F5CBD8] flex items-center justify-center text-xs text-[#7A554A]">
                    Đang tạo mã VietQR...
                  </div>
                )}
                <p className="mt-2.5 text-[11px] text-center text-[#5C3B31] leading-snug">
                  Quét bằng app ngân hàng để tự điền đúng số tiền & mã đơn
                </p>
              </div>

              {/* Banking Transfer Details */}
              <div className="flex-1 w-full space-y-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#3B2118]">
                    Chuyển khoản đúng số tiền tổng
                  </h2>
                  <p className="text-xs text-[#7A554A] mt-0.5">
                    Giữ nguyên số tiền và nội dung chuyển khoản trên app ngân hàng để đối soát nhanh nha.
                  </p>
                </div>

                <div className="divide-y divide-[#FCE6EE] border-t border-b border-dashed border-[#F5CBD8] text-sm">
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#7A554A]">Ngân hàng</span>
                    <span className="font-bold text-[#3B2118]">{bankName}</span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#7A554A]">Chủ tài khoản</span>
                    <span className="font-bold text-[#3B2118]">{settings.bankHolder}</span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#7A554A]">Số tài khoản</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums font-bold text-[#3B2118]">
                        {settings.bankAccount}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(settings.bankAccount, 'số tài khoản')}
                        aria-label="Copy số tài khoản"
                        className="p-1.5 rounded-lg text-[#7A554A] hover:text-[#D43F6B] hover:bg-[#FFEFF4] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#7A554A]">Số tiền chính xác</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums font-bold text-[#D43F6B]">
                        {formatVnd(cartSummary.subtotalVnd)}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(String(cartSummary.subtotalVnd), 'số tiền')}
                        aria-label="Copy số tiền chính xác"
                        className="p-1.5 rounded-lg text-[#7A554A] hover:text-[#D43F6B] hover:bg-[#FFEFF4] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#7A554A]">Nội dung CK</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#3B2118]">{orderCode}</span>
                      <button
                        type="button"
                        onClick={() => copyText(orderCode, 'nội dung chuyển khoản')}
                        aria-label="Copy nội dung chuyển khoản"
                        className="p-1.5 rounded-lg text-[#7A554A] hover:text-[#D43F6B] hover:bg-[#FFEFF4] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* STRICT PAYMENT VERIFICATION GATE */}
          <div className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-dashed border-[#F5CBD8]">
              <div>
                <h2 className="font-display text-xl font-bold text-[#3B2118]">
                  Cổng kiểm tra chuyển khoản nghiêm ngặt
                </h2>
                <p className="text-xs text-[#7A554A] mt-0.5">
                  Đơn chỉ được ghi lên Google Sheet khi số tiền thực chuyển đủ {formatVnd(cartSummary.subtotalVnd)}.
                </p>
              </div>

              {/* Mode Switcher */}
              <div className="inline-flex items-center gap-1 p-1 bg-[#FFEBF1] border border-[#F5CBD8] rounded-xl self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => onChangePaymentMode('strict_manual')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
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
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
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
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="paid-amount-input" className="text-xs font-bold text-[#4A2E25] whitespace-nowrap">
                        Số tiền đã CK (₫) <span className="text-[#D43F6B]">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setPaidAmountInput(String(cartSummary.subtotalVnd));
                          setHasCheckedGate(true);
                        }}
                        className="text-[11px] font-bold text-[#D43F6B] hover:underline whitespace-nowrap cursor-pointer"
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
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    />
                  </div>

                  <div>
                    <label htmlFor="tx-ref-input" className="block text-xs font-bold text-[#4A2E25] mb-1.5 whitespace-nowrap">
                      Mã giao dịch ngân hàng (FT...)
                    </label>
                    <input
                      id="tx-ref-input"
                      type="text"
                      value={transactionRef}
                      onChange={(e) => {
                        setTransactionRef(e.target.value);
                        setHasCheckedGate(true);
                      }}
                      placeholder="Ví dụ: FT2612189901"
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    />
                  </div>
                </div>

                {/* Bill Upload */}
                <div>
                  <span className="block text-xs font-bold text-[#4A2E25] mb-1.5">
                    Ảnh chụp bill chuyển khoản (hoặc nhập mã giao dịch ở trên)
                  </span>
                  {!billFileName ? (
                    <label className="flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-2xl border-2 border-dashed border-[#F4AFC3] bg-[#FFF8FA] hover:border-[#D43F6B] hover:bg-[#FFEFF4] text-xs sm:text-sm font-semibold text-[#5C3B31] cursor-pointer transition-colors">
                      <Upload className="w-4 h-4 text-[#D43F6B]" aria-hidden="true" />
                      <span>Chọn ảnh bill chuyển khoản từ thiết bị</span>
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
                            className="w-11 h-11 rounded-xl object-cover border border-[#F5CBD8] shrink-0"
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
                        className="p-1.5 rounded-lg text-[#7A554A] hover:text-[#C82838] hover:bg-white cursor-pointer"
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
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] disabled:bg-[#E7CFD6] disabled:text-[#927068] disabled:shadow-none disabled:cursor-not-allowed rounded-2xl transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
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
