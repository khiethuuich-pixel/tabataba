import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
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
  app.use(express.json({ limit: '512kb' }));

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
