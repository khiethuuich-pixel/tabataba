import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  createSessionToken,
  hashPassword,
  safeStringEqual,
  sanitizeBrandInput,
  sanitizeScheduleInput,
  validateAdminCredentialsInput,
  verifyPassword,
  verifySessionToken,
} from './adminAuth.ts';
import {
  computeBillImageHash,
  createPaymentProofToken,
  evaluateExtractedBillReceipt,
  verifyPaymentProofToken,
  type ExtractedBillReceipt,
} from './paymentProof.ts';
import type { SavedBrandCatalog, StoreSchedule } from '../types/order.ts';

dotenv.config();

const MAX_LOGIN_ATTEMPTS = 30;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

interface StoredAdminCredential {
  username: string;
  passwordHash: string;
  claimedAt: number;
}

interface StoredServerState {
  schedule: StoreSchedule | null;
  activeCatalog: SavedBrandCatalog | null;
  brandLibrary: SavedBrandCatalog[];
}

interface AuthedRequest extends Request {
  adminUsername?: string;
  adminJti?: string;
}

export interface CreateApiAppOptions {
  rootDir?: string;
}

function normalizeEnvValue(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getEnvAdminConfig(): { configured: boolean; username: string; password: string } {
  const envPass = normalizeEnvValue(process.env.ADMIN_PASSWORD);
  const envUser = normalizeEnvValue(process.env.ADMIN_USERNAME) || 'immdin';
  return {
    configured: envPass.length > 0,
    username: envUser,
    password: envPass,
  };
}

function resolveSessionSecret(): Buffer {
  const explicitSecret = normalizeEnvValue(process.env.ADMIN_SESSION_SECRET);
  if (explicitSecret) {
    return crypto.createHash('sha256').update(explicitSecret, 'utf8').digest();
  }
  // On serverless hosts (e.g. Vercel), derive a stable signing key from configured env credentials
  // so Admin Bearer tokens remain valid across cold starts without requiring a third env var.
  const envCfg = getEnvAdminConfig();
  if (envCfg.configured) {
    return crypto
      .createHash('sha256')
      .update(`buri-session-v1:${envCfg.username.toLowerCase()}:${envCfg.password}`, 'utf8')
      .digest();
  }
  return crypto.randomBytes(32);
}

function resolveDataDir(rootDir?: string): string {
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'buri-tabadi-data');
  }
  return path.resolve(rootDir || process.cwd(), '.buri-runtime');
}

export function createApiApp(options: CreateApiAppOptions = {}): Express {
  const app = express();
  app.set('trust proxy', 1);
  const standardJsonParser = express.json({ limit: '512kb' });
  const billUploadJsonParser = express.json({ limit: '6mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/payments/verify-bill' || req.path === '/api/orders/sync') {
      billUploadJsonParser(req, res, next);
      return;
    }
    standardJsonParser(req, res, next);
  });

  const dataDir = resolveDataDir(options.rootDir);
  const adminCredFile = path.resolve(dataDir, 'admin-auth.json');
  const storeStateFile = path.resolve(dataDir, 'store-state.json');
  const sessionSecret = resolveSessionSecret();
  const revokedTokens = new Set<string>();
  const loginAttempts = new Map<string, { count: number; resetAt: number }>();

  function ensureDataDir() {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    }
  }

  function readClaimedAdmin(): StoredAdminCredential | null {
    try {
      if (!fs.existsSync(adminCredFile)) return null;
      const parsed = JSON.parse(fs.readFileSync(adminCredFile, 'utf8')) as Partial<StoredAdminCredential>;
      if (
        typeof parsed.username === 'string' &&
        typeof parsed.passwordHash === 'string' &&
        parsed.passwordHash.startsWith('scrypt$')
      ) {
        return {
          username: parsed.username,
          passwordHash: parsed.passwordHash,
          claimedAt: typeof parsed.claimedAt === 'number' ? parsed.claimedAt : Date.now(),
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  function writeClaimedAdminAtomic(cred: StoredAdminCredential): boolean {
    ensureDataDir();
    try {
      // O_EXCL atomic creation prevents race conditions on first-run claim
      const fd = fs.openSync(adminCredFile, 'wx', 0o600);
      try {
        fs.writeFileSync(fd, JSON.stringify(cred, null, 2), 'utf8');
      } finally {
        fs.closeSync(fd);
      }
      return true;
    } catch {
      return false;
    }
  }

  function readStoreState(): StoredServerState {
    try {
      if (!fs.existsSync(storeStateFile)) {
        return { schedule: null, activeCatalog: null, brandLibrary: [] };
      }
      const parsed = JSON.parse(fs.readFileSync(storeStateFile, 'utf8')) as Partial<StoredServerState>;
      return {
        schedule: parsed.schedule || null,
        activeCatalog: parsed.activeCatalog || null,
        brandLibrary: Array.isArray(parsed.brandLibrary) ? parsed.brandLibrary : [],
      };
    } catch {
      return { schedule: null, activeCatalog: null, brandLibrary: [] };
    }
  }

  function writeStoreState(next: StoredServerState) {
    ensureDataDir();
    const tmpFile = `${storeStateFile}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, storeStateFile);
  }

  function extractBearerToken(req: Request): string {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return '';
    return header.slice('Bearer '.length).trim();
  }

  function checkRateLimit(req: Request): boolean {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = loginAttempts.get(ip);
    if (!record || now >= record.resetAt) {
      loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
      return true;
    }
    record.count += 1;
    return record.count <= MAX_LOGIN_ATTEMPTS;
  }

  function resetRateLimit(req: Request) {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    loginAttempts.delete(ip);
  }

  function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const token = extractBearerToken(req);
    const check = verifySessionToken(token, sessionSecret, revokedTokens);
    if (!check.valid) {
      res.status(401).json({ error: 'Phiên đăng nhập Admin đã hết hạn hoặc không hợp lệ.' });
      return;
    }
    req.adminUsername = check.username;
    req.adminJti = check.jti;
    next();
  }

  // ==================== PUBLIC STOREFRONT STATE (ZERO PII) ====================
  app.get('/api/store/state', (_req, res) => {
    const state = readStoreState();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      schedule: state.schedule,
      activeCatalog: state.activeCatalog,
    });
  });

  // ==================== SERVER-SIDE GOOGLE APPS SCRIPT ORDER SYNC PROXY ====================
  app.post('/api/orders/sync', async (req, res) => {
    const rawGasUrl = typeof req.body?.gasUrl === 'string' ? req.body.gasUrl.trim() : '';
    const payload = req.body?.payload;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawGasUrl);
    } catch {
      res.status(400).json({ ok: false, message: 'Link Google Apps Script không hợp lệ.' });
      return;
    }

    if (
      parsedUrl.protocol !== 'https:' ||
      parsedUrl.hostname !== 'script.google.com' ||
      !parsedUrl.pathname.startsWith('/macros/s/') ||
      !parsedUrl.pathname.endsWith('/exec')
    ) {
      res.status(400).json({
        ok: false,
        message: 'Chỉ hỗ trợ link Web App chính thức từ Google Apps Script (https://script.google.com/macros/s/.../exec).',
      });
      return;
    }

    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ ok: false, message: 'Thiếu dữ liệu đơn hàng cần đồng bộ.' });
      return;
    }

    const orderPayload = payload as Record<string, unknown>;
    const orderCode = typeof orderPayload.order_code === 'string' ? orderPayload.order_code.trim() : '';
    const orderSubtotal = Math.round(Number(orderPayload.order_subtotal || 0));
    const paymentProofToken =
      typeof req.body?.paymentProofToken === 'string' ? req.body.paymentProofToken.trim() : '';

    // Optional verified bill image forwarded to Apps Script to auto-save in Google Drive & link on Sheet
    const rawBillImage =
      req.body?.billImage && typeof req.body.billImage === 'object'
        ? (req.body.billImage as Record<string, unknown>)
        : null;
    let validatedBillBase64 = '';
    let validatedBillMime = '';
    if (rawBillImage && typeof rawBillImage.base64 === 'string' && rawBillImage.base64.trim()) {
      const candidateBase64 = rawBillImage.base64.trim();
      const candidateMime =
        typeof rawBillImage.mimeType === 'string' ? rawBillImage.mimeType.trim().toLowerCase() : 'image/jpeg';
      const normalizedMime = candidateMime === 'image/jpg' ? 'image/jpeg' : candidateMime;
      if (
        !['image/jpeg', 'image/png', 'image/webp'].includes(normalizedMime) ||
        candidateBase64.length > 5_500_000 ||
        !/^[A-Za-z0-9+/=]+$/.test(candidateBase64)
      ) {
        res.status(400).json({
          ok: false,
          message: 'Ảnh bill đính kèm không đúng định dạng hoặc vượt quá dung lượng cho phép.',
        });
        return;
      }
      validatedBillBase64 = candidateBase64;
      validatedBillMime = normalizedMime;
    }

    const proofCheck = verifyPaymentProofToken(
      paymentProofToken,
      sessionSecret,
      orderCode,
      orderSubtotal,
      validatedBillBase64 || undefined
    );
    if (!proofCheck.valid) {
      res.status(403).json({
        ok: false,
        message: proofCheck.error,
      });
      return;
    }

    const rows = Array.isArray(orderPayload.sheet_rows)
      ? orderPayload.sheet_rows
      : Array.isArray(orderPayload.rows)
        ? orderPayload.rows
        : [];
    if (
      orderPayload.daThanhToanDu !== true ||
      orderSubtotal <= 0 ||
      proofCheck.payload.verifiedAmount < orderSubtotal ||
      rows.length === 0
    ) {
      res.status(400).json({
        ok: false,
        message: 'Đơn hàng chưa đạt điều kiện chuyển khoản đủ 100% hoặc không có sản phẩm.',
      });
      return;
    }

    const safeFileExt =
      validatedBillMime === 'image/png' ? 'png' : validatedBillMime === 'image/webp' ? 'webp' : 'jpg';
    const safeOrderCodeFile = orderCode.replace(/[^A-Za-z0-9_-]/g, '') || 'ORDER';

    // Bind server-verified amount, transaction reference & verified bill image before forwarding to Google Sheet
    const verifiedOrderPayload: Record<string, unknown> = {
      ...orderPayload,
      paid_amount: proofCheck.payload.verifiedAmount,
      tx_ref: proofCheck.payload.txRef || orderPayload.tx_ref || '',
      verification_method: proofCheck.payload.method,
      ...(validatedBillBase64
        ? {
            bill_image_base64: validatedBillBase64,
            bill_image_mime: validatedBillMime,
            bill_file_name: `${safeOrderCodeFile}.${safeFileExt}`,
          }
        : {}),
    };

    try {
      const gasRes = await fetch(parsedUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(verifiedOrderPayload),
        redirect: 'follow',
      });

      const rawText = await gasRes.text();
      let json: Record<string, unknown> | null = null;
      try {
        json = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        json = null;
      }

      if (!gasRes.ok || !json) {
        res.status(502).json({
          ok: false,
          message:
            'Google Apps Script chưa phản hồi JSON hợp lệ. Hãy kiểm tra quyền Web App (Who has access: Anyone) và URL /exec.',
        });
        return;
      }

      if (json.ok === false) {
        res.status(400).json({
          ok: false,
          message: String(json.message || 'Google Sheet từ chối ghi đơn hàng.'),
        });
        return;
      }

      if (typeof json.rows_written === 'number' && json.rows_written <= 0) {
        res.status(502).json({
          ok: false,
          message:
            'Apps Script đã nhận yêu cầu nhưng ghi 0 dòng vào Sheet. Hãy cập nhật mã Apps Script mới nhất và bấm Deploy → New version.',
        });
        return;
      }

      res.json({
        ok: true,
        rows_written: typeof json.rows_written === 'number' ? json.rows_written : rows.length,
        bill_url: typeof json.bill_url === 'string' ? json.bill_url : '',
        message: String(
          json.message ||
            `Đã ghi ${rows.length} dòng đơn hàng vào tab "${String(orderPayload.sheet_tab || 'Ăn Khoai Môn')}" trên Google Sheet.`
        ),
      });
    } catch {
      res.status(502).json({
        ok: false,
        message: 'Không thể kết nối từ máy chủ tới Google Apps Script lúc này. Vui lòng thử lại sau vài giây.',
      });
    }
  });

  // ==================== SERVER-SIDE AI BILL VERIFICATION (GEMINI VISION) ====================
  app.post('/api/payments/verify-bill', express.json({ limit: '6mb' }), async (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        verified: false,
        message: 'Bạn kiểm tra bill quá nhiều lần liên tiếp. Vui lòng đợi vài phút rồi thử lại.',
      });
      return;
    }

    const apiKey = normalizeEnvValue(process.env.GEMINI_API_KEY);
    if (!apiKey) {
      res.status(503).json({
        verified: false,
        message:
          'Hệ thống AI kiểm tra bill chưa được cấu hình GEMINI_API_KEY trên server. Vui lòng liên hệ chủ shop.',
      });
      return;
    }

    const orderCode = typeof req.body?.orderCode === 'string' ? req.body.orderCode.trim() : '';
    const expectedAmount = Math.round(Number(req.body?.expectedAmount || 0));
    const expectedBankAccount =
      typeof req.body?.bankAccount === 'string' ? req.body.bankAccount.trim().slice(0, 32) : '9898902025';
    const expectedBankHolder =
      typeof req.body?.bankHolder === 'string'
        ? req.body.bankHolder.trim().slice(0, 80)
        : 'NGUYEN MY DUYEN';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';

    if (!/^[A-Za-z0-9_-]{3,40}$/.test(orderCode)) {
      res.status(400).json({ verified: false, message: 'Mã đơn hàng không hợp lệ.' });
      return;
    }
    if (!Number.isFinite(expectedAmount) || expectedAmount <= 0 || expectedAmount > 1_000_000_000) {
      res.status(400).json({ verified: false, message: 'Số tiền đơn hàng không hợp lệ.' });
      return;
    }
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mimeType)) {
      res.status(400).json({
        verified: false,
        message: 'Chỉ chấp nhận ảnh bill định dạng JPG, PNG hoặc WEBP.',
      });
      return;
    }
    if (!imageBase64 || imageBase64.length > 5_500_000 || !/^[A-Za-z0-9+/=]+$/.test(imageBase64)) {
      res.status(400).json({
        verified: false,
        message: 'Ảnh bill không hợp lệ hoặc dung lượng quá lớn. Hãy chọn ảnh chụp màn hình rõ nét.',
      });
      return;
    }

    const normalizedMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        generation_config: { thinking_level: 'low' },
        system_instruction:
          'Bạn là chuyên gia kiểm duyệt chống gian lận hóa đơn (bill) chuyển khoản ngân hàng Việt Nam (VCB, MB, Techcombank, BIDV, VietinBank, ACB, TPBank, VPBank, MoMo, ZaloPay...). ' +
          'Chỉ đánh dấu isBankTransferReceipt = true nếu ảnh THẬT SỰ là biên lai / màn hình kết quả giao dịch chuyển khoản ngân hàng hoặc ví điện tử. ' +
          'Mọi ảnh không phải bill (ảnh meme, ảnh chụp sản phẩm, ảnh mã QR chưa chuyển tiền, ảnh văn bản/quẻ bói, màn hình nhập lệnh chưa bấm xác nhận, ảnh cắt ghép/mờ không đọc được số tiền) PHẢI trả về isBankTransferReceipt = false hoặc isSuccessfulStatus = false. ' +
          'Trích xuất chính xác từng con số thực tế nhìn thấy trong ảnh, TUYỆT ĐỐI không tự suy diễn hay điền theo số tiền/mã đơn kỳ vọng.',
        input: [
          {
            type: 'image',
            mime_type: normalizedMime,
            data: imageBase64,
          },
          {
            type: 'text',
            text:
              'Hãy đọc và kiểm tra thật kỹ ảnh tải lên này. Trả về JSON gồm:\n' +
              '- isBankTransferReceipt: true nếu đúng là biên lai chuyển khoản ngân hàng/ví điện tử, ngược lại false.\n' +
              '- isSuccessfulStatus: true nếu bill thể hiện rõ giao dịch ĐÃ THÀNH CÔNG (Chuyển tiền thành công / Giao dịch thành công / Completed), false nếu đang chờ, lỗi, hoặc mới là màn hình xác nhận trước khi chuyển.\n' +
              '- detectedAmountVnd: số tiền chuyển khoản thực tế nhìn thấy trên bill tính bằng VND (số nguyên, ví dụ 91000; nếu không thấy trả về 0).\n' +
              '- detectedRecipientAccount: số tài khoản người nhận nhìn thấy trên bill (chuỗi rỗng nếu không thấy).\n' +
              '- detectedRecipientName: tên chủ tài khoản người nhận nhìn thấy trên bill (chuỗi rỗng nếu không thấy).\n' +
              '- detectedMemo: toàn bộ nội dung/lời nhắn chuyển khoản nhìn thấy trên bill (chuỗi rỗng nếu không thấy).\n' +
              '- detectedTxRef: mã giao dịch/FT/mã tham chiếu ngân hàng nếu có (chuỗi rỗng nếu không thấy).\n' +
              '- rejectionReasonVi: nếu ảnh không hợp lệ, nêu rõ 1 câu tiếng Việt ngắn gọn lý do từ chối.',
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              isBankTransferReceipt: { type: 'boolean' },
              isSuccessfulStatus: { type: 'boolean' },
              detectedAmountVnd: { type: 'number' },
              detectedRecipientAccount: { type: 'string' },
              detectedRecipientName: { type: 'string' },
              detectedMemo: { type: 'string' },
              detectedTxRef: { type: 'string' },
              rejectionReasonVi: { type: 'string' },
            },
            required: [
              'isBankTransferReceipt',
              'isSuccessfulStatus',
              'detectedAmountVnd',
              'detectedRecipientAccount',
              'detectedRecipientName',
              'detectedMemo',
              'detectedTxRef',
              'rejectionReasonVi',
            ],
          },
        },
      });

      const rawOutput = interaction.output_text?.trim() || '';
      const extracted = JSON.parse(rawOutput) as ExtractedBillReceipt;

      const evaluation = evaluateExtractedBillReceipt(extracted, {
        orderCode,
        expectedAmount,
        expectedBankAccount,
        expectedBankHolder,
      });

      const paymentProofToken = evaluation.verified
        ? createPaymentProofToken(
            {
              orderCode,
              expectedAmount,
              verifiedAmount: evaluation.verifiedAmount,
              method: 'ai_bill',
              txRef: evaluation.txRef,
              billImageSha256: computeBillImageHash(imageBase64),
            },
            sessionSecret
          )
        : '';

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        verified: evaluation.verified,
        reasonCode: evaluation.reasonCode,
        verifiedAmount: evaluation.verifiedAmount,
        txRef: evaluation.txRef,
        paymentProofToken,
        message: evaluation.message,
      });
    } catch {
      res.status(502).json({
        verified: false,
        message:
          'Không thể đọc ảnh bill lúc này. Vui lòng chọn ảnh chụp màn hình bill rõ nét hơn rồi thử lại nha.',
      });
    }
  });

  // ==================== ADMIN AUTH STATUS ====================
  app.get('/api/admin/status', (req, res) => {
    const envCfg = getEnvAdminConfig();
    const claimed = readClaimedAdmin();
    const token = extractBearerToken(req);
    const verified = verifySessionToken(token, sessionSecret, revokedTokens);

    const mode: 'env_configured' | 'claimed' | 'needs_claim' = envCfg.configured
      ? 'env_configured'
      : claimed
        ? 'claimed'
        : 'needs_claim';

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      mode,
      authenticated: verified.valid,
      username: verified.valid ? verified.username : null,
    });
  });

  // ==================== ONE-TIME FIRST-RUN ADMIN CLAIM ====================
  app.post('/api/admin/claim', (req, res) => {
    const envCfg = getEnvAdminConfig();
    if (envCfg.configured || readClaimedAdmin()) {
      res.status(409).json({
        error: 'Tài khoản Admin đã được thiết lập trước đó. Vui lòng đăng nhập.',
        code: 'ALREADY_CONFIGURED',
      });
      return;
    }

    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Thử quá nhiều lần. Vui lòng đợi vài phút rồi thử lại.' });
      return;
    }

    const validation = validateAdminCredentialsInput(req.body?.username, req.body?.password);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const passwordHash = hashPassword(validation.password);
    const created = writeClaimedAdminAtomic({
      username: validation.username,
      passwordHash,
      claimedAt: Date.now(),
    });
    if (!created) {
      res.status(409).json({
        error: 'Tài khoản Admin đã được thiết lập trước đó. Vui lòng đăng nhập.',
        code: 'ALREADY_CONFIGURED',
      });
      return;
    }

    resetRateLimit(req);
    const token = createSessionToken(validation.username, sessionSecret);
    res.status(201).json({
      token,
      username: validation.username,
    });
  });

  // ==================== ADMIN ID + PASSWORD LOGIN ====================
  app.post('/api/admin/login', (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Thử đăng nhập quá nhiều lần. Vui lòng đợi vài phút.' });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!rawUsername || !rawPassword || rawUsername.length > 64 || rawPassword.length > 128) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ ID và mật khẩu Admin.' });
      return;
    }

    const envCfg = getEnvAdminConfig();
    if (envCfg.configured) {
      const userOk = safeStringEqual(rawUsername.toLowerCase(), envCfg.username.toLowerCase());
      const passOk =
        safeStringEqual(rawPassword, envCfg.password) ||
        safeStringEqual(rawPassword.trim(), envCfg.password);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Sai ID hoặc mật khẩu Admin. Hãy kiểm tra lại chữ hoa/thường và dấu chấm nha.' });
        return;
      }
      resetRateLimit(req);
      const token = createSessionToken(envCfg.username, sessionSecret);
      res.json({ token, username: envCfg.username });
      return;
    }

    const claimed = readClaimedAdmin();
    if (!claimed) {
      res.status(409).json({
        error: 'Chưa thiết lập tài khoản Admin lần đầu.',
        code: 'NEEDS_CLAIM',
      });
      return;
    }

    const userOk = safeStringEqual(rawUsername.toLowerCase(), claimed.username.toLowerCase());
    const passOk =
      verifyPassword(rawPassword, claimed.passwordHash) ||
      verifyPassword(rawPassword.trim(), claimed.passwordHash);
    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Sai ID hoặc mật khẩu Admin. Hãy kiểm tra lại chữ hoa/thường và dấu chấm nha.' });
      return;
    }

    resetRateLimit(req);
    const token = createSessionToken(claimed.username, sessionSecret);
    res.json({ token, username: claimed.username });
  });

  // ==================== ADMIN LOGOUT ====================
  app.post('/api/admin/logout', requireAdminAuth, (req: AuthedRequest, res) => {
    if (req.adminJti) {
      revokedTokens.add(req.adminJti);
    }
    res.json({ ok: true });
  });

  // ==================== PROTECTED ADMIN MUTATIONS ====================
  app.put('/api/admin/schedule', requireAdminAuth, (req: AuthedRequest, res) => {
    const result = sanitizeScheduleInput(req.body, req.adminUsername || 'admin');
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const state = readStoreState();
    const nextState: StoredServerState = {
      ...state,
      schedule: result.schedule,
    };
    writeStoreState(nextState);
    res.json({ schedule: result.schedule });
  });

  app.get('/api/admin/library', requireAdminAuth, (_req, res) => {
    const state = readStoreState();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ brands: state.brandLibrary });
  });

  app.post('/api/admin/library', requireAdminAuth, (req, res) => {
    const result = sanitizeBrandInput(req.body);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const state = readStoreState();
    const filtered = state.brandLibrary.filter((b) => b.brandId !== result.brand.brandId);
    const nextLibrary = [result.brand, ...filtered].slice(0, 50);
    writeStoreState({
      ...state,
      brandLibrary: nextLibrary,
    });
    res.json({ brand: result.brand, brands: nextLibrary });
  });

  app.post('/api/admin/active-catalog', requireAdminAuth, (req, res) => {
    const result = sanitizeBrandInput(req.body);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const state = readStoreState();
    const filtered = state.brandLibrary.filter((b) => b.brandId !== result.brand.brandId);
    const nextLibrary = [result.brand, ...filtered].slice(0, 50);
    writeStoreState({
      ...state,
      activeCatalog: result.brand,
      brandLibrary: nextLibrary,
    });
    res.json({ activeCatalog: result.brand, brands: nextLibrary });
  });

  app.delete('/api/admin/library/:brandId', requireAdminAuth, (req, res) => {
    const brandId = String(req.params.brandId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(brandId)) {
      res.status(400).json({ error: 'Mã hãng không hợp lệ.' });
      return;
    }
    const state = readStoreState();
    const nextLibrary = state.brandLibrary.filter((b) => b.brandId !== brandId);
    writeStoreState({
      ...state,
      brandLibrary: nextLibrary,
    });
    res.json({ brands: nextLibrary });
  });

  return app;
}
