import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  createSessionToken,
  hashPassword,
  safeStringEqual,
  sanitizeBrandInput,
  sanitizeScheduleInput,
  validateAdminCredentialsInput,
  verifyPassword,
  verifySessionToken,
} from './src/server/adminAuth.ts';
import type { SavedBrandCatalog, StoreSchedule } from './src/types/order.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const ADMIN_CRED_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const STORE_STATE_FILE = path.resolve(DATA_DIR, 'store-state.json');

// Session signing secret: read from env or generate ephemeral CSPRNG key in memory
const SESSION_SECRET: Buffer = process.env.ADMIN_SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.ADMIN_SESSION_SECRET, 'utf8').digest()
  : crypto.randomBytes(32);

const revokedTokens = new Set<string>();

// Simple per-IP brute-force protection for login/claim endpoints
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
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

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function readClaimedAdmin(): StoredAdminCredential | null {
  try {
    if (!fs.existsSync(ADMIN_CRED_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(ADMIN_CRED_FILE, 'utf8')) as Partial<StoredAdminCredential>;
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
    const fd = fs.openSync(ADMIN_CRED_FILE, 'wx', 0o600);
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
    if (!fs.existsSync(STORE_STATE_FILE)) {
      return { schedule: null, activeCatalog: null, brandLibrary: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(STORE_STATE_FILE, 'utf8')) as Partial<StoredServerState>;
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
  const tmpFile = `${STORE_STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, STORE_STATE_FILE);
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

interface AuthedRequest extends Request {
  adminUsername?: string;
  adminJti?: string;
}

function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const check = verifySessionToken(token, SESSION_SECRET, revokedTokens);
  if (!check.valid) {
    res.status(401).json({ error: 'Phiên đăng nhập Admin đã hết hạn hoặc không hợp lệ.' });
    return;
  }
  req.adminUsername = check.username;
  req.adminJti = check.jti;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // ==================== PUBLIC STOREFRONT STATE (ZERO PII) ====================
  app.get('/api/store/state', (_req, res) => {
    const state = readStoreState();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      schedule: state.schedule,
      activeCatalog: state.activeCatalog,
    });
  });

  // ==================== ADMIN AUTH STATUS ====================
  app.get('/api/admin/status', (req, res) => {
    const envCfg = getEnvAdminConfig();
    const claimed = readClaimedAdmin();
    const token = extractBearerToken(req);
    const verified = verifySessionToken(token, SESSION_SECRET, revokedTokens);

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
    const token = createSessionToken(validation.username, SESSION_SECRET);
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
      const token = createSessionToken(envCfg.username, SESSION_SECRET);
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
    const token = createSessionToken(claimed.username, SESSION_SECRET);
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

  // ==================== VITE DEV / STATIC PROD ====================
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist', 'index.html'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Buri Tabadi server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
