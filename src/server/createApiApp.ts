import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  ADMIN_SESSION_TTL_MS,
  createSessionToken,
  hashPassword,
  parseCookieValue,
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
import {
  buildVaultItemFromVerifiedOrder,
  parseAllowedGasUrl,
  renderAdminAppsScript,
  resolveConfinedFilePath,
  resolveGasVaultKey,
  sanitizeCloudVaultItem,
  sanitizeCloudVaultItems,
  sanitizeVaultCreateInput,
  sanitizeVaultPatchInput,
} from './vaultLogic.ts';
import {
  applyOrderOverrideToAdminOrder,
  applyOrderOverrideToTrackedOrder,
  buildAdminOrderItemsSummary,
  buildOrderOverrideKey,
  extractMaskedCustomerIdentity,
  findMatchingOrderOverride,
  parseAllowedGoogleSheetId,
  parseCsvMatrix,
  parseSheetRowsToTrackedOrders,
  sanitizeAdminOrdersFromApi,
  sanitizeAdminOrderUpdateInput,
  sanitizeOrderOverridesList,
  sanitizeTrackedOrdersFromApi,
  type OrderOverrideRecord,
} from './orderTracking.ts';
import {
  mergeServerStoreStates,
  normalizeServerBrandControls,
  validateOrderAvailability,
  type ServerStoreStateSnapshot,
} from './storeGuard.ts';
import {
  readOrderOverridesFromRedis,
  readStoreStateFromRedis,
  resolveRedisConfigFromEnv,
  saveOrderOverridesToRedis,
  saveStoreStateToRedis,
  type RedisRestConfig,
} from './redisStore.ts';
import {
  BURI_APPS_SCRIPT_CODE,
  DEFAULT_SHOP_SETTINGS,
  LEGACY_RETIRED_GAS_URLS,
  LEGACY_RETIRED_SHEET_IDS,
} from '../data/catalog.ts';
import type {
  AdminVaultItem,
  RuleEntry,
  RulePage,
  SavedBrandCatalog,
  ShopSettings,
  StoreSchedule,
} from '../types/order.ts';

dotenv.config();

const MAX_LOGIN_ATTEMPTS = 30;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const ADMIN_SESSION_COOKIE_NAME = 'buri_admin_session';
const ADMIN_SESSION_MAX_AGE_SEC = Math.floor(ADMIN_SESSION_TTL_MS / 1000);

interface StoredAdminCredential {
  username: string;
  passwordHash: string;
  claimedAt: number;
}

interface StoredServerState {
  schedule: StoreSchedule | null;
  activeCatalog: SavedBrandCatalog | null;
  shopSettings: Partial<ShopSettings> | null;
  ruleDeck: RulePage[] | null;
}

interface AuthedRequest extends Request {
  adminUsername?: string;
  adminJti?: string;
}

export interface CreateApiAppOptions {
  rootDir?: string;
  defaultGasUrl?: string;
  gasFetch?: typeof fetch;
  redisConfig?: RedisRestConfig | null;
  redisFetch?: typeof fetch;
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

function resolveSessionSecret(dataDir: string): Buffer {
  const explicitSecret = normalizeEnvValue(process.env.ADMIN_SESSION_SECRET);
  if (explicitSecret) {
    return crypto.createHash('sha256').update(explicitSecret, 'utf8').digest();
  }
  // On serverless/multi-instance hosts (Vercel, Cloud Run), derive a stable signing key from
  // server-side env secrets so Admin tokens remain valid across replicas and cold starts.
  const envCfg = getEnvAdminConfig();
  if (envCfg.configured) {
    return crypto
      .createHash('sha256')
      .update(`buri-session-v1:${envCfg.username.toLowerCase()}:${envCfg.password}`, 'utf8')
      .digest();
  }
  const explicitVaultKey = normalizeEnvValue(process.env.GAS_VAULT_KEY);
  if (explicitVaultKey.length >= 16) {
    return crypto
      .createHash('sha256')
      .update(`buri-session-vault-v1:${explicitVaultKey}`, 'utf8')
      .digest();
  }
  if (process.env.VERCEL || process.env.K_SERVICE) {
    const serverGeminiKey = normalizeEnvValue(process.env.GEMINI_API_KEY);
    if (serverGeminiKey.length >= 16) {
      return crypto
        .createHash('sha256')
        .update(`buri-session-runtime-v1:${serverGeminiKey}`, 'utf8')
        .digest();
    }
  }
  // In local/preview runtimes without env secrets, persist a generated key inside dataDir
  // so gasVaultKey does not rotate randomly across server restarts.
  const secretFile = path.resolve(dataDir, 'session-secret.hex');
  try {
    if (fs.existsSync(secretFile)) {
      const hex = fs.readFileSync(secretFile, 'utf8').trim();
      if (/^[a-f0-9]{64}$/i.test(hex)) {
        return Buffer.from(hex, 'hex');
      }
    }
    const generated = crypto.randomBytes(32);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    }
    fs.writeFileSync(secretFile, generated.toString('hex'), { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32);
  }
}

function resolveDataDir(rootDir?: string): string {
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'buri-tabadi-data');
  }
  const preferred = path.resolve(rootDir || process.cwd(), '.buri-runtime');
  try {
    if (!fs.existsSync(preferred)) {
      fs.mkdirSync(preferred, { recursive: true, mode: 0o700 });
    }
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    return path.join(os.tmpdir(), 'buri-tabadi-data');
  }
}

export function createApiApp(options: CreateApiAppOptions = {}): Express {
  const app = express();
  app.set('trust proxy', 1);
  const standardJsonParser = express.json({ limit: '512kb' });
  const billUploadJsonParser = express.json({ limit: '6mb' });
  app.use((req, res, next) => {
    if (
      req.path === '/api/payments/verify-bill' ||
      req.path === '/api/orders/sync' ||
      req.path === '/api/admin/vault'
    ) {
      billUploadJsonParser(req, res, next);
      return;
    }
    standardJsonParser(req, res, next);
  });

  const dataDir = resolveDataDir(options.rootDir);
  const adminCredFile = path.resolve(dataDir, 'admin-auth.json');
  const storeStateFile = path.resolve(dataDir, 'store-state.json');
  const vaultFile = path.resolve(dataDir, 'admin-vault.json');
  const orderOverridesFile = path.resolve(dataDir, 'order-overrides.json');
  const vaultImagesDir = path.resolve(dataDir, 'vault-images');

  function readLocalOrderOverrides(): OrderOverrideRecord[] {
    try {
      if (!fs.existsSync(orderOverridesFile)) return [];
      const raw = JSON.parse(fs.readFileSync(orderOverridesFile, 'utf8'));
      return sanitizeOrderOverridesList(raw);
    } catch {
      return [];
    }
  }

  function writeLocalOrderOverrides(overrides: OrderOverrideRecord[]): void {
    try {
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
      }
      fs.writeFileSync(orderOverridesFile, JSON.stringify(overrides.slice(0, 500)), { mode: 0o600 });
    } catch {
      // Ignore ephemeral cache write failures
    }
  }

  async function readEffectiveOrderOverrides(): Promise<{
    overrides: OrderOverrideRecord[];
    backend: 'redis' | 'local';
  }> {
    const local = readLocalOrderOverrides();
    if (redisConfig) {
      const remote = await readOrderOverridesFromRedis(redisConfig, redisFetchImpl);
      if (remote.ok) {
        const cleanRemote = sanitizeOrderOverridesList(remote.overrides);
        return { overrides: cleanRemote, backend: 'redis' };
      }
    }
    return { overrides: local, backend: 'local' };
  }

  async function saveEffectiveOrderOverrides(
    overrides: OrderOverrideRecord[]
  ): Promise<{ ok: boolean; storageMode: 'redis_overlay' | 'local_overlay'; message: string }> {
    const clean = sanitizeOrderOverridesList(overrides);
    writeLocalOrderOverrides(clean);
    if (redisConfig) {
      const remoteRes = await saveOrderOverridesToRedis(redisConfig, clean, redisFetchImpl);
      return {
        ok: remoteRes.ok,
        storageMode: 'redis_overlay',
        message: remoteRes.message,
      };
    }
    return {
      ok: true,
      storageMode: 'local_overlay',
      message: process.env.VERCEL
        ? 'Đã lưu tạm trên server web (khuyên gắn Upstash Redis miễn phí trên Vercel hoặc cập nhật Apps Script khi có máy tính để lưu vĩnh viễn).'
        : 'Đã lưu thay đổi đơn hàng trên máy chủ web (chưa cần deploy lại Apps Script).',
    };
  }
  const sessionSecret = resolveSessionSecret(dataDir);
  const gasVaultKey = resolveGasVaultKey(sessionSecret, normalizeEnvValue(process.env.GAS_VAULT_KEY));
  const fetchImpl = options.gasFetch || fetch;
  const redisConfig =
    options.redisConfig !== undefined ? options.redisConfig : resolveRedisConfigFromEnv();
  const redisFetchImpl = options.redisFetch || fetch;
  const rawFallbackGas = parseAllowedGasUrl(
    options.defaultGasUrl || normalizeEnvValue(process.env.GOOGLE_APPS_SCRIPT_URL)
  );
  const fallbackGasUrl =
    rawFallbackGas && !LEGACY_RETIRED_GAS_URLS.has(rawFallbackGas)
      ? rawFallbackGas
      : DEFAULT_SHOP_SETTINGS.gasUrl;
  const revokedTokens = new Set<string>();
  const loginAttempts = new Map<string, { count: number; resetAt: number }>();

  interface GasVaultCallResult {
    ok: boolean;
    supported: boolean;
    unauthorized?: boolean;
    json?: Record<string, unknown>;
    message?: string;
  }

  function resolveEffectiveGasUrl(rawGasUrl: unknown): string | null {
    const savedGasRaw = parseAllowedGasUrl(readStoreState().shopSettings?.gasUrl);
    const savedGasUrl = savedGasRaw && !LEGACY_RETIRED_GAS_URLS.has(savedGasRaw) ? savedGasRaw : null;
    const requestedRaw = parseAllowedGasUrl(rawGasUrl);
    const requested = requestedRaw && !LEGACY_RETIRED_GAS_URLS.has(requestedRaw) ? requestedRaw : null;
    if (savedGasUrl && (!requested || requested === DEFAULT_SHOP_SETTINGS.gasUrl)) {
      return savedGasUrl;
    }
    return requested || savedGasUrl || parseAllowedGasUrl(fallbackGasUrl);
  }

  function resolveOrderSyncSheetTab(
    rawTab: unknown,
    explicitBrandControls?: ShopSettings['brandControls']
  ): string {
    const trimmed = typeof rawTab === 'string' ? rawTab.trim().slice(0, 80) : '';
    const savedControls = explicitBrandControls ?? readStoreState().shopSettings?.brandControls;
    const defaultControls = DEFAULT_SHOP_SETTINGS.brandControls || {};
    const anKhoaiMonEnabled =
      savedControls && savedControls.brand_an_khoai_mon
        ? savedControls.brand_an_khoai_mon.enabled !== false
        : defaultControls.brand_an_khoai_mon?.enabled !== false;

    if (!trimmed || trimmed.toLowerCase() === 'khoadmin') {
      return DEFAULT_SHOP_SETTINGS.sheetTab;
    }
    if (!anKhoaiMonEnabled && trimmed.toLowerCase() === 'ăn khoai môn') {
      return DEFAULT_SHOP_SETTINGS.sheetTab;
    }
    return trimmed;
  }

  const STORE_STATE_CACHE_TTL_MS = 8_000;
  let storeStateCache: {
    gasUrl: string;
    fetchedAtMs: number;
    supported: boolean;
    state: Partial<ServerStoreStateSnapshot> | null;
  } | null = null;

  interface GasStoreStateCallResult {
    ok: boolean;
    supported: boolean;
    storageMode: 'apps_script' | 'needs_script_update' | 'key_mismatch' | 'error';
    state: Partial<ServerStoreStateSnapshot> | null;
    message: string;
  }

  async function callGasStoreState(
    rawGasUrl: unknown,
    action: 'store_state_get' | 'store_state_save',
    payload: Record<string, unknown> = {}
  ): Promise<GasStoreStateCallResult> {
    const allowedUrl = resolveEffectiveGasUrl(rawGasUrl);
    if (!allowedUrl) {
      return {
        ok: false,
        supported: false,
        storageMode: 'error',
        state: null,
        message: 'Chưa cấu hình link Google Apps Script hợp lệ.',
      };
    }

    try {
      const response = await fetchImpl(allowedUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action,
          ...(action === 'store_state_save' ? { vault_key: gasVaultKey } : {}),
          ...payload,
        }),
        redirect: 'follow',
      });
      const text = await response.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = null;
      }

      if (!response.ok || !parsed) {
        return {
          ok: false,
          supported: false,
          storageMode: 'error',
          state: null,
          message: 'Google Apps Script chưa phản hồi JSON hợp lệ khi đồng bộ cài đặt đóng/mở hãng.',
        };
      }

      if (parsed.code === 'UNAUTHORIZED_VAULT_KEY') {
        return {
          ok: false,
          supported: true,
          storageMode: 'key_mismatch',
          state: null,
          message: String(
            parsed.message ||
              'Khóa bảo mật Google Drive trong Apps Script chưa khớp. Hãy copy lại Mã Apps Script v4 trong tab Admin và bấm Deploy phiên bản mới.'
          ),
        };
      }

      if (parsed.store_state_supported !== true) {
        return {
          ok: false,
          supported: false,
          storageMode: 'needs_script_update',
          state: null,
          message:
            'Chưa gắn Vercel Redis nên chưa lưu bền vững trên Vercel. Vào Vercel → Storage → Upstash Redis (Free) để tự lưu vĩnh viễn (khỏi cần copy Apps Script).',
        };
      }

      if (parsed.ok === false) {
        return {
          ok: false,
          supported: true,
          storageMode: 'error',
          state: null,
          message: String(parsed.message || 'Không thể lưu trạng thái đóng/mở hãng lên Apps Script.'),
        };
      }

      const remoteState: Partial<ServerStoreStateSnapshot> = {
        shopSettings:
          parsed.shopSettings && typeof parsed.shopSettings === 'object' && !Array.isArray(parsed.shopSettings)
            ? (parsed.shopSettings as Partial<ShopSettings>)
            : null,
        schedule:
          parsed.schedule && typeof parsed.schedule === 'object' && !Array.isArray(parsed.schedule)
            ? (parsed.schedule as StoreSchedule)
            : null,
        ruleDeck:
          Array.isArray(parsed.ruleDeck) && parsed.ruleDeck.length > 0
            ? (parsed.ruleDeck as RulePage[])
            : null,
      };
      return {
        ok: true,
        supported: true,
        storageMode: 'apps_script',
        state: remoteState,
        message: 'Đã lưu bền vững trên Google Apps Script.',
      };
    } catch {
      return {
        ok: false,
        supported: false,
        storageMode: 'error',
        state: null,
        message: 'Không thể kết nối Google Apps Script để đồng bộ trạng thái đóng/mở hãng.',
      };
    }
  }

  let redisStateCache: {
    fetchedAtMs: number;
    state: Partial<ServerStoreStateSnapshot> | null;
  } | null = null;
  const REDIS_CACHE_TTL_MS = 3_000;

  async function getEffectiveStoreState(
    rawGasUrl?: unknown,
    opts?: { forceFresh?: boolean }
  ): Promise<StoredServerState> {
    const localState = readStoreState();

    // 1. Primary durable backend: Upstash Redis / Vercel KV (zero Apps Script copy/paste needed)
    if (redisConfig) {
      const now = Date.now();
      if (
        !opts?.forceFresh &&
        redisStateCache &&
        now - redisStateCache.fetchedAtMs < REDIS_CACHE_TTL_MS
      ) {
        return mergeServerStoreStates(localState, redisStateCache.state);
      }

      const redisRes = await readStoreStateFromRedis(redisConfig, redisFetchImpl);
      if (redisRes.ok) {
        redisStateCache = {
          fetchedAtMs: now,
          state: redisRes.state,
        };
        if (redisRes.state) {
          const merged = mergeServerStoreStates(localState, redisRes.state);
          try {
            writeStoreState(merged);
          } catch {
            // Ignore ephemeral cache write errors
          }
          return merged;
        }
      }
      return localState;
    }

    // 2. Fallback backend: Google Apps Script v4 PropertiesService + local cache
    const effectiveGasUrl = resolveEffectiveGasUrl(rawGasUrl);
    if (!effectiveGasUrl) {
      return localState;
    }

    const now = Date.now();
    if (
      !opts?.forceFresh &&
      storeStateCache &&
      storeStateCache.gasUrl === effectiveGasUrl &&
      now - storeStateCache.fetchedAtMs < STORE_STATE_CACHE_TTL_MS
    ) {
      return mergeServerStoreStates(localState, storeStateCache.state);
    }

    const remoteRes = await callGasStoreState(effectiveGasUrl, 'store_state_get');
    storeStateCache = {
      gasUrl: effectiveGasUrl,
      fetchedAtMs: now,
      supported: remoteRes.supported,
      state: remoteRes.ok ? remoteRes.state : null,
    };

    if (!remoteRes.ok || !remoteRes.state) {
      return localState;
    }

    const merged = mergeServerStoreStates(localState, remoteRes.state);
    try {
      writeStoreState(merged);
    } catch {
      // Ignore ephemeral cache write errors
    }
    return merged;
  }

  async function persistStoreState(
    partial: {
      shopSettings?: Partial<ShopSettings>;
      schedule?: StoreSchedule;
      ruleDeck?: RulePage[];
    },
    gasUrlHint?: string
  ): Promise<{ cloudSynced: boolean; cloudStorageMode: string; cloudMessage: string }> {
    const now = Date.now();
    if (redisConfig) {
      const redisWrite = await saveStoreStateToRedis(redisConfig, partial, redisFetchImpl);
      if (redisWrite.ok) {
        redisStateCache = {
          fetchedAtMs: now,
          state: {
            ...redisStateCache?.state,
            ...(partial.shopSettings ? { shopSettings: partial.shopSettings } : {}),
            ...(partial.schedule ? { schedule: partial.schedule } : {}),
            ...(partial.ruleDeck ? { ruleDeck: partial.ruleDeck } : {}),
          },
        };
      }
      return {
        cloudSynced: redisWrite.ok,
        cloudStorageMode: redisWrite.storageMode,
        cloudMessage: redisWrite.message,
      };
    }

    const cloud = await callGasStoreState(gasUrlHint, 'store_state_save', partial);
    const resolvedGasUrl = resolveEffectiveGasUrl(gasUrlHint);
    if (resolvedGasUrl) {
      storeStateCache = {
        gasUrl: resolvedGasUrl,
        fetchedAtMs: now,
        supported: cloud.supported,
        state:
          cloud.ok && cloud.state
            ? cloud.state
            : {
                ...storeStateCache?.state,
                ...(partial.shopSettings ? { shopSettings: partial.shopSettings } : {}),
                ...(partial.schedule ? { schedule: partial.schedule } : {}),
                ...(partial.ruleDeck ? { ruleDeck: partial.ruleDeck } : {}),
              },
      };
    }
    return {
      cloudSynced: cloud.ok,
      cloudStorageMode: cloud.storageMode,
      cloudMessage: cloud.message,
    };
  }

  async function callGasVault(
    rawGasUrl: unknown,
    action: string,
    payload: Record<string, unknown> = {}
  ): Promise<GasVaultCallResult> {
    const allowedUrl = resolveEffectiveGasUrl(rawGasUrl);
    if (!allowedUrl) {
      return { ok: false, supported: false, message: 'Chưa cấu hình link Google Apps Script hợp lệ.' };
    }
    try {
      const response = await fetchImpl(allowedUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action,
          vault_key: gasVaultKey,
          ...payload,
        }),
        redirect: 'follow',
      });
      const text = await response.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = null;
      }
      if (!response.ok || !parsed) {
        return {
          ok: false,
          supported: false,
          message: 'Google Apps Script chưa phản hồi JSON hợp lệ.',
        };
      }
      if (parsed.code === 'UNAUTHORIZED_VAULT_KEY') {
        return {
          ok: false,
          supported: true,
          unauthorized: true,
          json: parsed,
          message: String(
            parsed.message ||
              'Khóa bảo mật Kho Admin trong Apps Script chưa khớp. Hãy copy lại Mã Apps Script v4 trong tab Admin và bấm Deploy phiên bản mới.'
          ),
        };
      }
      const supported =
        parsed.vault_supported === true ||
        (typeof parsed.version === 'string' && parsed.version.includes('vault')) ||
        (action === 'vault_get_image' && parsed.ok === true);
      if (!supported) {
        return {
          ok: false,
          supported: false,
          json: parsed,
          message:
            'Google Apps Script đang ở bản v3 (chỉ hỗ trợ ảnh bill trên Sheet). Hãy cập nhật Mã Apps Script v4 để lưu vĩnh viễn Kho Admin không bị mất trên Vercel.',
        };
      }
      if (parsed.ok === false) {
        return {
          ok: false,
          supported: true,
          json: parsed,
          message: String(parsed.message || 'Thao tác Kho Admin trên Google Sheet thất bại.'),
        };
      }
      return { ok: true, supported: true, json: parsed };
    } catch {
      return {
        ok: false,
        supported: false,
        message: 'Không thể kết nối tới Google Apps Script lúc này.',
      };
    }
  }

  function sanitizeGoogleDriveUrl(raw: unknown): string {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return '';
      if (parsed.hostname.toLowerCase() !== 'drive.google.com') return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }

  function sanitizeDriveBrandList(rawBrands: unknown): SavedBrandCatalog[] {
    if (!Array.isArray(rawBrands)) return [];
    const cleaned: SavedBrandCatalog[] = [];
    for (const entry of rawBrands.slice(0, 80)) {
      const check = sanitizeBrandInput(entry);
      if (!check.ok) continue;
      const rawObj = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      const updatedAtMs = Number(rawObj.updatedAtMs);
      const driveFileUrl = sanitizeGoogleDriveUrl(rawObj.driveFileUrl);
      cleaned.push({
        ...check.brand,
        updatedAtMs: Number.isFinite(updatedAtMs) && updatedAtMs > 0 ? updatedAtMs : check.brand.updatedAtMs,
        isBuiltIn: false,
        ...(driveFileUrl ? { driveFileUrl } : {}),
      });
    }
    return cleaned.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  }

  interface GasBrandLibraryCallResult {
    ok: boolean;
    storageMode: 'google_drive' | 'needs_script_update' | 'key_mismatch' | 'drive_error';
    brands: SavedBrandCatalog[];
    brand?: SavedBrandCatalog;
    folderName: string;
    folderUrl: string;
    message: string;
  }

  async function callGasBrandLibrary(
    rawGasUrl: unknown,
    action: 'brand_library_list' | 'brand_library_save' | 'brand_library_delete',
    payload: Record<string, unknown> = {}
  ): Promise<GasBrandLibraryCallResult> {
    const defaultFolderName = 'Buri Tabadi - Thu Vien Hang';
    const allowedUrl = resolveEffectiveGasUrl(rawGasUrl);
    if (!allowedUrl) {
      return {
        ok: false,
        storageMode: 'drive_error',
        brands: [],
        folderName: defaultFolderName,
        folderUrl: '',
        message: 'Chưa cấu hình link Google Apps Script hợp lệ để lưu vào Google Drive của hutiuxaobo@gmail.com.',
      };
    }

    try {
      const response = await fetchImpl(allowedUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action,
          vault_key: gasVaultKey,
          ...payload,
        }),
        redirect: 'follow',
      });
      const text = await response.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = null;
      }

      if (!response.ok || !parsed) {
        return {
          ok: false,
          storageMode: 'drive_error',
          brands: [],
          folderName: defaultFolderName,
          folderUrl: '',
          message: 'Google Apps Script chưa phản hồi JSON hợp lệ khi kết nối Google Drive của hutiuxaobo@gmail.com.',
        };
      }

      if (parsed.code === 'UNAUTHORIZED_VAULT_KEY') {
        return {
          ok: false,
          storageMode: 'key_mismatch',
          brands: [],
          folderName: defaultFolderName,
          folderUrl: '',
          message: String(
            parsed.message ||
              'Khóa bảo mật Google Drive trong Apps Script chưa khớp. Hãy copy lại Mã Apps Script v4 trong tab Admin và bấm Deploy phiên bản mới (New version).'
          ),
        };
      }

      if (parsed.code === 'OWNER_MISMATCH') {
        return {
          ok: false,
          storageMode: 'drive_error',
          brands: [],
          folderName: defaultFolderName,
          folderUrl: '',
          message: String(
            parsed.message || 'Apps Script chưa chạy bằng tài khoản Google hutiuxaobo@gmail.com.'
          ),
        };
      }

      if (parsed.brand_library_supported !== true) {
        return {
          ok: false,
          storageMode: 'needs_script_update',
          brands: [],
          folderName: defaultFolderName,
          folderUrl: '',
          message:
            'Bản Google Apps Script đang chạy chưa bật lưu Thư viện hãng lên Google Drive của hutiuxaobo@gmail.com. Hãy mở tab "Mã Apps Script", copy dán đè vào Apps Script → bấm Run hàm capQuyenDriveVaSheet → Deploy → Manage deployments → Edit → chọn New version → Deploy.',
        };
      }

      const folderName =
        typeof parsed.folder_name === 'string' && parsed.folder_name.trim()
          ? parsed.folder_name.trim()
          : defaultFolderName;
      const folderUrl = sanitizeGoogleDriveUrl(parsed.folder_url);

      if (parsed.ok === false) {
        return {
          ok: false,
          storageMode: 'drive_error',
          brands: [],
          folderName,
          folderUrl,
          message: String(parsed.message || 'Không thể đồng bộ Thư viện hãng với Google Drive lúc này.'),
        };
      }

      const brands = sanitizeDriveBrandList(parsed.brands);
      const singleCheck = parsed.brand ? sanitizeBrandInput(parsed.brand) : null;
      const singleDriveUrl =
        parsed.brand && typeof parsed.brand === 'object'
          ? sanitizeGoogleDriveUrl((parsed.brand as Record<string, unknown>).driveFileUrl)
          : '';
      const brand =
        singleCheck && singleCheck.ok
          ? {
              ...singleCheck.brand,
              isBuiltIn: false,
              ...(singleDriveUrl ? { driveFileUrl: singleDriveUrl } : {}),
            }
          : undefined;

      return {
        ok: true,
        storageMode: 'google_drive',
        brands,
        brand,
        folderName,
        folderUrl,
        message: `Đang lưu trực tiếp trên Google Drive của hutiuxaobo@gmail.com (thư mục "${folderName}"), không lưu trên web.`,
      };
    } catch {
      return {
        ok: false,
        storageMode: 'drive_error',
        brands: [],
        folderName: defaultFolderName,
        folderUrl: '',
        message: 'Không thể kết nối tới Google Drive của hutiuxaobo@gmail.com qua Apps Script lúc này.',
      };
    }
  }

  function mergeVaultLists(cloudItems: AdminVaultItem[], localItems: AdminVaultItem[]): AdminVaultItem[] {
    const byId = new Map<string, AdminVaultItem>();
    for (const item of localItems) {
      byId.set(item.itemId, item);
    }
    for (const item of cloudItems) {
      const local = byId.get(item.itemId);
      if (!local || item.updatedAtMs >= local.updatedAtMs) {
        byId.set(item.itemId, {
          ...local,
          ...item,
          hasServerImage: Boolean(item.hasServerImage || local?.hasServerImage),
          imageUrl: item.imageUrl || local?.imageUrl || '',
          billDriveUrl: item.billDriveUrl || local?.billDriveUrl || '',
        });
      } else {
        byId.set(item.itemId, {
          ...item,
          ...local,
          hasServerImage: Boolean(local.hasServerImage || item.hasServerImage),
          imageUrl: local.imageUrl || item.imageUrl || '',
          billDriveUrl: local.billDriveUrl || item.billDriveUrl || '',
        });
      }
    }
    return Array.from(byId.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  function ensureDataDir() {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    }
  }

  function ensureVaultImagesDir() {
    ensureDataDir();
    if (!fs.existsSync(vaultImagesDir)) {
      fs.mkdirSync(vaultImagesDir, { recursive: true, mode: 0o700 });
    }
  }

  interface StoredVaultEntry extends AdminVaultItem {
    serverImageFile?: string;
    serverImageMime?: string;
  }

  function readVaultEntries(): StoredVaultEntry[] {
    try {
      if (!fs.existsSync(vaultFile)) return [];
      const parsed = JSON.parse(fs.readFileSync(vaultFile, 'utf8'));
      return Array.isArray(parsed) ? (parsed as StoredVaultEntry[]) : [];
    } catch {
      return [];
    }
  }

  function writeVaultEntries(entries: StoredVaultEntry[]) {
    ensureDataDir();
    const tmpFile = `${vaultFile}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(entries.slice(0, 300), null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpFile, vaultFile);
  }

  function saveVaultImageFile(itemId: string, ext: string, base64: string): string | null {
    ensureVaultImagesDir();
    const fileName = `${itemId}.${ext}`;
    const targetPath = resolveConfinedFilePath(vaultImagesDir, fileName);
    if (!targetPath) return null;
    fs.writeFileSync(targetPath, Buffer.from(base64, 'base64'), { mode: 0o600 });
    return fileName;
  }

  function removeVaultImageFile(fileName?: string) {
    if (!fileName) return;
    const targetPath = resolveConfinedFilePath(vaultImagesDir, fileName);
    if (!targetPath) return;
    try {
      if (fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  function toPublicAdminVaultItem(entry: StoredVaultEntry): AdminVaultItem {
    const { serverImageFile: _f, serverImageMime: _m, ...rest } = entry;
    return {
      ...rest,
      hasServerImage: Boolean(entry.serverImageFile),
    };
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
        return { schedule: null, activeCatalog: null, shopSettings: null, ruleDeck: null };
      }
      const parsed = JSON.parse(fs.readFileSync(storeStateFile, 'utf8')) as Partial<StoredServerState>;
      return {
        schedule: parsed.schedule || null,
        activeCatalog: parsed.activeCatalog || null,
        shopSettings:
          parsed.shopSettings && typeof parsed.shopSettings === 'object' ? parsed.shopSettings : null,
        ruleDeck:
          Array.isArray(parsed.ruleDeck) && parsed.ruleDeck.length > 0 ? parsed.ruleDeck : null,
      };
    } catch {
      return { schedule: null, activeCatalog: null, shopSettings: null, ruleDeck: null };
    }
  }

  function writeStoreState(next: StoredServerState) {
    ensureDataDir();
    const tmpFile = `${storeStateFile}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, storeStateFile);
  }

  function isHttpsRequest(req: Request): boolean {
    if (req.secure) return true;
    const forwardedProto = req.headers['x-forwarded-proto'];
    const proto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
    return typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https';
  }

  function buildAdminSessionCookieHeader(req: Request, value: string, maxAgeSec: number): string {
    const parts = [
      `${ADMIN_SESSION_COOKIE_NAME}=${value}`,
      'Path=/',
      `Max-Age=${maxAgeSec}`,
      'HttpOnly',
    ];
    if (isHttpsRequest(req)) {
      parts.push('Secure', 'SameSite=None', 'Partitioned');
    } else {
      parts.push('SameSite=Lax');
    }
    return parts.join('; ');
  }

  function setAdminSessionCookie(req: Request, res: Response, token: string) {
    res.append('Set-Cookie', buildAdminSessionCookieHeader(req, token, ADMIN_SESSION_MAX_AGE_SEC));
  }

  function clearAdminSessionCookie(req: Request, res: Response) {
    res.append('Set-Cookie', buildAdminSessionCookieHeader(req, '', 0));
  }

  function isTrustedOriginHeader(req: Request): boolean {
    const originHeader = req.headers.origin;
    if (typeof originHeader !== 'string' || !originHeader.trim()) {
      return false;
    }
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      const fwdHostRaw = req.headers['x-forwarded-host'];
      const fwdHost = (Array.isArray(fwdHostRaw) ? fwdHostRaw[0] : fwdHostRaw || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      const host = (req.headers.host || '').trim().toLowerCase();
      return Boolean(originHost && (originHost === fwdHost || originHost === host));
    } catch {
      return false;
    }
  }

  function isTrustedSameOriginMutation(req: Request): boolean {
    const xrw = req.headers['x-requested-with'];
    if (typeof xrw === 'string' && xrw.trim().length > 0) {
      return true;
    }
    return isTrustedOriginHeader(req);
  }

  function extractAdminTokenCandidates(req: Request): Array<{ token: string; via: 'header' | 'cookie' }> {
    const candidates: Array<{ token: string; via: 'header' | 'cookie' }> = [];
    const seen = new Set<string>();
    const pushCandidate = (token: string, via: 'header' | 'cookie') => {
      if (token && !seen.has(token)) {
        seen.add(token);
        candidates.push({ token, via });
      }
    };

    const customHeader = req.headers['x-admin-token'];
    const customToken = Array.isArray(customHeader)
      ? (customHeader[0] || '').trim()
      : typeof customHeader === 'string'
        ? customHeader.trim()
        : '';
    if (customToken) {
      pushCandidate(customToken, 'header');
    }
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const bearerToken = authHeader.slice('Bearer '.length).trim();
      if (bearerToken) {
        pushCandidate(bearerToken, 'header');
      }
    }
    const cookieToken = parseCookieValue(req.headers.cookie, ADMIN_SESSION_COOKIE_NAME);
    if (cookieToken) {
      pushCandidate(cookieToken, 'cookie');
    }
    return candidates;
  }

  function verifyAdminRequest(
    req: Request
  ): { valid: true; username: string; jti: string; token: string; via: 'header' | 'cookie' } | { valid: false } {
    for (const candidate of extractAdminTokenCandidates(req)) {
      const check = verifySessionToken(candidate.token, sessionSecret, revokedTokens);
      if (check.valid) {
        return {
          ...check,
          token: candidate.token,
          via: candidate.via,
        };
      }
    }
    return { valid: false };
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
    const check = verifyAdminRequest(req);
    if (!check.valid) {
      res.status(401).json({ error: 'Phiên đăng nhập Admin đã hết hạn hoặc không hợp lệ.' });
      return;
    }
    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
    if (check.via === 'cookie' && isMutation && !isTrustedSameOriginMutation(req)) {
      res.status(403).json({ error: 'Yêu cầu không hợp lệ (Origin không khớp).' });
      return;
    }
    req.adminUsername = check.username;
    req.adminJti = check.jti;
    next();
  }

  // ==================== PUBLIC STOREFRONT STATE (ZERO PII) ====================
  app.get('/api/store/state', async (_req, res) => {
    const state = await getEffectiveStoreState();
    let safeShopSettings = state.shopSettings;
    if (safeShopSettings) {
      const nextGasUrl =
        safeShopSettings.gasUrl && LEGACY_RETIRED_GAS_URLS.has(safeShopSettings.gasUrl.trim())
          ? DEFAULT_SHOP_SETTINGS.gasUrl
          : safeShopSettings.gasUrl;
      const nextSheetId =
        safeShopSettings.sheetId && LEGACY_RETIRED_SHEET_IDS.has(safeShopSettings.sheetId.trim())
          ? DEFAULT_SHOP_SETTINGS.sheetId
          : safeShopSettings.sheetId;
      if (nextGasUrl !== safeShopSettings.gasUrl || nextSheetId !== safeShopSettings.sheetId) {
        safeShopSettings = {
          ...safeShopSettings,
          ...(nextGasUrl ? { gasUrl: nextGasUrl } : {}),
          ...(nextSheetId ? { sheetId: nextSheetId } : {}),
        };
      }
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      schedule: state.schedule,
      activeCatalog: state.activeCatalog,
      shopSettings: safeShopSettings,
      ruleDeck: state.ruleDeck,
    });
  });

  // ==================== SERVER-SIDE GOOGLE APPS SCRIPT ORDER SYNC PROXY ====================
  app.post('/api/orders/sync', async (req, res) => {
    const rawGasUrl = typeof req.body?.gasUrl === 'string' ? req.body.gasUrl.trim() : '';
    const effectiveGasUrl = resolveEffectiveGasUrl(rawGasUrl) || rawGasUrl;
    const payload = req.body?.payload;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(effectiveGasUrl);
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
    let validatedBillThumbBase64 = '';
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

      if (typeof rawBillImage.thumbnailBase64 === 'string' && rawBillImage.thumbnailBase64.trim()) {
        const candidateThumb = rawBillImage.thumbnailBase64.trim();
        if (candidateThumb.length <= 250_000 && /^[A-Za-z0-9+/=]+$/.test(candidateThumb)) {
          validatedBillThumbBase64 = candidateThumb;
        }
      }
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
      proofCheck.payload.verifiedAmount !== orderSubtotal ||
      rows.length === 0
    ) {
      res.status(400).json({
        ok: false,
        message: 'Đơn hàng chưa khớp chính xác 100% số tiền chuyển khoản hoặc không có sản phẩm.',
      });
      return;
    }

    // Server-side enforcement: reject orders for closed store or hidden/upcoming/expired brands
    const effectiveState = await getEffectiveStoreState(effectiveGasUrl, {
      forceFresh: Boolean(redisConfig),
    });
    const savedStateGasUrl = parseAllowedGasUrl(effectiveState.shopSettings?.gasUrl);
    if (savedStateGasUrl && !LEGACY_RETIRED_GAS_URLS.has(savedStateGasUrl)) {
      parsedUrl = new URL(savedStateGasUrl);
    }
    const availabilityCheck = validateOrderAvailability({
      rows,
      schedule: effectiveState.schedule,
      shopSettings: effectiveState.shopSettings,
      activeCatalog: effectiveState.activeCatalog,
      nowMs: Date.now(),
    });
    if (!availabilityCheck.ok) {
      res.status(409).json({
        ok: false,
        code: availabilityCheck.code || 'BRAND_UNAVAILABLE',
        message:
          availabilityCheck.message ||
          'Đơn hàng chứa sản phẩm thuộc hãng chưa mở hoặc đã đóng nhận order.',
      });
      return;
    }

    const safeFileExt =
      validatedBillMime === 'image/png' ? 'png' : validatedBillMime === 'image/webp' ? 'webp' : 'jpg';
    const safeOrderCodeFile = orderCode.replace(/[^A-Za-z0-9_-]/g, '') || 'ORDER';

    const effectiveSheetTab = resolveOrderSyncSheetTab(
      orderPayload.sheet_tab,
      normalizeServerBrandControls(
        effectiveState.shopSettings?.brandControls,
        DEFAULT_SHOP_SETTINGS.brandControls
      )
    );

    // Bind server-verified amount, transaction reference & verified bill image before forwarding to Google Sheet
    const verifiedOrderPayload: Record<string, unknown> = {
      ...orderPayload,
      sheet_tab: effectiveSheetTab,
      paid_amount: proofCheck.payload.verifiedAmount,
      tx_ref: proofCheck.payload.txRef || orderPayload.tx_ref || '',
      verification_method: proofCheck.payload.method,
      ...(validatedBillBase64
        ? {
            bill_image_base64: validatedBillBase64,
            ...(validatedBillThumbBase64 ? { bill_thumbnail_base64: validatedBillThumbBase64 } : {}),
            bill_image_mime: validatedBillMime,
            bill_file_name: `${safeOrderCodeFile}.${safeFileExt}`,
          }
        : {}),
    };

    try {
      const gasRes = await fetchImpl(parsedUrl.toString(), {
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
        const rawErrMsg = String(json.raw_error || json.message || 'Google Sheet từ chối ghi đơn hàng.');
        const runningMail = typeof json.running_email === 'string' ? json.running_email.trim() : '';
        const shortGasSuffix = parsedUrl.pathname.slice(-16);
        const isPermissionDenied =
          json.code === 'SHEET_PERMISSION_DENIED' ||
          /permission to access the requested document|do not have permission/i.test(rawErrMsg);
        res.status(400).json({
          ok: false,
          message: isPermissionDenied
            ? `Apps Script (${shortGasSuffix}${runningMail ? ` · mail chạy: ${runningMail}` : ''}) chưa có quyền ghi vào Google Sheet (${rawErrMsg}). Hãy vào Deploy → Manage deployments → Edit → chọn Execute as: Me (hutiuxaobo@gmail.com) và Who has access: Anyone → Version: New version → Deploy, sau đó dán đúng link /exec mới vào Cài đặt Admin → Sheet & VietQR rồi bấm Lưu cài đặt.`
            : rawErrMsg,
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

      const syncedBillUrl = typeof json.bill_url === 'string' ? json.bill_url : '';

      // Automatically archive verified customer order & bill image into Admin-only private vault
      try {
        const existingEntries = readVaultEntries();
        const duplicateIdx = orderCode
          ? existingEntries.findIndex(
              (entry) => entry.orderCode && entry.orderCode.toUpperCase() === orderCode.toUpperCase()
            )
          : -1;
        if (duplicateIdx === -1) {
          const draftVaultItem = buildVaultItemFromVerifiedOrder({
            orderCode,
            customerName: typeof orderPayload.customer_name === 'string' ? orderPayload.customer_name : '',
            customerContact:
              typeof orderPayload.customer_contact === 'string' ? orderPayload.customer_contact : '',
            customerNote: typeof orderPayload.customer_note === 'string' ? orderPayload.customer_note : '',
            verifiedAmount: proofCheck.payload.verifiedAmount,
            txRef: proofCheck.payload.txRef || String(orderPayload.tx_ref || ''),
            rows,
            billDriveUrl: syncedBillUrl,
            hasServerImage: Boolean(validatedBillBase64),
          });
          let savedFileName: string | undefined;
          if (validatedBillBase64) {
            const storedName = saveVaultImageFile(draftVaultItem.itemId, safeFileExt, validatedBillBase64);
            if (storedName) savedFileName = storedName;
          }
          const entry: StoredVaultEntry = {
            ...draftVaultItem,
            hasServerImage: Boolean(savedFileName),
            ...(savedFileName
              ? { serverImageFile: savedFileName, serverImageMime: validatedBillMime || 'image/jpeg' }
              : {}),
          };
          writeVaultEntries([entry, ...existingEntries]);
        }
      } catch {
        // Never fail a synced customer order if local archive write encounters an error
      }

      res.json({
        ok: true,
        rows_written: typeof json.rows_written === 'number' ? json.rows_written : rows.length,
        bill_url: syncedBillUrl,
        message: String(
          json.message ||
            `Đã ghi ${rows.length} dòng đơn hàng vào tab "${effectiveSheetTab}" trên Google Sheet.`
        ),
      });
    } catch {
      res.status(502).json({
        ok: false,
        message: 'Không thể kết nối từ máy chủ tới Google Apps Script lúc này. Vui lòng thử lại sau vài giây.',
      });
    }
  });

  // ==================== CHECK LIVE GOOGLE APPS SCRIPT VERSION ====================
  app.post('/api/orders/check-gas', async (req, res) => {
    const rawGasUrl = typeof req.body?.gasUrl === 'string' ? req.body.gasUrl.trim() : '';
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawGasUrl);
    } catch {
      res.status(400).json({ ok: false, billImageSupported: false, message: 'Link Google Apps Script không hợp lệ.' });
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
        billImageSupported: false,
        message: 'Link phải có dạng https://script.google.com/macros/s/.../exec',
      });
      return;
    }

    try {
      const gasRes = await fetchImpl(parsedUrl.toString(), {
        method: 'GET',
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
        res.json({
          ok: false,
          billImageSupported: false,
          message:
            'Google Apps Script chưa trả về dữ liệu JSON hợp lệ. Hãy kiểm tra mục "Who has access" đang chọn "Anyone" rồi bấm Deploy lại.',
        });
        return;
      }

      const billImageSupported = json.bill_image_supported === true;
      const vaultSupported = json.vault_supported === true;
      const trackerSupported = json.tracker_supported === true;
      const ownerEmail = typeof json.owner_email === 'string' ? json.owner_email.trim() : '';
      const expectedOwnerEmail =
        typeof json.expected_owner_email === 'string' && json.expected_owner_email.trim()
          ? json.expected_owner_email.trim()
          : 'hutiuxaobo@gmail.com';
      const ownerEmailMatched =
        json.owner_email_matched === false
          ? false
          : ownerEmail
            ? ownerEmail.toLowerCase() === expectedOwnerEmail.toLowerCase()
            : true;
      const spreadsheetId = parseAllowedGoogleSheetId(json.spreadsheet_id) || '';
      const spreadsheetName = typeof json.spreadsheet_name === 'string' ? json.spreadsheet_name.trim() : '';
      const sheetAccessible = json.sheet_accessible !== false;
      const sheetError = typeof json.sheet_error === 'string' ? json.sheet_error.trim() : '';
      const version = typeof json.version === 'string' ? json.version : '';

      if (!ownerEmailMatched) {
        res.json({
          ok: true,
          billImageSupported,
          vaultSupported,
          trackerSupported,
          ownerEmail,
          expectedOwnerEmail,
          ownerEmailMatched: false,
          sheetAccessible,
          spreadsheetId,
          version,
          message: `Apps Script hiện đang chạy bằng mail ${ownerEmail}, chưa phải ${expectedOwnerEmail}! Hãy đăng nhập Google bằng mail ${expectedOwnerEmail}, mở Google Sheet của mail đó, dán Mã Apps Script v4 và Deploy link Web App mới.`,
        });
        return;
      }

      if (!sheetAccessible) {
        res.json({
          ok: true,
          billImageSupported,
          vaultSupported,
          trackerSupported,
          ownerEmail,
          expectedOwnerEmail,
          ownerEmailMatched: true,
          sheetAccessible: false,
          sheetError,
          spreadsheetId,
          version,
          message: `Apps Script chưa có quyền mở Google Sheet của ${expectedOwnerEmail}${sheetError ? ` (${sheetError})` : ''}! Hãy vào Apps Script bằng mail ${expectedOwnerEmail} → bấm Run hàm capQuyenDriveVaSheet → vào Deploy → Manage deployments → Edit → chọn Execute as: Me (${expectedOwnerEmail}) và Who has access: Anyone → Version: New version → Deploy.`,
        });
        return;
      }

      const sheetLayoutV2 = json.sheet_layout === 'v2_formatted';
      const brandLibrarySupported = json.brand_library_supported === true;
      const storeStateSupported = json.store_state_supported === true;
      const shopNoteSupported = json.shop_note_supported === true;
      const orderEditSupported = json.order_edit_supported === true;
      const brandLibraryDriveFolder =
        typeof json.brand_library_drive_folder === 'string' ? json.brand_library_drive_folder.trim() : '';

      if (billImageSupported && vaultSupported && trackerSupported && !sheetLayoutV2) {
        res.json({
          ok: true,
          billImageSupported: true,
          vaultSupported: true,
          trackerSupported: true,
          brandLibrarySupported,
          storeStateSupported,
          shopNoteSupported,
          orderEditSupported,
          sheetLayoutV2: false,
          ownerEmail,
          expectedOwnerEmail,
          ownerEmailMatched: true,
          sheetAccessible: true,
          spreadsheetId,
          spreadsheetName,
          version,
          message:
            'Link Web App này VẪN ĐANG CHẠY PHIÊN BẢN CŨ (chưa bật chống trôi đơn xuống dưới dòng HOÀN TIỀN)! Hãy vào Apps Script → Deploy → Manage deployments → bấm cây bút Edit đúng link này → đổi ô Version thành "New version" → bấm Deploy (hoặc nếu bạn đã tạo link /exec mới thì dán link mới vào ô trên rồi bấm Lưu).',
        });
        return;
      }

      if (billImageSupported && vaultSupported && trackerSupported) {
        const accountNote = ownerEmail
          ? ` (Google Drive & Sheet của ${ownerEmail}${spreadsheetName ? ` · File "${spreadsheetName}"` : ''})`
          : ` (tài khoản mục tiêu: ${expectedOwnerEmail})`;
        const driveLibNote = brandLibrarySupported
          ? ` + Thư viện hãng lưu trực tiếp trên Google Drive (${brandLibraryDriveFolder || 'Buri Tabadi - Thu Vien Hang'}).`
          : ' (Lưu ý: muốn bật lưu Thư viện hãng trực tiếp lên Google Drive, hãy copy lại Mã Apps Script v4 mới nhất và bấm Deploy -> New version).';
        const orderEditNote = orderEditSupported && shopNoteSupported
          ? ' + Đã bật Sửa đơn Admin & cột P Ghi chú shop.'
          : ' (Lưu ý: copy lại Mã Apps Script v4 mới nhất và bấm Deploy -> New version để bật Sửa đơn trực tiếp & cột P Ghi chú shop.)';
        const storeStateNote = redisConfig
          ? ' + Đang lưu trạng thái đóng/mở hãng bền vững trên Vercel Redis (không cần cập nhật Apps Script).'
          : storeStateSupported
            ? ' + Đồng bộ bền vững trạng thái đóng/mở hãng trên Apps Script.'
            : ' (Lưu ý: gắn Upstash Redis trong Vercel → Storage để lưu vĩnh viễn trạng thái đóng/mở hãng mà không cần copy Apps Script.)';
        res.json({
          ok: true,
          billImageSupported: true,
          vaultSupported: true,
          trackerSupported: true,
          brandLibrarySupported,
          storeStateSupported,
          shopNoteSupported,
          orderEditSupported,
          sheetLayoutV2: true,
          ownerEmail,
          expectedOwnerEmail,
          ownerEmailMatched: true,
          sheetAccessible: true,
          spreadsheetId,
          spreadsheetName,
          version,
          message: `Đã kết nối chuẩn bản v4 mới nhất${accountNote}! Đơn mới tự ghi nối tiếp phía trên dòng Tổng số món + Ảnh bill hiện cột N + Tab 5 Theo dõi đơn đồng bộ trực tiếp.${orderEditNote}${driveLibNote}${storeStateNote}`,
        });
        return;
      }

      if (billImageSupported && vaultSupported) {
        res.json({
          ok: true,
          billImageSupported: true,
          vaultSupported: true,
          trackerSupported: false,
          version,
          message:
            'Đã có ảnh bill cột N & Kho Admin, nhưng cần cập nhật lại Mã Apps Script v4 mới nhất (Deploy → New version) để bật đồng bộ trực tiếp Tab 5 Theo dõi đơn hàng từ Google Sheet.',
        });
        return;
      }

      if (billImageSupported) {
        res.json({
          ok: true,
          billImageSupported: true,
          vaultSupported: false,
          trackerSupported: false,
          version,
          message:
            'Đã có ảnh bill ở cột N (bản v3), nhưng chưa bật Kho Admin & Tab 5 Theo dõi đơn! Hãy copy Mã Apps Script v4 ở tab "Mã Apps Script" và bấm Deploy → New version.',
        });
        return;
      }

      const remoteHint = typeof json.message === 'string' ? ` (Phản hồi hiện tại: "${json.message}")` : '';
      res.json({
        ok: true,
        billImageSupported: false,
        vaultSupported: false,
        version: version || 'legacy',
        message:
          'Link Apps Script hiện tại đang chạy BẢN CŨ nên chưa có cột Hình Bill CK và Kho Admin!' +
          remoteHint +
          ' Hãy copy toàn bộ mã ở tab "Mã Apps Script", dán đè vào Apps Script rồi bấm Deploy → Manage deployments → Edit (bút chì) → Version: New version → Deploy.',
      });
    } catch {
      res.status(502).json({
        ok: false,
        billImageSupported: false,
        message: 'Không thể kiểm tra link Apps Script lúc này. Vui lòng thử lại sau vài giây.',
      });
    }
  });

  // ==================== PUBLIC PRIVACY-SAFE ORDER TRACKING (TAB 5) ====================
  app.get('/api/orders/track', async (req, res) => {
    const rawTab = typeof req.query.sheetTab === 'string' ? req.query.sheetTab.trim().slice(0, 80) : '';
    const sheetTab =
      !rawTab || rawTab.toLowerCase() === 'khoadmin' ? DEFAULT_SHOP_SETTINGS.sheetTab : rawTab;
    const allowedGasUrl = resolveEffectiveGasUrl(req.query.gasUrl);
    const savedSheetIdRaw = parseAllowedGoogleSheetId(readStoreState().shopSettings?.sheetId);
    const savedSheetId =
      savedSheetIdRaw && !LEGACY_RETIRED_SHEET_IDS.has(savedSheetIdRaw) ? savedSheetIdRaw : null;
    const requestedSheetIdRaw = parseAllowedGoogleSheetId(req.query.sheetId);
    const requestedSheetId =
      requestedSheetIdRaw && !LEGACY_RETIRED_SHEET_IDS.has(requestedSheetIdRaw)
        ? requestedSheetIdRaw
        : null;
    const allowedSheetId =
      requestedSheetId ||
      savedSheetId ||
      parseAllowedGoogleSheetId(DEFAULT_SHOP_SETTINGS.sheetId);

    res.setHeader('Cache-Control', 'no-store');
    const { overrides: activeOverrides } = await readEffectiveOrderOverrides();
    const applyPublicOverrides = (orders: ReturnType<typeof sanitizeTrackedOrdersFromApi>) => {
      if (activeOverrides.length === 0) return orders;
      return orders.map((ord) => {
        const matched = findMatchingOrderOverride(activeOverrides, {
          sheetTab: ord.sheetTab,
          trackedId: ord.id,
          maskedCustomerLabel: ord.maskedCustomerLabel,
          firstItemName: ord.items[0]?.productName || '',
        });
        return matched ? applyOrderOverrideToTrackedOrder(ord, matched) : ord;
      });
    };

    // 1. Primary path: Apps Script v4 privacy-safe public_order_tracker (works even when Google Sheet is Private)
    if (allowedGasUrl) {
      try {
        const gasRes = await fetchImpl(allowedGasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'public_order_tracker',
            sheet_tab: sheetTab,
          }),
          redirect: 'follow',
        });
        const text = await gasRes.text();
        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = JSON.parse(text) as Record<string, unknown>;
        } catch {
          parsed = null;
        }
        if (gasRes.ok && parsed && parsed.ok === true && parsed.tracker_supported === true) {
          const resolvedTab =
            typeof parsed.sheet_tab === 'string' && parsed.sheet_tab.trim()
              ? parsed.sheet_tab.trim().slice(0, 80)
              : sheetTab;
          const safeOrders = applyPublicOverrides(sanitizeTrackedOrdersFromApi(parsed.orders, resolvedTab));
          res.json({
            ok: true,
            source: 'apps_script',
            sheetTab: resolvedTab,
            updatedAtMs: Date.now(),
            orders: safeOrders,
          });
          return;
        }
      } catch {
        // Fall through to Google Sheet CSV fallback
      }
    }

    // 2. Fallback path: Server-side Google Sheet GViz CSV (strictly masked server-side before returning)
    if (allowedSheetId) {
      try {
        const csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(allowedSheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetTab)}`;
        const csvRes = await fetchImpl(csvUrl, {
          method: 'GET',
          redirect: 'follow',
        });
        const contentType = (csvRes.headers.get('content-type') || '').toLowerCase();
        const csvText = await csvRes.text();
        const looksLikeHtml = /^\s*<!doctype|^\s*<html/i.test(csvText);
        if (csvRes.ok && !looksLikeHtml && (contentType.includes('csv') || contentType.includes('text/plain') || csvText.includes(','))) {
          const matrix = parseCsvMatrix(csvText);
          const safeOrders = applyPublicOverrides(parseSheetRowsToTrackedOrders(matrix, sheetTab));
          res.json({
            ok: true,
            source: 'google_sheet_csv',
            sheetTab,
            updatedAtMs: Date.now(),
            orders: safeOrders,
          });
          return;
        }
      } catch {
        // Fall through to unavailable response
      }
    }

    res.json({
      ok: false,
      source: 'unavailable',
      sheetTab,
      updatedAtMs: Date.now(),
      orders: [],
      message:
        'Chưa đồng bộ được danh sách đơn từ Google Sheet. Chủ shop vui lòng cập nhật Mã Apps Script v4 mới nhất (Deploy → New version) trong Cài đặt Admin.',
    });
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

    const modelCandidates: Array<{ model: string; useLowThinking: boolean }> = [
      { model: 'gemini-helium', useLowThinking: true },
      { model: 'gemini-3.5-flash-lite', useLowThinking: false },
    ];

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });

    const billInput = [
      {
        type: 'image' as const,
        mime_type: normalizedMime,
        data: imageBase64,
      },
      {
        type: 'text' as const,
        text:
          'Hãy đọc và kiểm tra thật kỹ ảnh tải lên này. Trả về JSON gồm:\n' +
          '- isBankTransferReceipt: true nếu đúng là biên lai chuyển khoản ngân hàng/ví điện tử, ngược lại false.\n' +
          '- isSuccessfulStatus: true nếu bill thể hiện rõ giao dịch ĐÃ THÀNH CÔNG (Chuyển tiền thành công / Giao dịch thành công / Completed), false nếu đang chờ, lỗi, hoặc mới là màn hình xác nhận trước khi chuyển.\n' +
          '- detectedAmountVnd: số tiền chuyển khoản thực tế nhìn thấy trên bill tính bằng VND dưới dạng số nguyên dương (ví dụ thấy "-131,000 VND" hoặc "131.000đ" thì trả về 131000; KHÔNG lấy phí giao dịch 0đ hay số dư còn lại; nếu không thấy trả về 0).\n' +
          '- detectedRecipientAccount: số tài khoản người nhận nhìn thấy trên bill (chuỗi rỗng nếu không thấy).\n' +
          '- detectedRecipientName: tên chủ tài khoản người nhận nhìn thấy trên bill (chuỗi rỗng nếu không thấy).\n' +
          '- detectedMemo: chép NGUYÊN VĂN từng ký tự của toàn bộ nội dung/lời nhắn chuyển khoản nhìn thấy trên bill. LƯU Ý: ở các bill rút gọn không có nhãn (như nút lưu/chia sẻ ảnh của MB Bank), dòng chữ nằm ngay dưới số tài khoản người nhận (ví dụ dạng BT1912XXXX1234) CHÍNH LÀ nội dung chuyển khoản -> phải điền vào detectedMemo. Nếu xuống dòng thì nối liền lại; chuỗi rỗng nếu không thấy.\n' +
          '- detectedTxRef: mã giao dịch/FT/mã tham chiếu ngân hàng nếu bill có ghi riêng (chuỗi rỗng nếu bill không hiển thị mã giao dịch).\n' +
          '- rejectionReasonVi: nếu ảnh không hợp lệ, nêu rõ 1 câu tiếng Việt có dấu ngắn gọn lý do từ chối.',
      },
    ];

    const billSystemInstruction =
      'Bạn là hệ thống đọc và trích xuất thông tin hóa đơn (bill) chuyển khoản ngân hàng Việt Nam (VCB, MB Bank, Techcombank, BIDV, VietinBank, ACB, TPBank, VPBank, Agribank, Sacombank, VIB, Cake, Timo, MoMo, ZaloPay...). ' +
      'Đánh dấu isBankTransferReceipt = true cho mọi biên lai chuyển khoản thật từ app ngân hàng/ví điện tử, KỂ CẢ giao diện chia sẻ ảnh tối giản mới (ví dụ bill MB Bank nền xanh mờ dạng kính không ghi nhãn "Nội dung"/"Mã giao dịch", không hiện mã FT, có dòng cảnh báo mặc định của ngân hàng như "Giao dịch được xác nhận bởi MB. Vui lòng không chỉnh sửa hình ảnh này"). TUYỆT ĐỐI KHÔNG tự phán đoán bill thật là "giả mạo/chỉnh sửa" chỉ vì nền mờ, thiết kế hiện đại, hay thiếu nhãn. ' +
      'Chỉ đánh dấu isBankTransferReceipt = false nếu ảnh rõ ràng KHÔNG phải biên lai chuyển khoản (ảnh meme, ảnh sản phẩm, ảnh mã QR chưa chuyển tiền, ảnh văn bản/quẻ bói, đoạn chat, màn hình nhập lệnh chưa bấm xác nhận, hoặc ảnh bị cắt mất số tiền/thông tin người nhận). ' +
      'Đọc cực kỳ cẩn thận từng ký tự trong nội dung chuyển khoản (đặc biệt chữ thường/hoa giống nhau như q/g/p/b/d, 0/O, 1/I/l, 2/Z, 5/S, 8/B). Trích xuất chính xác từng con số/ký tự thực tế nhìn thấy trong ảnh, TUYỆT ĐỐI không tự suy diễn hay điền theo số tiền/mã đơn kỳ vọng.';

    const billResponseFormat = {
      type: 'text' as const,
      mime_type: 'application/json' as const,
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
    };

    let extracted: ExtractedBillReceipt | null = null;
    let usedModel = '';
    let lastErrorStatus = 0;
    let lastErrorName = '';
    let lastErrorMsg = '';

    for (const candidate of modelCandidates) {
      try {
        const interaction = await ai.interactions.create(
          {
            model: candidate.model,
            store: false,
            ...(candidate.useLowThinking ? { generation_config: { thinking_level: 'low' as const } } : {}),
            system_instruction: billSystemInstruction,
            input: billInput,
            response_format: billResponseFormat,
          },
          { timeout: 12_000, maxRetries: 0 }
        );

        const rawOutput = interaction.output_text?.trim() || '';
        const cleanJson = rawOutput
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        extracted = JSON.parse(cleanJson) as ExtractedBillReceipt;
        usedModel = candidate.model;
        break;
      } catch (err) {
        const errObj = err as { status?: number; statusCode?: number; name?: string; message?: string };
        lastErrorStatus = Number(errObj?.status ?? errObj?.statusCode ?? 0) || 0;
        lastErrorName = String(errObj?.name || 'Error');
        lastErrorMsg = String(errObj?.message || err || '').slice(0, 240);
        console.error('[verify-bill] model failed:', {
          model: candidate.model,
          status: lastErrorStatus,
          name: lastErrorName,
          message: lastErrorMsg,
        });
        if (lastErrorStatus === 401 || lastErrorStatus === 403) {
          break;
        }
      }
    }

    res.setHeader('Cache-Control', 'no-store');
    if (!extracted) {
      const isTimeout =
        lastErrorName === 'AbortError' ||
        lastErrorName === 'TimeoutError' ||
        lastErrorName === 'APIConnectionTimeoutError' ||
        lastErrorStatus === 408 ||
        lastErrorStatus === 504 ||
        /abort|timeout/i.test(lastErrorMsg);
      const isRateLimited = lastErrorStatus === 429;
      res.status(isTimeout ? 504 : isRateLimited ? 429 : 502).json({
        verified: false,
        message: isTimeout
          ? 'Hệ thống AI kiểm tra bill đang phản hồi chậm. Vui lòng thử tải lại ảnh bill sau ít giây (mã đơn của bạn vẫn được giữ nguyên).'
          : isRateLimited
            ? 'Hệ thống AI kiểm tra bill đang quá tải tạm thời. Vui lòng đợi vài giây rồi thử lại nha (mã đơn của bạn vẫn được giữ nguyên).'
            : 'Không thể đọc ảnh bill lúc này. Vui lòng chọn ảnh chụp màn hình bill rõ nét hơn rồi thử lại nha.',
      });
      return;
    }

    const evaluation = evaluateExtractedBillReceipt(extracted, {
      orderCode,
      expectedAmount,
      expectedBankAccount,
      expectedBankHolder,
    });

    if (!evaluation.verified) {
      console.warn('[verify-bill] rejected:', {
        model: usedModel,
        reasonCode: evaluation.reasonCode,
        orderCode,
        expectedAmount,
        isBankTransferReceipt: extracted.isBankTransferReceipt,
        isSuccessfulStatus: extracted.isSuccessfulStatus,
        detectedAmountVnd: extracted.detectedAmountVnd,
        detectedRecipientAccount: extracted.detectedRecipientAccount?.slice(0, 40),
        detectedRecipientName: extracted.detectedRecipientName?.slice(0, 60),
        detectedMemo: extracted.detectedMemo?.slice(0, 120),
      });
    }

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

    res.json({
      verified: evaluation.verified,
      reasonCode: evaluation.reasonCode,
      verifiedAmount: evaluation.verifiedAmount,
      txRef: evaluation.txRef,
      paymentProofToken,
      message: evaluation.message,
    });
  });

  // ==================== ADMIN AUTH STATUS ====================
  app.get('/api/admin/status', (req, res) => {
    const envCfg = getEnvAdminConfig();
    const claimed = readClaimedAdmin();
    const verified = verifyAdminRequest(req);

    const mode: 'env_configured' | 'claimed' | 'needs_claim' = envCfg.configured
      ? 'env_configured'
      : claimed
        ? 'claimed'
        : 'needs_claim';

    let restoredToken: string | null = null;
    if (verified.valid) {
      const hasOrigin = typeof req.headers.origin === 'string' && req.headers.origin.trim().length > 0;
      const allowTokenRestore = !hasOrigin || isTrustedOriginHeader(req);
      if (allowTokenRestore) {
        restoredToken = verified.token;
        // Refresh sliding 30-day HttpOnly cookie so active Admin stays signed in seamlessly
        setAdminSessionCookie(req, res, verified.token);
      }
    }

    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      mode,
      authenticated: verified.valid,
      username: verified.valid ? verified.username : null,
      storeStateBackend: redisConfig ? 'redis' : 'fallback',
      ...(restoredToken ? { token: restoredToken } : {}),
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
    const token = createSessionToken(validation.username, sessionSecret, ADMIN_SESSION_TTL_MS);
    setAdminSessionCookie(req, res, token);
    res.setHeader('Cache-Control', 'private, no-store');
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
      const token = createSessionToken(envCfg.username, sessionSecret, ADMIN_SESSION_TTL_MS);
      setAdminSessionCookie(req, res, token);
      res.setHeader('Cache-Control', 'private, no-store');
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
    const token = createSessionToken(claimed.username, sessionSecret, ADMIN_SESSION_TTL_MS);
    setAdminSessionCookie(req, res, token);
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ token, username: claimed.username });
  });

  // ==================== ADMIN LOGOUT ====================
  app.post('/api/admin/logout', (req: AuthedRequest, res) => {
    const check = verifyAdminRequest(req);
    if (check.valid) {
      if (check.via === 'cookie' && !isTrustedSameOriginMutation(req)) {
        res.status(403).json({ error: 'Yêu cầu đăng xuất không hợp lệ.' });
        return;
      }
      revokedTokens.add(check.jti);
    } else if (!isTrustedSameOriginMutation(req)) {
      res.status(401).json({ error: 'Phiên đăng nhập Admin đã hết hạn hoặc không hợp lệ.' });
      return;
    }
    clearAdminSessionCookie(req, res);
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ ok: true });
  });

  // ==================== PROTECTED ADMIN MUTATIONS ====================
  app.put('/api/admin/settings', requireAdminAuth, async (req: AuthedRequest, res) => {
    const raw = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
    if (!raw) {
      res.status(400).json({ error: 'Dữ liệu cài đặt shop không hợp lệ.' });
      return;
    }

    const rawGasUrl = typeof raw.gasUrl === 'string' ? raw.gasUrl.trim() : '';
    const validatedGasUrl = rawGasUrl ? parseAllowedGasUrl(rawGasUrl) : null;
    if (rawGasUrl && !validatedGasUrl) {
      res.status(400).json({
        error: 'Link Google Apps Script phải có dạng https://script.google.com/macros/s/.../exec',
      });
      return;
    }

    const rawSheetId = typeof raw.sheetId === 'string' ? raw.sheetId.trim() : '';
    const validatedSheetId = rawSheetId ? parseAllowedGoogleSheetId(rawSheetId) : null;
    if (rawSheetId && !validatedSheetId) {
      res.status(400).json({ error: 'Google Sheet ID không hợp lệ.' });
      return;
    }

    let sanitizedBrandControls: Record<string, { enabled: boolean; openAtMs?: number; closeAtMs?: number }> | undefined;
    if (raw.brandControls !== undefined) {
      if (!raw.brandControls || typeof raw.brandControls !== 'object' || Array.isArray(raw.brandControls)) {
        res.status(400).json({ error: 'Cấu hình bật/tắt hãng không hợp lệ.' });
        return;
      }
      const entries = Object.entries(raw.brandControls as Record<string, unknown>);
      if (entries.length > 40) {
        res.status(400).json({ error: 'Quá số lượng hãng cho phép.' });
        return;
      }
      sanitizedBrandControls = {};
      for (const [brandId, cfgRaw] of entries) {
        if (!/^[a-zA-Z0-9_-]{2,80}$/.test(brandId) || !cfgRaw || typeof cfgRaw !== 'object') {
          continue;
        }
        const cfgObj = cfgRaw as Record<string, unknown>;
        const enabled = cfgObj.enabled !== false;
        const openAtMs =
          Number.isFinite(Number(cfgObj.openAtMs)) && Number(cfgObj.openAtMs) > 0
            ? Math.round(Number(cfgObj.openAtMs))
            : 0;
        const closeAtMs =
          Number.isFinite(Number(cfgObj.closeAtMs)) && Number(cfgObj.closeAtMs) > 0
            ? Math.round(Number(cfgObj.closeAtMs))
            : 0;
        if (openAtMs > 0 && closeAtMs > 0 && closeAtMs <= openAtMs) {
          res.status(400).json({ error: 'Giờ đóng hãng phải sau giờ mở hãng.' });
          return;
        }
        sanitizedBrandControls[brandId] = {
          enabled,
          ...(openAtMs > 0 ? { openAtMs } : {}),
          ...(closeAtMs > 0 ? { closeAtMs } : {}),
        };
      }
    }

    const state = readStoreState();
    const prev = state.shopSettings || {};
    const incomingBrandTs = Number(raw.brandControlsUpdatedAtMs);
    const brandControlsUpdatedAtMs = sanitizedBrandControls
      ? Number.isFinite(incomingBrandTs) && incomingBrandTs > 0
        ? Math.max(Date.now(), Math.round(incomingBrandTs))
        : Date.now()
      : prev.brandControlsUpdatedAtMs;

    const nextShopSettings: Partial<ShopSettings> = {
      ...prev,
      ...(typeof raw.brandName === 'string' && raw.brandName.trim()
        ? { brandName: raw.brandName.trim().slice(0, 80) }
        : {}),
      ...(typeof raw.batchLabel === 'string' && raw.batchLabel.trim()
        ? { batchLabel: raw.batchLabel.trim().slice(0, 120) }
        : {}),
      ...(typeof raw.sheetTab === 'string' && raw.sheetTab.trim()
        ? { sheetTab: raw.sheetTab.trim().slice(0, 120) }
        : {}),
      ...(validatedGasUrl ? { gasUrl: validatedGasUrl } : {}),
      ...(validatedSheetId ? { sheetId: validatedSheetId } : {}),
      ...(typeof raw.bankId === 'string' && /^[A-Za-z0-9]{2,20}$/.test(raw.bankId.trim())
        ? { bankId: raw.bankId.trim().toUpperCase() }
        : {}),
      ...(typeof raw.bankAccount === 'string' && raw.bankAccount.trim()
        ? { bankAccount: raw.bankAccount.trim().slice(0, 32) }
        : {}),
      ...(typeof raw.bankHolder === 'string' && raw.bankHolder.trim()
        ? { bankHolder: raw.bankHolder.trim().slice(0, 80) }
        : {}),
      ...(Number.isFinite(Number(raw.weightFeePerKg)) && Number(raw.weightFeePerKg) >= 0
        ? { weightFeePerKg: Math.min(1_000_000, Math.round(Number(raw.weightFeePerKg))) }
        : {}),
      ...(sanitizedBrandControls
        ? {
            brandControls: sanitizedBrandControls,
            brandControlsUpdatedAtMs,
          }
        : {}),
    };

    const nextState: StoredServerState = {
      ...state,
      shopSettings: nextShopSettings,
    };
    writeStoreState(nextState);
    const persisted = await persistStoreState(
      { shopSettings: nextShopSettings },
      nextShopSettings.gasUrl
    );

    res.json({
      shopSettings: nextShopSettings,
      ...persisted,
    });
  });

  app.put('/api/admin/rules', requireAdminAuth, async (req: AuthedRequest, res) => {
    const rawPages = Array.isArray(req.body?.ruleDeck)
      ? req.body.ruleDeck
      : Array.isArray(req.body)
        ? req.body
        : null;
    if (!rawPages || rawPages.length === 0 || rawPages.length > 10) {
      res.status(400).json({ error: 'Danh sách trang lưu ý không hợp lệ.' });
      return;
    }

    const sanitizedPages: RulePage[] = [];
    for (let pIdx = 0; pIdx < rawPages.length; pIdx += 1) {
      const rawPage = rawPages[pIdx];
      if (!rawPage || typeof rawPage !== 'object') {
        res.status(400).json({ error: 'Nội dung trang lưu ý không đúng định dạng.' });
        return;
      }
      const pageObj = rawPage as Record<string, unknown>;
      const rawItems = Array.isArray(pageObj.items) ? pageObj.items : [];
      if (rawItems.length === 0 || rawItems.length > 30) {
        res.status(400).json({ error: 'Mỗi trang lưu ý cần ít nhất 1 mục nội dung.' });
        return;
      }
      const items: RuleEntry[] = rawItems.map((rawItem) => {
        const obj = rawItem && typeof rawItem === 'object' ? (rawItem as Record<string, unknown>) : {};
        const entry: RuleEntry = {
          heading: typeof obj.heading === 'string' ? obj.heading.slice(0, 240) : '',
          text: typeof obj.text === 'string' ? obj.text.slice(0, 4000) : '',
        };
        if (typeof obj.highlightNote === 'string' && obj.highlightNote.trim()) {
          entry.highlightNote = obj.highlightNote.trim().slice(0, 600);
        }
        if (obj.isCalloutBox === true) {
          entry.isCalloutBox = true;
        }
        if (typeof obj.sectionTitle === 'string' && obj.sectionTitle.trim()) {
          entry.sectionTitle = obj.sectionTitle.trim().slice(0, 200);
        }
        if (typeof obj.sectionNote === 'string' && obj.sectionNote.trim()) {
          entry.sectionNote = obj.sectionNote.trim().slice(0, 300);
        }
        return entry;
      });

      const page: RulePage = {
        id:
          typeof pageObj.id === 'string' && pageObj.id.trim()
            ? pageObj.id.trim().slice(0, 40)
            : `r${pIdx + 1}`,
        index: pIdx,
        tabLabel:
          typeof pageObj.tabLabel === 'string' && pageObj.tabLabel.trim()
            ? pageObj.tabLabel.trim().slice(0, 40)
            : `Trang ${pIdx + 1}/${rawPages.length}`,
        pagerLabel:
          typeof pageObj.pagerLabel === 'string' && pageObj.pagerLabel.trim()
            ? pageObj.pagerLabel.trim().slice(0, 120)
            : `Trang ${pIdx + 1} / ${rawPages.length}`,
        title: typeof pageObj.title === 'string' ? pageObj.title.slice(0, 240) : '',
        subtitle: typeof pageObj.subtitle === 'string' ? pageObj.subtitle.slice(0, 400) : '',
        items,
      };
      if (pageObj.isAppendix === true) {
        page.isAppendix = true;
      }
      sanitizedPages.push(page);
    }

    const state = readStoreState();
    writeStoreState({
      ...state,
      ruleDeck: sanitizedPages,
    });
    const persisted = await persistStoreState(
      { ruleDeck: sanitizedPages },
      state.shopSettings?.gasUrl
    );

    res.json({
      ruleDeck: sanitizedPages,
      ...persisted,
    });
  });

  app.put('/api/admin/schedule', requireAdminAuth, async (req: AuthedRequest, res) => {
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
    const persisted = await persistStoreState(
      { schedule: result.schedule },
      state.shopSettings?.gasUrl
    );
    res.json({
      schedule: result.schedule,
      ...persisted,
    });
  });

  app.get('/api/admin/library', requireAdminAuth, async (req, res) => {
    const requestedGasUrl = typeof req.query.gasUrl === 'string' ? req.query.gasUrl : '';
    const driveRes = await callGasBrandLibrary(requestedGasUrl, 'brand_library_list', {});
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      brands: driveRes.ok ? driveRes.brands : [],
      storageMode: driveRes.storageMode,
      folderName: driveRes.folderName,
      folderUrl: driveRes.folderUrl,
      cloudMessage: driveRes.message,
    });
  });

  app.post('/api/admin/library', requireAdminAuth, async (req, res) => {
    const result = sanitizeBrandInput(req.body);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const requestedGasUrl = typeof req.body?.gasUrl === 'string' ? req.body.gasUrl : '';
    const driveRes = await callGasBrandLibrary(requestedGasUrl, 'brand_library_save', {
      brand: result.brand,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    if (!driveRes.ok) {
      const status = driveRes.storageMode === 'key_mismatch' ? 409 : 502;
      res.status(status).json({
        error: driveRes.message,
        storageMode: driveRes.storageMode,
        folderName: driveRes.folderName,
        folderUrl: driveRes.folderUrl,
      });
      return;
    }
    res.json({
      brand: driveRes.brand || result.brand,
      brands: driveRes.brands,
      storageMode: driveRes.storageMode,
      folderName: driveRes.folderName,
      folderUrl: driveRes.folderUrl,
      cloudMessage: driveRes.message,
    });
  });

  app.post('/api/admin/active-catalog', requireAdminAuth, async (req, res) => {
    const result = sanitizeBrandInput(req.body);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const state = readStoreState();
    // Chỉ lưu catalog đang mở bán cho trang khách; Thư viện hãng lưu riêng trên Google Drive của hutiuxaobo@gmail.com
    writeStoreState({
      ...state,
      activeCatalog: result.brand,
    });
    const requestedGasUrl = typeof req.body?.gasUrl === 'string' ? req.body.gasUrl : '';
    const driveRes = await callGasBrandLibrary(requestedGasUrl, 'brand_library_list', {});
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      activeCatalog: result.brand,
      brands: driveRes.ok ? driveRes.brands : [],
      storageMode: driveRes.storageMode,
      folderName: driveRes.folderName,
      folderUrl: driveRes.folderUrl,
      cloudMessage: driveRes.message,
    });
  });

  app.delete('/api/admin/library/:brandId', requireAdminAuth, async (req, res) => {
    const brandId = String(req.params.brandId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(brandId)) {
      res.status(400).json({ error: 'Mã hãng không hợp lệ.' });
      return;
    }
    const requestedGasUrl = typeof req.query.gasUrl === 'string' ? req.query.gasUrl : '';
    const driveRes = await callGasBrandLibrary(requestedGasUrl, 'brand_library_delete', {
      brandId,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    if (!driveRes.ok) {
      const status = driveRes.storageMode === 'key_mismatch' ? 409 : 502;
      res.status(status).json({
        error: driveRes.message,
        storageMode: driveRes.storageMode,
        folderName: driveRes.folderName,
        folderUrl: driveRes.folderUrl,
      });
      return;
    }
    res.json({
      brands: driveRes.brands,
      storageMode: driveRes.storageMode,
      folderName: driveRes.folderName,
      folderUrl: driveRes.folderUrl,
      cloudMessage: driveRes.message,
    });
  });

  // ==================== PERSONALIZED ADMIN APPS SCRIPT v4 ====================
  app.get('/api/admin/gas-script', requireAdminAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      version: 'v4-hutiuxaobo-drive-sheet',
      ownerEmail: 'hutiuxaobo@gmail.com',
      vaultKeyLine: `var ADMIN_VAULT_KEY = '${gasVaultKey}';`,
      script: renderAdminAppsScript(BURI_APPS_SCRIPT_CODE, gasVaultKey),
    });
  });

  // ==================== STRICTLY ADMIN-ONLY PRIVATE VAULT (IMAGES & INFO) ====================
  app.get('/api/admin/vault', requireAdminAuth, async (req, res) => {
    const localItems = readVaultEntries().map(toPublicAdminVaultItem);
    const requestedGasUrl = typeof req.query.gasUrl === 'string' ? req.query.gasUrl : '';
    const cloud = await callGasVault(requestedGasUrl, 'vault_list', {});
    res.setHeader('Cache-Control', 'private, no-store');

    if (cloud.ok && cloud.json) {
      const cloudItems = sanitizeCloudVaultItems(cloud.json.items);
      res.json({
        items: mergeVaultLists(cloudItems, localItems),
        storageMode: 'google_cloud',
        cloudMessage: 'Đã đồng bộ vĩnh viễn trên Google Sheet (tab KhoAdmin) & Google Drive.',
      });
      return;
    }

    if (cloud.unauthorized) {
      res.json({
        items: localItems,
        storageMode: 'key_mismatch',
        cloudMessage: cloud.message,
      });
      return;
    }

    res.json({
      items: localItems,
      storageMode: 'local_fallback',
      cloudMessage:
        cloud.message ||
        'Đang lưu tạm trên máy chủ — cập nhật Mã Apps Script v4 để lưu vĩnh viễn trên Google Sheet + Drive.',
    });
  });

  app.get('/api/admin/vault/:itemId/image', requireAdminAuth, async (req, res) => {
    const itemId = String(req.params.itemId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(itemId)) {
      res.status(400).json({ error: 'Mã mục lưu trữ không hợp lệ.' });
      return;
    }

    // 1. Fast path: local cached image on disk
    const entries = readVaultEntries();
    const found = entries.find((entry) => entry.itemId === itemId);
    if (found?.serverImageFile) {
      const targetPath = resolveConfinedFilePath(vaultImagesDir, found.serverImageFile);
      if (targetPath && fs.existsSync(targetPath)) {
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Type', found.serverImageMime || 'image/jpeg');
        res.sendFile(targetPath);
        return;
      }
    }

    // 2. Permanent cloud path: fetch private image bytes via keyed Apps Script v4
    const requestedGasUrl = typeof req.query.gasUrl === 'string' ? req.query.gasUrl : '';
    const cloudImg = await callGasVault(requestedGasUrl, 'vault_get_image', { itemId });
    if (
      cloudImg.ok &&
      cloudImg.json &&
      typeof cloudImg.json.base64 === 'string' &&
      /^[A-Za-z0-9+/=]+$/.test(cloudImg.json.base64)
    ) {
      const rawMime = typeof cloudImg.json.mimeType === 'string' ? cloudImg.json.mimeType.toLowerCase() : 'image/jpeg';
      const safeMime =
        rawMime === 'image/png' || rawMime === 'image/webp' || rawMime === 'image/jpeg' ? rawMime : 'image/jpeg';
      const buf = Buffer.from(cloudImg.json.base64, 'base64');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', safeMime);
      res.send(buf);
      return;
    }

    res.status(404).json({ error: 'Không tìm thấy ảnh lưu trữ.' });
  });

  app.post('/api/admin/vault', requireAdminAuth, async (req: AuthedRequest, res) => {
    const result = sanitizeVaultCreateInput(req.body, req.adminUsername || 'admin');
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    let savedFileName: string | undefined;
    if (result.upload) {
      const storedName = saveVaultImageFile(result.item.itemId, result.upload.ext, result.upload.base64);
      if (storedName) savedFileName = storedName;
    }

    const requestedGasUrl = typeof req.body?.gasUrl === 'string' ? req.body.gasUrl : '';
    const cloud = await callGasVault(requestedGasUrl, 'vault_create', {
      item: result.item,
      ...(result.upload
        ? {
            image_base64: result.upload.base64,
            image_mime: result.upload.mimeType,
          }
        : {}),
    });

    const cloudCreated = cloud.ok && cloud.json ? sanitizeCloudVaultItem(cloud.json.item) : null;
    const finalItem: AdminVaultItem = cloudCreated
      ? {
          ...result.item,
          ...cloudCreated,
          hasServerImage: Boolean(cloudCreated.hasServerImage || savedFileName),
        }
      : {
          ...result.item,
          hasServerImage: Boolean(savedFileName),
        };

    const entry: StoredVaultEntry = {
      ...finalItem,
      ...(savedFileName
        ? { serverImageFile: savedFileName, serverImageMime: result.upload?.mimeType || 'image/jpeg' }
        : {}),
    };
    const entries = readVaultEntries().filter((existing) => existing.itemId !== entry.itemId);
    const nextEntries = [entry, ...entries];
    writeVaultEntries(nextEntries);

    const localPublic = nextEntries.map(toPublicAdminVaultItem);
    const mergedItems =
      cloud.ok && cloud.json
        ? mergeVaultLists(sanitizeCloudVaultItems(cloud.json.items), localPublic)
        : localPublic;

    res.status(201).json({
      item: toPublicAdminVaultItem(entry),
      items: mergedItems,
      storageMode: cloud.ok ? 'google_cloud' : cloud.unauthorized ? 'key_mismatch' : 'local_fallback',
      cloudMessage: cloud.ok
        ? 'Đã lưu vĩnh viễn vào Google Sheet & Google Drive.'
        : cloud.message || 'Đã lưu trên máy chủ cục bộ.',
    });
  });

  app.patch('/api/admin/vault/:itemId', requireAdminAuth, async (req: AuthedRequest, res) => {
    const itemId = String(req.params.itemId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(itemId)) {
      res.status(400).json({ error: 'Mã mục lưu trữ không hợp lệ.' });
      return;
    }

    const entries = readVaultEntries();
    const targetIdx = entries.findIndex((entry) => entry.itemId === itemId);
    const requestedGasUrl = typeof req.body?.gasUrl === 'string' ? req.body.gasUrl : '';

    // Build sanitized patch payload even when item only exists in Google Cloud (e.g. after Vercel cold start)
    const baseExisting: AdminVaultItem =
      targetIdx !== -1
        ? entries[targetIdx]
        : {
            itemId,
            category: 'admin_note',
            title: typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim() : itemId,
            customerName: '',
            customerContact: '',
            orderCode: '',
            amountVnd: 0,
            txRef: '',
            itemsSummary: '',
            note: '',
            status: 'verified',
            imageUrl: '',
            billDriveUrl: '',
            hasServerImage: false,
            createdAtMs: Date.now(),
            updatedAtMs: Date.now(),
            createdBy: req.adminUsername || 'admin',
            updatedBy: req.adminUsername || 'admin',
          };

    const patched = sanitizeVaultPatchInput(req.body, baseExisting, req.adminUsername || 'admin');
    if (!patched.ok) {
      res.status(400).json({ error: patched.error });
      return;
    }

    // Only transmit fields explicitly provided in req.body for cloud-only items so we don't overwrite other columns
    const cloudPatchFields: Record<string, unknown> = {
      updatedAtMs: patched.item.updatedAtMs,
    };
    const rawBody = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (rawBody.title !== undefined) cloudPatchFields.title = patched.item.title;
    if (rawBody.category !== undefined) cloudPatchFields.category = patched.item.category;
    if (rawBody.status !== undefined) cloudPatchFields.status = patched.item.status;
    if (rawBody.customerName !== undefined) cloudPatchFields.customerName = patched.item.customerName;
    if (rawBody.customerContact !== undefined) cloudPatchFields.customerContact = patched.item.customerContact;
    if (rawBody.orderCode !== undefined) cloudPatchFields.orderCode = patched.item.orderCode;
    if (rawBody.amountVnd !== undefined) cloudPatchFields.amountVnd = patched.item.amountVnd;
    if (rawBody.txRef !== undefined) cloudPatchFields.txRef = patched.item.txRef;
    if (rawBody.itemsSummary !== undefined) cloudPatchFields.itemsSummary = patched.item.itemsSummary;
    if (rawBody.note !== undefined) cloudPatchFields.note = patched.item.note;

    const cloud = await callGasVault(requestedGasUrl, 'vault_update', {
      itemId,
      item: cloudPatchFields,
    });

    if (targetIdx === -1 && !cloud.ok) {
      res.status(404).json({ error: 'Không tìm thấy mục cần cập nhật.' });
      return;
    }

    let nextEntries = [...entries];
    let responseItem: AdminVaultItem = patched.item;
    const cloudUpdated = cloud.ok && cloud.json ? sanitizeCloudVaultItem(cloud.json.item) : null;

    if (targetIdx !== -1) {
      const existing = entries[targetIdx];
      const updatedEntry: StoredVaultEntry = {
        ...patched.item,
        ...(cloudUpdated ? cloudUpdated : {}),
        serverImageFile: existing.serverImageFile,
        serverImageMime: existing.serverImageMime,
        hasServerImage: Boolean(existing.serverImageFile || cloudUpdated?.hasServerImage),
      };
      nextEntries[targetIdx] = updatedEntry;
      writeVaultEntries(nextEntries);
      responseItem = toPublicAdminVaultItem(updatedEntry);
    } else if (cloudUpdated) {
      responseItem = cloudUpdated;
    }

    const localPublic = nextEntries.map(toPublicAdminVaultItem);
    const mergedItems =
      cloud.ok && cloud.json
        ? mergeVaultLists(sanitizeCloudVaultItems(cloud.json.items), localPublic)
        : localPublic;

    res.json({
      item: responseItem,
      items: mergedItems,
      storageMode: cloud.ok ? 'google_cloud' : cloud.unauthorized ? 'key_mismatch' : 'local_fallback',
    });
  });

  app.delete('/api/admin/vault/:itemId', requireAdminAuth, async (req, res) => {
    const itemId = String(req.params.itemId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(itemId)) {
      res.status(400).json({ error: 'Mã mục lưu trữ không hợp lệ.' });
      return;
    }
    const requestedGasUrl = typeof req.query.gasUrl === 'string' ? req.query.gasUrl : '';
    const cloud = await callGasVault(requestedGasUrl, 'vault_delete', { itemId });

    const entries = readVaultEntries();
    const target = entries.find((entry) => entry.itemId === itemId);
    if (target?.serverImageFile) {
      removeVaultImageFile(target.serverImageFile);
    }
    const nextEntries = entries.filter((entry) => entry.itemId !== itemId);
    writeVaultEntries(nextEntries);

    const localPublic = nextEntries.map(toPublicAdminVaultItem);
    const mergedItems =
      cloud.ok && cloud.json
        ? mergeVaultLists(sanitizeCloudVaultItems(cloud.json.items), localPublic)
        : localPublic;

    res.json({
      items: mergedItems,
      storageMode: cloud.ok ? 'google_cloud' : cloud.unauthorized ? 'key_mismatch' : 'local_fallback',
    });
  });

  // ==================== ADMIN ORDER MANAGEMENT & SYNC (SHEET + KHOADMIN + REDIS OVERLAY) ====================
  app.get('/api/admin/orders', requireAdminAuth, async (req, res) => {
    const rawTab = typeof req.query.sheetTab === 'string' ? req.query.sheetTab.trim().slice(0, 80) : '';
    const sheetTab =
      !rawTab || rawTab.toLowerCase() === 'khoadmin' ? DEFAULT_SHOP_SETTINGS.sheetTab : rawTab;
    const allowedGasUrl = resolveEffectiveGasUrl(req.query.gasUrl);
    res.setHeader('Cache-Control', 'private, no-store');

    const localEntries = readVaultEntries();
    const localVaultNoteByCode = new Map<string, { note: string; itemId: string }>();
    for (const entry of localEntries) {
      if (entry.orderCode) {
        localVaultNoteByCode.set(entry.orderCode.toUpperCase(), {
          note: entry.note || '',
          itemId: entry.itemId,
        });
      }
    }
    const { overrides: savedOverrides } = await readEffectiveOrderOverrides();

    if (allowedGasUrl) {
      const cloud = await callGasVault(allowedGasUrl, 'admin_orders_list', {
        sheet_tab: sheetTab,
      });
      if (cloud.unauthorized) {
        res.status(403).json({
          ok: false,
          editSupported: false,
          storageMode: 'unavailable',
          source: 'unavailable',
          sheetTab,
          availableTabs: [],
          orders: [],
          error:
            cloud.message ||
            'Khóa bảo mật Google Drive trong Apps Script chưa khớp. Hãy copy lại Mã Apps Script v4 trong tab Mã Apps Script và bấm Deploy phiên bản mới.',
        });
        return;
      }

      if (cloud.json && cloud.json.order_edit_supported === true && cloud.json.ok === true) {
        const resolvedTab =
          typeof cloud.json.sheet_tab === 'string' && cloud.json.sheet_tab.trim()
            ? cloud.json.sheet_tab.trim().slice(0, 80)
            : sheetTab;
        const availableTabs = Array.isArray(cloud.json.available_tabs)
          ? cloud.json.available_tabs
              .filter((t): t is string => typeof t === 'string' && t.trim().length > 0 && t.toLowerCase() !== 'khoadmin')
              .slice(0, 40)
          : [resolvedTab];
        const orders = sanitizeAdminOrdersFromApi(cloud.json.orders, resolvedTab).map((ord) => {
          const localMatch = ord.orderCode ? localVaultNoteByCode.get(ord.orderCode.toUpperCase()) : undefined;
          const baseOrd = {
            ...ord,
            trackedId: `trk_${ord.startRow}_${ord.phoneLast3 || 'x'}`,
            originalFirstItem: ord.items[0]?.productName || '',
            ...(localMatch && !ord.vaultNote && localMatch.note
              ? { vaultNote: localMatch.note, vaultItemId: ord.vaultItemId || localMatch.itemId }
              : {}),
          };
          const identity = extractMaskedCustomerIdentity(baseOrd.customerLabel || baseOrd.customerName);
          const matchedOv = findMatchingOrderOverride(savedOverrides, {
            sheetTab: baseOrd.sheetTab,
            orderCode: baseOrd.orderCode,
            trackedId: baseOrd.trackedId,
            maskedCustomerLabel: identity.maskedCustomerLabel,
            firstItemName: baseOrd.originalFirstItem,
          });
          return matchedOv ? applyOrderOverrideToAdminOrder(baseOrd, matchedOv) : baseOrd;
        });
        res.json({
          ok: true,
          editSupported: true,
          storageMode: 'apps_script',
          source: 'apps_script',
          sheetTab: resolvedTab,
          availableTabs,
          orders,
        });
        return;
      }

      // Fallback mode for existing deployed Apps Script v4 (NO re-deploy needed!):
      // Read orders via public_order_tracker, overlay saved Redis/local edits, and pull KhoAdmin notes via vault_list.
      try {
        const gasRes = await fetchImpl(allowedGasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'public_order_tracker',
            sheet_tab: sheetTab,
          }),
          redirect: 'follow',
        });
        const text = await gasRes.text();
        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = JSON.parse(text) as Record<string, unknown>;
        } catch {
          parsed = null;
        }
        if (gasRes.ok && parsed && parsed.ok === true && parsed.tracker_supported === true) {
          const resolvedTab =
            typeof parsed.sheet_tab === 'string' && parsed.sheet_tab.trim()
              ? parsed.sheet_tab.trim().slice(0, 80)
              : sheetTab;
          const tracked = sanitizeTrackedOrdersFromApi(parsed.orders, resolvedTab);

          // Best-effort pull of existing KhoAdmin notes via legacy v4 vault_list
          const vaultListRes = await callGasVault(allowedGasUrl, 'vault_list', {});
          const cloudVaultItems =
            vaultListRes.ok && vaultListRes.json ? sanitizeCloudVaultItems(vaultListRes.json.items) : [];

          const storageMode = redisConfig ? 'redis_overlay' : 'local_overlay';
          const editableOverlayOrders = tracked.map((o) => {
            const firstItemName = o.items[0]?.productName || '';
            // Match vault item by name + phoneLast3 when old tracker doesn't expose orderCode
            const matchedVault = cloudVaultItems.find((v) => {
              const nameMatch =
                v.customerName.trim().toLowerCase() === o.customerName.trim().toLowerCase();
              if (!nameMatch) return false;
              if (!o.phoneLast3) return true;
              const digits = v.customerContact.replace(/\D/g, '');
              return digits.endsWith(o.phoneLast3);
            });
            const baseOrder = {
              id: o.id,
              sheetTab: o.sheetTab,
              startRow: 0,
              rowCount: o.items.length,
              orderCode: matchedVault?.orderCode || '',
              customerLabel: o.maskedCustomerLabel,
              customerName: o.customerName,
              phoneLast3: o.phoneLast3,
              totalAmount: o.totalAmount || 0,
              totalActiveQty: o.totalQty,
              totalActiveAmount: o.totalAmount || 0,
              excludedQty: o.excludedQty || 0,
              billUrl: matchedVault?.billDriveUrl || '',
              auditNote: '',
              shopNote: o.shopNote || '',
              vaultNote: matchedVault?.note || '',
              ...(matchedVault?.itemId ? { vaultItemId: matchedVault.itemId } : {}),
              trackedId: o.id,
              originalFirstItem: firstItemName,
              items: o.items.map((it) => ({
                productName: it.productName,
                textureNote: it.textureNote,
                qty: it.qty,
                unitPrice: it.unitPrice || 0,
                paid: it.paid,
                ordered: it.ordered,
                shipped: it.shipped,
                arrived: it.arrived,
                cancelled: it.cancelled,
                refunded: it.refunded,
                shopNote: it.shopNote || '',
              })),
            };
            const matchedOv = findMatchingOrderOverride(savedOverrides, {
              sheetTab: baseOrder.sheetTab,
              orderCode: baseOrder.orderCode,
              trackedId: baseOrder.trackedId,
              maskedCustomerLabel: o.maskedCustomerLabel,
              firstItemName,
            });
            return matchedOv ? applyOrderOverrideToAdminOrder(baseOrder, matchedOv) : baseOrder;
          });

          res.json({
            ok: true,
            editSupported: true,
            storageMode,
            source: 'public_tracker',
            sheetTab: resolvedTab,
            availableTabs: [resolvedTab],
            orders: editableOverlayOrders,
            message:
              storageMode === 'redis_overlay'
                ? 'Đang bật chế độ chỉnh sửa trực tiếp trên web (lưu vĩnh viễn trên Vercel Redis + đồng bộ KhoAdmin) — KHÔNG cần deploy lại Apps Script. Khi nào tiện dùng máy tính, bạn có thể cập nhật Apps Script sau để ghi thẳng vào ô Google Sheet.'
                : process.env.VERCEL
                  ? 'Đang chạy chế độ web không cần deploy Apps Script (lưu tạm trên server web). Để lưu vĩnh viễn không cần Apps Script, gắn Upstash Redis miễn phí trong Vercel → Storage.'
                  : 'Đang bật chế độ chỉnh sửa trên máy chủ web (chưa cần deploy lại Apps Script).',
          });
          return;
        }
      } catch {
        // Fall through to unavailable
      }
    }

    res.json({
      ok: false,
      editSupported: false,
      storageMode: 'unavailable',
      source: 'unavailable',
      sheetTab,
      availableTabs: [sheetTab],
      orders: [],
      message:
        'Chưa tải được danh sách đơn từ Google Apps Script. Hãy kiểm tra link Web App (/exec) hoặc thử tải lại.',
    });
  });

  app.put('/api/admin/orders', requireAdminAuth, async (req: AuthedRequest, res) => {
    const validated = sanitizeAdminOrderUpdateInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    const { payload } = validated;
    const allowedGasUrl = resolveEffectiveGasUrl(payload.gasUrl);
    if (!allowedGasUrl) {
      res.status(400).json({
        ok: false,
        error: 'Chưa cấu hình link Google Apps Script (/exec) hợp lệ để lưu đơn hàng.',
      });
      return;
    }

    const saveOverrideFallback = async () => {
      const identity = extractMaskedCustomerIdentity(payload.expectedCustomerLabel);
      const trackedId = payload.trackedId || (payload.startRow >= 2 ? `trk_${payload.startRow}_${identity.phoneLast3 || 'x'}` : '');
      const overrideKey = buildOrderOverrideKey({
        sheetTab: payload.sheetTab,
        orderCode: payload.orderCode,
        trackedId,
        maskedCustomerLabel: identity.maskedCustomerLabel,
      });

      const { overrides: current } = await readEffectiveOrderOverrides();
      const nextOverride: OrderOverrideRecord = {
        overrideKey,
        sheetTab: payload.sheetTab,
        trackedId,
        orderCode: payload.orderCode,
        maskedCustomerLabel: identity.maskedCustomerLabel,
        originalFirstItem: payload.originalFirstItem || payload.items[0]?.productName || '',
        totalAmountOverride:
          payload.totalAmountOverride !== undefined ? payload.totalAmountOverride : null,
        shopNote: payload.shopNote,
        vaultNote: payload.vaultNote ?? '',
        items: payload.items,
        updatedAtMs: Date.now(),
        updatedBy: req.adminUsername || 'admin',
      };
      const merged = [nextOverride, ...current.filter((ov) => ov.overrideKey !== overrideKey)];
      const savedRes = await saveEffectiveOrderOverrides(merged);
      if (!savedRes.ok) {
        res.status(502).json({ ok: false, error: savedRes.message });
        return;
      }

      // Best-effort sync to existing KhoAdmin tab via legacy v4 vault_update/vault_list (zero re-deploy needed!)
      let vaultSynced = false;
      const itemsSummary = buildAdminOrderItemsSummary(payload.items, payload.shopNote);
      const activeItems = payload.items.filter((it) => !it.cancelled && !it.refunded);
      const nextStatus =
        activeItems.length > 0 && activeItems.every((it) => it.arrived)
          ? 'delivered'
          : activeItems.some((it) => it.ordered || it.shipped)
            ? 'ordered'
            : 'verified';
      try {
        const listRes = await callGasVault(allowedGasUrl, 'vault_list', {});
        if (listRes.ok && listRes.json) {
          const cloudItems = sanitizeCloudVaultItems(listRes.json.items);
          const matchedVault = cloudItems.find((v) => {
            if (payload.orderCode && v.orderCode && v.orderCode.toUpperCase() === payload.orderCode.toUpperCase()) {
              return true;
            }
            const nameMatch =
              v.customerName.trim().toLowerCase() === identity.customerName.trim().toLowerCase();
            if (!nameMatch) return false;
            if (!identity.phoneLast3) return true;
            return v.customerContact.replace(/\D/g, '').endsWith(identity.phoneLast3);
          });
          if (matchedVault) {
            const patchRes = await callGasVault(allowedGasUrl, 'vault_update', {
              itemId: matchedVault.itemId,
              item: {
                itemsSummary,
                status: nextStatus,
                updatedAtMs: Date.now(),
                ...(payload.vaultNote !== undefined ? { note: payload.vaultNote } : {}),
              },
            });
            vaultSynced = patchRes.ok;
          }
        }
      } catch {
        // Keep web override saved even if vault sync fails
      }

      // Also sync local server vault cache
      try {
        const existingEntries = readVaultEntries();
        const matchIdx = existingEntries.findIndex(
          (entry) =>
            payload.orderCode && entry.orderCode && entry.orderCode.toUpperCase() === payload.orderCode.toUpperCase()
        );
        if (matchIdx !== -1) {
          existingEntries[matchIdx] = {
            ...existingEntries[matchIdx],
            itemsSummary,
            ...(payload.vaultNote !== undefined ? { note: payload.vaultNote } : {}),
            status: nextStatus,
            updatedAtMs: Date.now(),
            updatedBy: req.adminUsername || 'admin',
          };
          writeVaultEntries(existingEntries);
        }
      } catch {
        // Ignore cache error
      }

      const activeQty = activeItems.reduce((s, it) => s + it.qty, 0);
      const excludedQty = payload.items
        .filter((it) => it.cancelled || it.refunded)
        .reduce((s, it) => s + it.qty, 0);
      const activeAmount = activeItems.reduce((s, it) => s + it.unitPrice * it.qty, 0);
      const syntheticOrder = {
        id: trackedId || overrideKey,
        sheetTab: payload.sheetTab,
        startRow: payload.startRow,
        rowCount: payload.items.length,
        orderCode: payload.orderCode,
        customerLabel: payload.expectedCustomerLabel || identity.maskedCustomerLabel,
        customerName: identity.customerName,
        phoneLast3: identity.phoneLast3,
        totalAmount:
          payload.totalAmountOverride !== null && payload.totalAmountOverride !== undefined
            ? payload.totalAmountOverride
            : activeAmount,
        totalActiveQty: activeQty,
        totalActiveAmount: activeAmount,
        excludedQty,
        billUrl: '',
        auditNote: '',
        shopNote: payload.shopNote,
        vaultNote: payload.vaultNote ?? '',
        trackedId,
        originalFirstItem: nextOverride.originalFirstItem,
        hasOverlay: true,
        items: payload.items,
      };

      res.json({
        ok: true,
        storageMode: savedRes.storageMode,
        sheetTab: payload.sheetTab,
        availableTabs: [payload.sheetTab],
        order: syntheticOrder,
        orders: [],
        vaultSynced,
        message: `${savedRes.message}${vaultSynced ? ' Đã đồng bộ luôn tab KhoAdmin!' : ''}`,
      });
    };

    // If order came from old Apps Script v4 fallback (startRow === 0), save directly to Redis/local + KhoAdmin
    if (payload.startRow < 2) {
      await saveOverrideFallback();
      return;
    }

    try {
      const response = await fetchImpl(allowedGasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'admin_order_update',
          vault_key: gasVaultKey,
          sheet_tab: payload.sheetTab,
          start_row: payload.startRow,
          original_row_count: payload.originalRowCount,
          order_code: payload.orderCode,
          expected_customer_label: payload.expectedCustomerLabel,
          ...(payload.totalAmountOverride !== undefined
            ? { total_amount_override: payload.totalAmountOverride }
            : {}),
          shop_note: payload.shopNote,
          ...(payload.vaultNote !== undefined ? { vault_note: payload.vaultNote } : {}),
          items: payload.items,
        }),
        redirect: 'follow',
      });
      const text = await response.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = null;
      }

      if (!response.ok || !parsed) {
        await saveOverrideFallback();
        return;
      }

      if (parsed.code === 'UNAUTHORIZED_VAULT_KEY') {
        res.status(403).json({
          ok: false,
          error: String(
            parsed.message ||
              'Khóa bảo mật Google Drive trong Apps Script chưa khớp. Hãy copy lại Mã Apps Script v4 trong tab Mã Apps Script và bấm Deploy phiên bản mới.'
          ),
        });
        return;
      }

      // If old Apps Script v4 doesn't implement admin_order_update yet, seamlessly persist via Redis/local + KhoAdmin
      if (parsed.order_edit_supported !== true) {
        await saveOverrideFallback();
        return;
      }

      if (parsed.ok !== true) {
        res.status(400).json({
          ok: false,
          error: String(parsed.message || 'Không thể lưu chỉnh sửa đơn hàng lên Google Sheet.'),
        });
        return;
      }

      // Clear any previous web override now that Google Sheet itself holds the canonical update
      try {
        const { overrides: existingOv } = await readEffectiveOrderOverrides();
        if (existingOv.length > 0) {
          const identity = extractMaskedCustomerIdentity(payload.expectedCustomerLabel);
          const cleanedOv = existingOv.filter(
            (ov) =>
              !(payload.orderCode && ov.orderCode && ov.orderCode.toUpperCase() === payload.orderCode.toUpperCase()) &&
              !(
                ov.sheetTab.toLowerCase() === payload.sheetTab.toLowerCase() &&
                ov.maskedCustomerLabel === identity.maskedCustomerLabel &&
                ov.trackedId === (payload.trackedId || `trk_${payload.startRow}_${identity.phoneLast3 || 'x'}`)
              )
          );
          if (cleanedOv.length !== existingOv.length) {
            await saveEffectiveOrderOverrides(cleanedOv);
          }
        }
      } catch {
        // Ignore cleanup failure
      }

      const resolvedTab =
        typeof parsed.sheet_tab === 'string' && parsed.sheet_tab.trim()
          ? parsed.sheet_tab.trim().slice(0, 80)
          : payload.sheetTab;
      const availableTabs = Array.isArray(parsed.available_tabs)
        ? parsed.available_tabs
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0 && t.toLowerCase() !== 'khoadmin')
            .slice(0, 40)
        : [resolvedTab];
      const orders = sanitizeAdminOrdersFromApi(parsed.orders, resolvedTab);
      const updatedOrder = parsed.order
        ? sanitizeAdminOrdersFromApi([parsed.order], resolvedTab)[0] || null
        : orders.find((o) => payload.orderCode && o.orderCode === payload.orderCode) || null;

      // Sync local server vault cache as well so Admin vault stays consistent even offline
      try {
        const existingEntries = readVaultEntries();
        const itemsSummary = buildAdminOrderItemsSummary(payload.items, payload.shopNote);
        const matchIdx = existingEntries.findIndex(
          (entry) =>
            (payload.orderCode && entry.orderCode && entry.orderCode.toUpperCase() === payload.orderCode.toUpperCase()) ||
            (parsed.vault_item &&
              typeof parsed.vault_item === 'object' &&
              entry.itemId === String((parsed.vault_item as Record<string, unknown>).itemId || ''))
        );
        if (matchIdx !== -1) {
          const prev = existingEntries[matchIdx];
          const activeItems = payload.items.filter((it) => !it.cancelled && !it.refunded);
          const nextStatus =
            activeItems.length > 0 && activeItems.every((it) => it.arrived)
              ? 'delivered'
              : activeItems.some((it) => it.ordered || it.shipped)
                ? 'ordered'
                : prev.status;
          existingEntries[matchIdx] = {
            ...prev,
            itemsSummary,
            ...(payload.vaultNote !== undefined ? { note: payload.vaultNote } : {}),
            status: nextStatus,
            updatedAtMs: Date.now(),
            updatedBy: req.adminUsername || 'admin',
          };
          writeVaultEntries(existingEntries);
        } else if (parsed.vault_item) {
          const sanitizedCloudVault = sanitizeCloudVaultItem(parsed.vault_item);
          if (sanitizedCloudVault) {
            writeVaultEntries([sanitizedCloudVault, ...existingEntries]);
          }
        }
      } catch {
        // Never fail a successful Sheet update if local cache write errors
      }

      res.json({
        ok: true,
        storageMode: 'apps_script',
        sheetTab: resolvedTab,
        availableTabs,
        order: updatedOrder,
        orders,
        vaultSynced: Boolean(parsed.vault_synced),
        message: String(
          parsed.message || `Đã cập nhật đơn hàng trên tab "${resolvedTab}" và đồng bộ KhoAdmin.`
        ),
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Không thể kết nối Google Apps Script khi lưu chỉnh sửa đơn hàng.',
      });
    }
  });

  return app;
}
