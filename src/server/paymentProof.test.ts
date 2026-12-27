import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  createPaymentProofToken,
  evaluateExtractedBillReceipt,
  verifyPaymentProofToken,
} from './paymentProof.ts';

const SHOP_EXPECTATION = {
  orderCode: 'BT1912-2513',
  expectedAmount: 91000,
  expectedBankAccount: '9898902025',
  expectedBankHolder: 'NGUYEN MY DUYEN',
};

test('evaluateExtractedBillReceipt rejects random non-bill images (e.g. hexagram photo)', () => {
  const res = evaluateExtractedBillReceipt(
    {
      isBankTransferReceipt: false,
      isSuccessfulStatus: false,
      detectedAmountVnd: 0,
      detectedRecipientAccount: '',
      detectedRecipientName: '',
      detectedMemo: '',
      detectedTxRef: '',
      rejectionReasonVi: 'Đây là ảnh quẻ Kinh Dịch, không phải hóa đơn chuyển khoản.',
    },
    SHOP_EXPECTATION
  );
  assert.equal(res.verified, false);
  assert.equal(res.reasonCode, 'not_a_receipt');
});

test('evaluateExtractedBillReceipt rejects wrong recipient, underpayment, and missing order code', () => {
  const wrongRecipient = evaluateExtractedBillReceipt(
    {
      isBankTransferReceipt: true,
      isSuccessfulStatus: true,
      detectedAmountVnd: 91000,
      detectedRecipientAccount: '1234567890',
      detectedRecipientName: 'TRAN VAN A',
      detectedMemo: 'BT1912-2513',
      detectedTxRef: 'FT123456',
    },
    SHOP_EXPECTATION
  );
  assert.equal(wrongRecipient.verified, false);
  assert.equal(wrongRecipient.reasonCode, 'wrong_recipient');

  const underpaid = evaluateExtractedBillReceipt(
    {
      isBankTransferReceipt: true,
      isSuccessfulStatus: true,
      detectedAmountVnd: 50000,
      detectedRecipientAccount: '9898902025',
      detectedRecipientName: 'NGUYEN MY DUYEN',
      detectedMemo: 'BT1912-2513',
      detectedTxRef: 'FT123456',
    },
    SHOP_EXPECTATION
  );
  assert.equal(underpaid.verified, false);
  assert.equal(underpaid.reasonCode, 'underpaid');

  const wrongCode = evaluateExtractedBillReceipt(
    {
      isBankTransferReceipt: true,
      isSuccessfulStatus: true,
      detectedAmountVnd: 91000,
      detectedRecipientAccount: '9898902025',
      detectedRecipientName: 'NGUYEN MY DUYEN',
      detectedMemo: 'CHUYEN TIEN AN KHOAI MON',
      detectedTxRef: 'FT123456',
    },
    SHOP_EXPECTATION
  );
  assert.equal(wrongCode.verified, false);
  assert.equal(wrongCode.reasonCode, 'missing_order_code');

  const overpaid = evaluateExtractedBillReceipt(
    {
      isBankTransferReceipt: true,
      isSuccessfulStatus: true,
      detectedAmountVnd: 187000,
      detectedRecipientAccount: '9898902025',
      detectedRecipientName: 'NGUYEN MY DUYEN',
      detectedMemo: 'BT1912-2513',
      detectedTxRef: 'FT123456',
    },
    { ...SHOP_EXPECTATION, expectedAmount: 131000 }
  );
  assert.equal(overpaid.verified, false);
  assert.equal(overpaid.reasonCode, 'overpaid');
  assert.equal(overpaid.verifiedAmount, 187000);
});

test('evaluateExtractedBillReceipt approves genuine completed bank receipt matching STK, amount, and order code', () => {
  const ok = evaluateExtractedBillReceipt(
    {
      isBankTransferReceipt: true,
      isSuccessfulStatus: true,
      detectedAmountVnd: 91000,
      detectedRecipientAccount: '9898902025',
      detectedRecipientName: 'NGUYEN MY DUYEN',
      detectedMemo: 'BT19122513',
      detectedTxRef: 'FT263530001234',
    },
    SHOP_EXPECTATION
  );
  assert.equal(ok.verified, true);
  assert.equal(ok.reasonCode, 'ok');
  assert.equal(ok.verifiedAmount, 91000);
  assert.equal(ok.txRef, 'FT263530001234');

  // Modern MB Bank share-card has no "Nội dung" label, so AI may put memo into detectedTxRef
  const mbCardOk = evaluateExtractedBillReceipt(
    {
      isBankTransferReceipt: true,
      isSuccessfulStatus: true,
      detectedAmountVnd: -106000,
      detectedRecipientAccount: '9898902025',
      detectedRecipientName: 'NGUYEN MY DUYEN',
      detectedMemo: '',
      detectedTxRef: 'BT2712JSQQRUR5',
    },
    {
      ...SHOP_EXPECTATION,
      orderCode: 'BT2712-JSQQRUR5',
      expectedAmount: 106000,
    }
  );
  assert.equal(mbCardOk.verified, true);
  assert.equal(mbCardOk.reasonCode, 'ok');
  assert.equal(mbCardOk.verifiedAmount, 106000);
});

test('payment proof token binds strictly to orderCode and exact amount and rejects tampering', () => {
  const secret = crypto.randomBytes(32);
  const token = createPaymentProofToken(
    {
      orderCode: 'BT1912-2513',
      expectedAmount: 187000,
      verifiedAmount: 187000,
      method: 'ai_bill',
      txRef: 'FT263530001234',
    },
    secret
  );

  const valid = verifyPaymentProofToken(token, secret, 'BT1912-2513', 187000);
  assert.equal(valid.valid, true);

  const wrongOrder = verifyPaymentProofToken(token, secret, 'BT1912-9999', 187000);
  assert.equal(wrongOrder.valid, false);

  const higherTotal = verifyPaymentProofToken(token, secret, 'BT1912-2513', 200000);
  assert.equal(higherTotal.valid, false);

  const lowerTotal = verifyPaymentProofToken(token, secret, 'BT1912-2513', 131000);
  assert.equal(lowerTotal.valid, false);

  const tampered = verifyPaymentProofToken(`${token}x`, secret, 'BT1912-2513', 187000);
  assert.equal(tampered.valid, false);
});

test('payment proof token binds to exact verified bill image hash and rejects swapped bill images', async () => {
  const { computeBillImageHash } = await import('./paymentProof.ts');
  const secret = crypto.randomBytes(32);
  const originalBillBase64 = Buffer.from('genuine-bank-receipt-bytes').toString('base64');
  const swappedFakeBase64 = Buffer.from('swapped-hexagram-image-bytes').toString('base64');

  const token = createPaymentProofToken(
    {
      orderCode: 'BT1912-2513',
      expectedAmount: 91000,
      verifiedAmount: 91000,
      method: 'ai_bill',
      txRef: 'FT263530001234',
      billImageSha256: computeBillImageHash(originalBillBase64),
    },
    secret
  );

  const ok = verifyPaymentProofToken(token, secret, 'BT1912-2513', 91000, originalBillBase64);
  assert.equal(ok.valid, true);

  const swapped = verifyPaymentProofToken(token, secret, 'BT1912-2513', 91000, swappedFakeBase64);
  assert.equal(swapped.valid, false);
});
