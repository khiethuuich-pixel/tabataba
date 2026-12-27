import crypto from 'node:crypto';
import path from 'node:path';
import type { AdminVaultCategory, AdminVaultItem, AdminVaultStatus } from '../types/order.ts';

const VALID_CATEGORIES: AdminVaultCategory[] = ['order_bill', 'admin_note', 'supplier_doc'];
const VALID_STATUSES: AdminVaultStatus[] = ['pending', 'verified', 'ordered', 'delivered'];
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BASE64_LEN = 5_500_000;

export function sanitizeOptionalHttpsUrl(raw: unknown, maxLen = 1000): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    return parsed.toString().slice(0, maxLen);
  } catch {
    return '';
  }
}

export function extractGoogleDriveFileId(rawUrl: string): string {
  if (!rawUrl) return '';
  const directMatch = rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]{10,120})/);
  if (directMatch) return directMatch[1];
  try {
    const parsed = new URL(rawUrl);
    const idParam = parsed.searchParams.get('id') || '';
    if (/^[a-zA-Z0-9_-]{10,120}$/.test(idParam)) return idParam;
  } catch {
    return '';
  }
  return '';
}

export function buildDriveThumbnailUrl(driveUrl: string): string {
  const fileId = extractGoogleDriveFileId(driveUrl);
  if (!fileId) return '';
  return `https://drive.google.com/thumbnail?sz=w800&id=${fileId}`;
}

export function createVaultItemId(prefix = 'vault'): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'vault';
  const rand = crypto.randomBytes(6).toString('hex');
  return `${safePrefix}_${Date.now().toString(36)}_${rand}`;
}

export function resolveConfinedFilePath(baseDir: string, fileName: string): string | null {
  if (!/^[a-zA-Z0-9_-]{1,128}\.(jpg|png|webp)$/.test(fileName)) {
    return null;
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, fileName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

export interface ValidatedVaultImageUpload {
  base64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
}

export function validateVaultImageUpload(
  rawBase64: unknown,
  rawMimeType: unknown
): { ok: true; image: ValidatedVaultImageUpload | null } | { ok: false; error: string } {
  if (typeof rawBase64 !== 'string' || !rawBase64.trim()) {
    return { ok: true, image: null };
  }
  const base64 = rawBase64.trim();
  const normalizedMime =
    typeof rawMimeType === 'string' && rawMimeType.trim().toLowerCase() === 'image/jpg'
      ? 'image/jpeg'
      : typeof rawMimeType === 'string'
        ? rawMimeType.trim().toLowerCase()
        : 'image/jpeg';

  if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
    return { ok: false, error: 'Chỉ hỗ trợ tải lên ảnh JPG, PNG hoặc WEBP.' };
  }
  if (base64.length > MAX_UPLOAD_BASE64_LEN || !/^[A-Za-z0-9+/=]+$/.test(base64)) {
    return { ok: false, error: 'Ảnh tải lên không hợp lệ hoặc vượt quá dung lượng tối đa (~4MB).' };
  }
  const ext = normalizedMime === 'image/png' ? 'png' : normalizedMime === 'image/webp' ? 'webp' : 'jpg';
  return {
    ok: true,
    image: {
      base64,
      mimeType: normalizedMime as 'image/jpeg' | 'image/png' | 'image/webp',
      ext,
    },
  };
}

export function sanitizeVaultCreateInput(
  raw: unknown,
  adminUsername: string
):
  | { ok: true; item: AdminVaultItem; upload: ValidatedVaultImageUpload | null }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Dữ liệu lưu kho không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
  if (!title) {
    return { ok: false, error: 'Vui lòng nhập tiêu đề hoặc tên mục cần lưu.' };
  }

  const category: AdminVaultCategory = VALID_CATEGORIES.includes(body.category as AdminVaultCategory)
    ? (body.category as AdminVaultCategory)
    : 'admin_note';
  const status: AdminVaultStatus = VALID_STATUSES.includes(body.status as AdminVaultStatus)
    ? (body.status as AdminVaultStatus)
    : 'verified';

  const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : '';
  const customerContact =
    typeof body.customerContact === 'string' ? body.customerContact.trim().slice(0, 120) : '';
  const orderCode = typeof body.orderCode === 'string' ? body.orderCode.trim().slice(0, 48) : '';
  const txRef = typeof body.txRef === 'string' ? body.txRef.trim().slice(0, 80) : '';
  const itemsSummary = typeof body.itemsSummary === 'string' ? body.itemsSummary.trim().slice(0, 1500) : '';
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1500) : '';
  const rawAmount = Number(body.amountVnd || 0);
  const amountVnd =
    Number.isFinite(rawAmount) && rawAmount >= 0 ? Math.min(1_000_000_000, Math.round(rawAmount)) : 0;

  const billDriveUrl = sanitizeOptionalHttpsUrl(body.billDriveUrl, 1000);
  const explicitImageUrl = sanitizeOptionalHttpsUrl(body.imageUrl, 1000);
  const imageUrl = explicitImageUrl || buildDriveThumbnailUrl(billDriveUrl);

  const imageCheck = validateVaultImageUpload(body.imageBase64, body.imageMimeType);
  if (!imageCheck.ok) {
    return imageCheck;
  }

  const rawItemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
  const itemId =
    rawItemId && /^[a-zA-Z0-9_-]{1,128}$/.test(rawItemId)
      ? rawItemId
      : createVaultItemId(category === 'order_bill' ? 'bill' : 'note');

  const now = Date.now();
  return {
    ok: true,
    item: {
      itemId,
      category,
      title,
      customerName,
      customerContact,
      orderCode,
      amountVnd,
      txRef,
      itemsSummary,
      note,
      status,
      imageUrl,
      billDriveUrl,
      hasServerImage: Boolean(imageCheck.image),
      createdAtMs: now,
      updatedAtMs: now,
      createdBy: adminUsername.slice(0, 128),
      updatedBy: adminUsername.slice(0, 128),
    },
    upload: imageCheck.image,
  };
}

export function sanitizeVaultPatchInput(
  raw: unknown,
  existing: AdminVaultItem,
  adminUsername: string
): { ok: true; item: AdminVaultItem } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Dữ liệu cập nhật không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const title =
    typeof body.title === 'string' ? body.title.trim().slice(0, 140) || existing.title : existing.title;
  const category: AdminVaultCategory = VALID_CATEGORIES.includes(body.category as AdminVaultCategory)
    ? (body.category as AdminVaultCategory)
    : existing.category;
  const status: AdminVaultStatus = VALID_STATUSES.includes(body.status as AdminVaultStatus)
    ? (body.status as AdminVaultStatus)
    : existing.status;

  const customerName =
    typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : existing.customerName;
  const customerContact =
    typeof body.customerContact === 'string'
      ? body.customerContact.trim().slice(0, 120)
      : existing.customerContact;
  const orderCode =
    typeof body.orderCode === 'string' ? body.orderCode.trim().slice(0, 48) : existing.orderCode;
  const txRef = typeof body.txRef === 'string' ? body.txRef.trim().slice(0, 80) : existing.txRef;
  const itemsSummary =
    typeof body.itemsSummary === 'string' ? body.itemsSummary.trim().slice(0, 1500) : existing.itemsSummary;
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1500) : existing.note;

  let amountVnd = existing.amountVnd;
  if (body.amountVnd !== undefined) {
    const num = Number(body.amountVnd);
    if (Number.isFinite(num) && num >= 0) {
      amountVnd = Math.min(1_000_000_000, Math.round(num));
    }
  }

  return {
    ok: true,
    item: {
      ...existing,
      title,
      category,
      status,
      customerName,
      customerContact,
      orderCode,
      txRef,
      itemsSummary,
      note,
      amountVnd,
      updatedAtMs: Date.now(),
      updatedBy: adminUsername.slice(0, 128),
    },
  };
}

export function buildVaultItemFromVerifiedOrder(params: {
  orderCode: string;
  customerName: string;
  customerContact: string;
  customerNote: string;
  verifiedAmount: number;
  txRef: string;
  rows: unknown[];
  billDriveUrl: string;
  hasServerImage: boolean;
}): AdminVaultItem {
  const safeCode = params.orderCode.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'ORDER';
  const safeCustomerName = params.customerName.trim().slice(0, 120) || 'Khách đặt đơn';
  const safeContact = params.customerContact.trim().slice(0, 120);
  const safeDriveUrl = sanitizeOptionalHttpsUrl(params.billDriveUrl, 1000);
  const thumbUrl = buildDriveThumbnailUrl(safeDriveUrl);

  const lines: string[] = [];
  for (const row of params.rows) {
    if (!Array.isArray(row)) continue;
    const productTitle = String(row[1] || '').trim();
    const groupNote = String(row[2] || '').trim();
    const qty = Number(row[3] || 1);
    const priceLabel = String(row[4] || '').trim();
    if (productTitle) {
      lines.push(
        `${productTitle}${groupNote ? ` (${groupNote})` : ''} × ${qty}${priceLabel ? ` · ${priceLabel}₫` : ''}`
      );
    }
  }

  const now = Date.now();
  return {
    itemId: `order_${safeCode}_${now.toString(36)}`,
    category: 'order_bill',
    title: `${safeCode} · ${safeCustomerName}`.slice(0, 140),
    customerName: safeCustomerName,
    customerContact: safeContact,
    orderCode: safeCode,
    amountVnd: Math.max(0, Math.round(params.verifiedAmount)),
    txRef: params.txRef.trim().slice(0, 80),
    itemsSummary: lines.join('\n').slice(0, 1500),
    note: params.customerNote.trim().slice(0, 1500),
    status: 'verified',
    imageUrl: thumbUrl,
    billDriveUrl: safeDriveUrl,
    hasServerImage: params.hasServerImage,
    createdAtMs: now,
    updatedAtMs: now,
    createdBy: 'system_verified_order',
    updatedBy: 'system_verified_order',
  };
}

export function deriveGasVaultKey(sessionSecret: Buffer): string {
  return crypto
    .createHmac('sha256', sessionSecret)
    .update('buri-gas-vault-v4-key', 'utf8')
    .digest('hex')
    .slice(0, 40);
}

export function resolveGasVaultKey(sessionSecret: Buffer, explicitKey?: string): string {
  const trimmed = (explicitKey || '').trim();
  if (/^[a-f0-9]{32,64}$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return deriveGasVaultKey(sessionSecret);
}

export function renderAdminAppsScript(template: string, vaultKey: string): string {
  if (!/^[a-f0-9]{32,64}$/.test(vaultKey)) {
    throw new Error('Invalid vault key format');
  }
  return template.replace(
    /var\s+ADMIN_VAULT_KEY\s*=\s*'__ADMIN_VAULT_KEY__';/,
    `var ADMIN_VAULT_KEY = '${vaultKey}';`
  );
}

export function isPersonalizedAppsScriptReady(script: string): boolean {
  const trimmed = (script || '').trim();
  if (!trimmed || trimmed.includes('__ADMIN_VAULT_KEY__')) {
    return false;
  }
  return /ADMIN_VAULT_KEY\s*=\s*'[a-f0-9]{32,64}'/i.test(trimmed);
}

export function parseAllowedGasUrl(rawUrl: unknown, fallbackUrl = ''): string | null {
  const candidate = (typeof rawUrl === 'string' && rawUrl.trim()) || fallbackUrl.trim();
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'script.google.com' ||
      !parsed.pathname.startsWith('/macros/s/') ||
      !parsed.pathname.endsWith('/exec')
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeCloudVaultItem(raw: unknown): AdminVaultItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const itemId = typeof obj.itemId === 'string' ? obj.itemId.trim() : '';
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 140) : '';
  if (!itemId || !/^[a-zA-Z0-9_-]{1,128}$/.test(itemId) || !title) {
    return null;
  }

  const category: AdminVaultCategory = VALID_CATEGORIES.includes(obj.category as AdminVaultCategory)
    ? (obj.category as AdminVaultCategory)
    : 'admin_note';
  const status: AdminVaultStatus = VALID_STATUSES.includes(obj.status as AdminVaultStatus)
    ? (obj.status as AdminVaultStatus)
    : 'verified';

  const billDriveUrl = sanitizeOptionalHttpsUrl(obj.billDriveUrl, 1000);
  const explicitImageUrl = sanitizeOptionalHttpsUrl(obj.imageUrl, 1000);
  const imageUrl = explicitImageUrl || buildDriveThumbnailUrl(billDriveUrl);
  const rawAmount = Number(obj.amountVnd || 0);
  const amountVnd =
    Number.isFinite(rawAmount) && rawAmount >= 0 ? Math.min(1_000_000_000, Math.round(rawAmount)) : 0;
  const createdAtMs = Number(obj.createdAtMs) > 0 ? Math.round(Number(obj.createdAtMs)) : Date.now();
  const updatedAtMs = Number(obj.updatedAtMs) > 0 ? Math.round(Number(obj.updatedAtMs)) : createdAtMs;

  return {
    itemId,
    category,
    title,
    customerName: typeof obj.customerName === 'string' ? obj.customerName.trim().slice(0, 120) : '',
    customerContact: typeof obj.customerContact === 'string' ? obj.customerContact.trim().slice(0, 120) : '',
    orderCode: typeof obj.orderCode === 'string' ? obj.orderCode.trim().slice(0, 48) : '',
    amountVnd,
    txRef: typeof obj.txRef === 'string' ? obj.txRef.trim().slice(0, 80) : '',
    itemsSummary: typeof obj.itemsSummary === 'string' ? obj.itemsSummary.trim().slice(0, 1500) : '',
    note: typeof obj.note === 'string' ? obj.note.trim().slice(0, 1500) : '',
    status,
    imageUrl,
    billDriveUrl,
    hasServerImage: Boolean(obj.hasServerImage),
    createdAtMs,
    updatedAtMs,
    createdBy: typeof obj.createdBy === 'string' ? obj.createdBy.trim().slice(0, 128) : 'cloud_sync',
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy.trim().slice(0, 128) : 'cloud_sync',
  };
}

export function sanitizeCloudVaultItems(rawItems: unknown): AdminVaultItem[] {
  if (!Array.isArray(rawItems)) return [];
  const items: AdminVaultItem[] = [];
  const seen = new Set<string>();
  for (const raw of rawItems) {
    const clean = sanitizeCloudVaultItem(raw);
    if (!clean || seen.has(clean.itemId)) continue;
    seen.add(clean.itemId);
    items.push(clean);
    if (items.length >= 300) break;
  }
  return items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

