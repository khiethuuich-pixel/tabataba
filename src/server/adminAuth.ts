import crypto from 'node:crypto';
import type { ProductItem, SavedBrandCatalog, StoreSchedule, StoreScheduleMode } from '../types/order.ts';

const SCRYPT_KEYLEN = 64;
export const ADMIN_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days persistent admin session
const DEFAULT_TOKEN_TTL_MS = ADMIN_SESSION_TTL_MS;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,40}$/;
const BRAND_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function parseCookieValue(cookieHeader: string | undefined, cookieName: string): string {
  if (!cookieHeader || typeof cookieHeader !== 'string' || !cookieName) return '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === cookieName) {
      return part.slice(eqIdx + 1).trim();
    }
  }
  return '';
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function safeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length !== SCRYPT_KEYLEN * 2) return false;
  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function validateAdminCredentialsInput(
  usernameRaw: unknown,
  passwordRaw: unknown
): { ok: true; username: string; password: string } | { ok: false; error: string } {
  if (typeof usernameRaw !== 'string' || typeof passwordRaw !== 'string') {
    return { ok: false, error: 'Vui lòng nhập đầy đủ ID và mật khẩu.' };
  }
  const username = usernameRaw.trim();
  const password = passwordRaw;
  if (!USERNAME_REGEX.test(username)) {
    return {
      ok: false,
      error: 'ID Admin cần từ 3–40 ký tự (chữ cái, số, dấu chấm, gạch ngang hoặc gạch dưới).',
    };
  }
  if (password.length < 6 || password.length > 128) {
    return { ok: false, error: 'Mật khẩu cần từ 6–128 ký tự.' };
  }
  return { ok: true, username, password };
}

interface TokenPayload {
  sub: string;
  iat: number;
  exp: number;
  jti: string;
}

export function createSessionToken(
  username: string,
  secret: Buffer,
  ttlMs: number = DEFAULT_TOKEN_TTL_MS
): string {
  const now = Date.now();
  const payload: TokenPayload = {
    sub: username,
    iat: now,
    exp: now + ttlMs,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string,
  secret: Buffer,
  revokedJtis?: Set<string>
): { valid: true; username: string; jti: string } | { valid: false } {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return { valid: false };

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  if (!safeStringEqual(providedSig, expectedSig)) {
    return { valid: false };
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      typeof payload.exp !== 'number' ||
      typeof payload.jti !== 'string'
    ) {
      return { valid: false };
    }
    if (Date.now() >= payload.exp) {
      return { valid: false };
    }
    if (revokedJtis && revokedJtis.has(payload.jti)) {
      return { valid: false };
    }
    return { valid: true, username: payload.sub, jti: payload.jti };
  } catch {
    return { valid: false };
  }
}

export function sanitizeScheduleInput(
  raw: unknown,
  updatedBy: string
): { ok: true; schedule: StoreSchedule } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Dữ liệu lịch mở web không hợp lệ.' };
  }
  const obj = raw as Record<string, unknown>;
  const modeRaw = obj.mode;
  const mode: StoreScheduleMode | null =
    modeRaw === 'always_open' || modeRaw === 'timed' || modeRaw === 'manual_closed' ? modeRaw : null;
  if (!mode) {
    return { ok: false, error: 'Chế độ mở web không hợp lệ.' };
  }

  const closeAtNum = Number(obj.closeAtMs ?? 0);
  if (!Number.isFinite(closeAtNum) || closeAtNum < 0) {
    return { ok: false, error: 'Thời điểm đóng web không hợp lệ.' };
  }
  const closeAtMs = mode === 'timed' ? Math.round(closeAtNum) : 0;
  if (mode === 'timed' && closeAtMs <= 0) {
    return { ok: false, error: 'Chế độ hẹn giờ cần thời điểm đóng hợp lệ.' };
  }

  const batchLabel =
    typeof obj.batchLabel === 'string' && obj.batchLabel.trim()
      ? obj.batchLabel.trim().slice(0, 120)
      : 'Ăn Khoai Môn';
  const closedMessage =
    typeof obj.closedMessage === 'string' ? obj.closedMessage.trim().slice(0, 500) : '';

  return {
    ok: true,
    schedule: {
      mode,
      closeAtMs,
      batchLabel,
      closedMessage,
      updatedBy: updatedBy.slice(0, 128),
      updatedAtMs: Date.now(),
    },
  };
}

export function sanitizeBrandInput(
  raw: unknown
): { ok: true; brand: SavedBrandCatalog } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Dữ liệu danh mục hãng không hợp lệ.' };
  }
  const obj = raw as Record<string, unknown>;
  const brandId = typeof obj.brandId === 'string' ? obj.brandId.trim() : '';
  if (!BRAND_ID_REGEX.test(brandId)) {
    return { ok: false, error: 'Mã hãng không hợp lệ.' };
  }
  const brandName =
    typeof obj.brandName === 'string' && obj.brandName.trim()
      ? obj.brandName.trim().slice(0, 120)
      : '';
  if (!brandName) {
    return { ok: false, error: 'Tên hãng không được để trống.' };
  }
  const sheetTab =
    typeof obj.sheetTab === 'string' && obj.sheetTab.trim()
      ? obj.sheetTab.trim().slice(0, 120)
      : brandName;

  if (!Array.isArray(obj.products) || obj.products.length === 0 || obj.products.length > 500) {
    return { ok: false, error: 'Danh mục cần từ 1 đến 500 sản phẩm.' };
  }

  const products: ProductItem[] = [];
  for (let i = 0; i < obj.products.length; i += 1) {
    const entry = obj.products[i];
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 160) : '';
    if (!name) continue;
    products.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 64) : `P-${i + 1}`,
      code:
        typeof item.code === 'string' && item.code.trim()
          ? item.code.trim().slice(0, 40)
          : `MẪU ${String(i + 1).padStart(2, '0')}`,
      name,
      group:
        typeof item.group === 'string' && item.group.trim()
          ? item.group.trim().slice(0, 120)
          : brandName,
      weight: Math.max(0, Number(item.weight) || 0),
      price: Math.max(0, Math.round(Number(item.price) || 0)),
      packagingNote:
        typeof item.packagingNote === 'string' && item.packagingNote.trim()
          ? item.packagingNote.trim().slice(0, 80)
          : undefined,
      textureNote:
        typeof item.textureNote === 'string' && item.textureNote.trim()
          ? item.textureNote.trim().slice(0, 160)
          : undefined,
      imageUrl:
        typeof item.imageUrl === 'string' &&
        item.imageUrl.trim() &&
        !/^\s*(javascript|data):/i.test(item.imageUrl)
          ? item.imageUrl.trim().slice(0, 500)
          : undefined,
      inStock: item.inStock !== false,
    });
  }

  if (products.length === 0) {
    return { ok: false, error: 'Không có sản phẩm hợp lệ trong danh mục.' };
  }

  return {
    ok: true,
    brand: {
      brandId,
      brandName,
      sheetTab,
      itemCount: products.length,
      products,
      updatedAtMs: Date.now(),
    },
  };
}
