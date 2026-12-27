import crypto from 'node:crypto';
import { safeStringEqual } from './adminAuth.ts';

export type VerifiedPaymentMethod = 'ai_bill';

export interface ExtractedBillReceipt {
  isBankTransferReceipt: boolean;
  isSuccessfulStatus: boolean;
  detectedAmountVnd: number;
  detectedRecipientAccount: string;
  detectedRecipientName: string;
  detectedMemo: string;
  detectedTxRef: string;
  rejectionReasonVi?: string;
}

export interface BillExpectation {
  orderCode: string;
  expectedAmount: number;
  expectedBankAccount: string;
  expectedBankHolder: string;
}

export interface BillEvaluationResult {
  verified: boolean;
  verifiedAmount: number;
  txRef: string;
  reasonCode:
    | 'ok'
    | 'not_a_receipt'
    | 'not_successful'
    | 'wrong_recipient'
    | 'underpaid'
    | 'overpaid'
    | 'missing_order_code';
  message: string;
}

export interface PaymentProofPayload {
  orderCode: string;
  expectedAmount: number;
  verifiedAmount: number;
  method: VerifiedPaymentMethod;
  txRef: string;
  billImageSha256?: string;
  iat: number;
  exp: number;
}

export function computeBillImageHash(imageBase64: string): string {
  return crypto.createHash('sha256').update(String(imageBase64 || '').trim(), 'utf8').digest('hex');
}

const DEFAULT_PROOF_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

function normalizeAsciiAlphaNum(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function normalizeDigits(input: string): string {
  return String(input || '').replace(/[^0-9]/g, '');
}

function formatVndSimple(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}₫`;
}

export function evaluateExtractedBillReceipt(
  extracted: ExtractedBillReceipt,
  expected: BillExpectation
): BillEvaluationResult {
  if (!extracted.isBankTransferReceipt) {
    return {
      verified: false,
      verifiedAmount: 0,
      txRef: '',
      reasonCode: 'not_a_receipt',
      message:
        extracted.rejectionReasonVi?.trim() ||
        'Ảnh tải lên không phải hóa đơn (bill) chuyển khoản ngân hàng hợp lệ. Vui lòng chụp đúng màn hình kết quả chuyển khoản thành công.',
    };
  }

  if (!extracted.isSuccessfulStatus) {
    return {
      verified: false,
      verifiedAmount: 0,
      txRef: '',
      reasonCode: 'not_successful',
      message:
        extracted.rejectionReasonVi?.trim() ||
        'Bill chưa thể hiện trạng thái "Chuyển khoản thành công". Vui lòng hoàn tất giao dịch rồi chụp lại bill kết quả.',
    };
  }

  const expectedAccDigits = normalizeDigits(expected.expectedBankAccount);
  const detectedAccDigits = normalizeDigits(extracted.detectedRecipientAccount);
  const expectedHolderNorm = normalizeAsciiAlphaNum(expected.expectedBankHolder);
  const detectedHolderNorm = normalizeAsciiAlphaNum(extracted.detectedRecipientName);

  const accountMatches =
    expectedAccDigits.length >= 6 &&
    detectedAccDigits.length >= 4 &&
    (detectedAccDigits.includes(expectedAccDigits) ||
      expectedAccDigits.endsWith(detectedAccDigits.slice(-4)));

  const holderMatches =
    expectedHolderNorm.length >= 6 &&
    detectedHolderNorm.length >= 6 &&
    (detectedHolderNorm.includes(expectedHolderNorm) ||
      expectedHolderNorm.includes(detectedHolderNorm));

  if (!accountMatches && !holderMatches) {
    const readInfo = [extracted.detectedRecipientName?.trim(), extracted.detectedRecipientAccount?.trim()]
      .filter(Boolean)
      .join(' - ');
    return {
      verified: false,
      verifiedAmount: 0,
      txRef: '',
      reasonCode: 'wrong_recipient',
      message: `Tài khoản người nhận trên bill không khớp thông tin Buri Tabadi (${expected.expectedBankHolder} - ${expected.expectedBankAccount}).${readInfo ? ` (AI đọc được: ${readInfo})` : ''}`,
    };
  }

  const detectedAmount = Math.max(0, Math.round(Math.abs(Number(extracted.detectedAmountVnd) || 0)));
  const expectedAmount = Math.max(0, Math.round(Number(expected.expectedAmount) || 0));

  if (detectedAmount < expectedAmount) {
    const shortfall = Math.max(0, expectedAmount - detectedAmount);
    return {
      verified: false,
      verifiedAmount: detectedAmount,
      txRef: extracted.detectedTxRef?.trim() || '',
      reasonCode: 'underpaid',
      message:
        detectedAmount > 0
          ? `Số tiền trên bill (${formatVndSimple(detectedAmount)}) chưa đủ tổng đơn ${formatVndSimple(expectedAmount)} (còn thiếu ${formatVndSimple(shortfall)}).`
          : `Không đọc được số tiền chuyển khoản hợp lệ trên bill (cần đúng ${formatVndSimple(expectedAmount)}).`,
    };
  }

  if (detectedAmount > expectedAmount) {
    const overpaid = detectedAmount - expectedAmount;
    return {
      verified: false,
      verifiedAmount: detectedAmount,
      txRef: extracted.detectedTxRef?.trim() || '',
      reasonCode: 'overpaid',
      message: `Số tiền trên bill (${formatVndSimple(detectedAmount)}) không khớp tổng đơn hiện tại ${formatVndSimple(expectedAmount)} (dư ${formatVndSimple(overpaid)}). Vui lòng không dùng lại bill cũ hoặc liên hệ shop nếu bạn đã chuyển nhầm.`,
    };
  }

  const expectedCodeNorm = normalizeAsciiAlphaNum(expected.orderCode);
  const detectedMemoTrimmed = (extracted.detectedMemo || '').trim();
  const detectedTxRefTrimmed = (extracted.detectedTxRef || '').trim();
  const combinedMemoNorm = normalizeAsciiAlphaNum(`${detectedMemoTrimmed} ${detectedTxRefTrimmed}`);
  if (!expectedCodeNorm || !combinedMemoNorm.includes(expectedCodeNorm)) {
    const previewText = [detectedMemoTrimmed, detectedTxRefTrimmed].filter(Boolean).join(' · ').slice(0, 120) || '(trống)';
    return {
      verified: false,
      verifiedAmount: detectedAmount,
      txRef: detectedTxRefTrimmed,
      reasonCode: 'missing_order_code',
      message: `Không tìm thấy đúng mã đơn "${expected.orderCode}" trong nội dung chuyển khoản trên bill. (AI đọc được: ${previewText})`,
    };
  }

  const txRef = detectedTxRefTrimmed.slice(0, 80) || `AI-${expected.orderCode}`;
  return {
    verified: true,
    verifiedAmount: detectedAmount,
    txRef,
    reasonCode: 'ok',
    message: `AI đã xác thực bill thành công: ${formatVndSimple(detectedAmount)} · khớp chính xác tổng đơn, STK & mã đơn ${expected.orderCode}.`,
  };
}

export function createPaymentProofToken(
  input: Omit<PaymentProofPayload, 'iat' | 'exp'>,
  secret: Buffer,
  ttlMs: number = DEFAULT_PROOF_TTL_MS
): string {
  const now = Date.now();
  const payload: PaymentProofPayload = {
    orderCode: input.orderCode.trim(),
    expectedAmount: Math.round(input.expectedAmount),
    verifiedAmount: Math.round(input.verifiedAmount),
    method: input.method,
    txRef: input.txRef.trim().slice(0, 100),
    ...(input.billImageSha256 ? { billImageSha256: input.billImageSha256.trim().slice(0, 64) } : {}),
    iat: now,
    exp: now + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(`payment-proof:${encoded}`).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyPaymentProofToken(
  token: string,
  secret: Buffer,
  expectedOrderCode: string,
  expectedAmount: number,
  providedBillImageBase64?: string
): { valid: true; payload: PaymentProofPayload } | { valid: false; error: string } {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: 'Đơn hàng chưa có chứng nhận xác thực thanh toán từ hệ thống.' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, error: 'Chứng nhận xác thực thanh toán không hợp lệ.' };
  }
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) {
    return { valid: false, error: 'Chứng nhận xác thực thanh toán không hợp lệ.' };
  }

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`payment-proof:${encoded}`)
    .digest('base64url');
  if (!safeStringEqual(providedSig, expectedSig)) {
    return { valid: false, error: 'Chứng nhận xác thực thanh toán không khớp chữ ký máy chủ.' };
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<PaymentProofPayload>;
    if (
      !payload ||
      typeof payload.orderCode !== 'string' ||
      typeof payload.expectedAmount !== 'number' ||
      typeof payload.verifiedAmount !== 'number' ||
      payload.method !== 'ai_bill' ||
      typeof payload.exp !== 'number'
    ) {
      return { valid: false, error: 'Dữ liệu xác thực thanh toán không hợp lệ.' };
    }
    if (Date.now() >= payload.exp) {
      return { valid: false, error: 'Phiên xác thực bill đã hết hạn, vui lòng xác thực lại trước khi gửi đơn.' };
    }
    if (normalizeAsciiAlphaNum(payload.orderCode) !== normalizeAsciiAlphaNum(expectedOrderCode)) {
      return { valid: false, error: 'Chứng nhận thanh toán không khớp với mã đơn hàng hiện tại.' };
    }
    const targetAmount = Math.round(expectedAmount);
    if (
      targetAmount <= 0 ||
      Math.round(payload.expectedAmount) !== targetAmount ||
      Math.round(payload.verifiedAmount) !== targetAmount
    ) {
      return {
        valid: false,
        error: 'Số tiền đã xác thực không khớp chính xác với tổng giá trị đơn hàng hiện tại.',
      };
    }
    if (payload.billImageSha256 && providedBillImageBase64) {
      const actualHash = computeBillImageHash(providedBillImageBase64);
      if (!safeStringEqual(actualHash, payload.billImageSha256)) {
        return {
          valid: false,
          error: 'Ảnh bill đính kèm không trùng khớp với ảnh bill đã được AI xác thực trước đó.',
        };
      }
    }
    return { valid: true, payload: payload as PaymentProofPayload };
  } catch {
    return { valid: false, error: 'Không thể giải mã chứng nhận xác thực thanh toán.' };
  }
}
