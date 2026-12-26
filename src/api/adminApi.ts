import type { RulePage, SavedBrandCatalog, ShopSettings, StoreSchedule } from '../types/order';

export type AdminAuthMode = 'loading' | 'needs_claim' | 'claimed' | 'env_configured';

export type StoreStateBackend = 'redis' | 'fallback';

export interface AdminStatusResponse {
  mode: 'needs_claim' | 'claimed' | 'env_configured';
  authenticated: boolean;
  username: string | null;
  token: string | null;
  storeStateBackend?: StoreStateBackend;
}

export interface StoreStateResponse {
  schedule: StoreSchedule | null;
  activeCatalog: SavedBrandCatalog | null;
  shopSettings: Partial<ShopSettings> | null;
  ruleDeck: RulePage[] | null;
}

function authHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    headers['X-Admin-Token'] = token;
  }
  return headers;
}

function tokenOnlyHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    headers['X-Admin-Token'] = token;
  }
  return headers;
}

export class AdminApiError extends Error {
  status: number;
  storageMode?: BrandLibraryStorageMode;

  constructor(message: string, status: number, storageMode?: BrandLibraryStorageMode) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.storageMode = storageMode;
  }
}

export function isAdminUnauthorizedError(err: unknown): boolean {
  if (err instanceof AdminApiError) return err.status === 401;
  if (err && typeof err === 'object' && 'status' in err && (err as { status?: unknown }).status === 401) {
    return true;
  }
  const msg = err instanceof Error ? err.message : '';
  return msg.includes('hết hạn hoặc không hợp lệ');
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function fetchStoreState(): Promise<StoreStateResponse | null> {
  try {
    const res = await fetch('/api/store/state', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await parseJsonSafe(res);
    return {
      schedule: (data.schedule as StoreSchedule | null) || null,
      activeCatalog: (data.activeCatalog as SavedBrandCatalog | null) || null,
      shopSettings: (data.shopSettings as Partial<ShopSettings> | null) || null,
      ruleDeck: Array.isArray(data.ruleDeck) && data.ruleDeck.length > 0 ? (data.ruleDeck as RulePage[]) : null,
    };
  } catch {
    return null;
  }
}

export async function fetchAdminStatus(token: string | null): Promise<AdminStatusResponse | null> {
  try {
    const res = await fetch('/api/admin/status', {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: tokenOnlyHeaders(token),
    });
    if (!res.ok) return null;
    const data = await parseJsonSafe(res);
    const mode =
      data.mode === 'env_configured' || data.mode === 'claimed' || data.mode === 'needs_claim'
        ? data.mode
        : 'needs_claim';
    const storeStateBackend: StoreStateBackend | undefined =
      data.storeStateBackend === 'redis' || data.storeStateBackend === 'fallback'
        ? data.storeStateBackend
        : undefined;
    return {
      mode,
      authenticated: Boolean(data.authenticated),
      username: typeof data.username === 'string' ? data.username : null,
      token: typeof data.token === 'string' && data.token.trim() ? data.token.trim() : null,
      ...(storeStateBackend ? { storeStateBackend } : {}),
    };
  } catch {
    return null;
  }
}

export async function claimAdminAccount(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  let res: Response;
  try {
    res = await fetch('/api/admin/claim', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ username, password }),
    });
  } catch {
    throw new Error('Không thể kết nối máy chủ để đăng nhập Admin. Hãy tải lại trang rồi thử lại.');
  }
  if (res.status === 409) {
    return loginAdminWithPassword(username, password, false);
  }
  const data = await parseJsonSafe(res);
  if (!res.ok || typeof data.token !== 'string' || typeof data.username !== 'string') {
    if (res.status >= 500) {
      throw new Error(`Máy chủ đang lỗi (${res.status}) khi tạo tài khoản Admin. Vui lòng thử lại sau vài giây.`);
    }
    throw new Error(String(data.error || 'Không thể tạo tài khoản Admin lúc này.'));
  }
  return { token: data.token, username: data.username };
}

export async function loginAdminWithPassword(
  username: string,
  password: string,
  allowClaimFallback = true
): Promise<{ token: string; username: string }> {
  let res: Response;
  try {
    res = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ username, password }),
    });
  } catch {
    throw new Error('Không thể kết nối máy chủ để đăng nhập Admin. Hãy tải lại trang rồi thử lại.');
  }
  const data = await parseJsonSafe(res);
  if (allowClaimFallback && res.status === 409 && data.code === 'NEEDS_CLAIM') {
    return claimAdminAccount(username, password);
  }
  if (!res.ok || typeof data.token !== 'string' || typeof data.username !== 'string') {
    if (res.status >= 500) {
      throw new Error(`Máy chủ đang lỗi (${res.status}) khi đăng nhập Admin. Vui lòng thử lại sau vài giây.`);
    }
    throw new Error(String(data.error || 'Sai ID hoặc mật khẩu Admin.'));
  }
  return { token: data.token, username: data.username };
}

export async function logoutAdminSession(token: string | null): Promise<void> {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: authHeaders(token),
    });
  } catch {
    // Clear client session memory even if network fails
  }
}

export interface StoreStateCloudSyncMeta {
  cloudSynced?: boolean;
  cloudStorageMode?: string;
  cloudMessage?: string;
}

export async function saveShopSettingsViaApi(
  token: string,
  settings: ShopSettings
): Promise<Partial<ShopSettings> & { __cloudSync?: StoreStateCloudSyncMeta }> {
  const res = await fetch('/api/admin/settings', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(settings),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.shopSettings) {
    throw new AdminApiError(
      String(data.error || 'Không thể lưu cài đặt kết nối lên máy chủ.'),
      res.status
    );
  }
  const result = { ...(data.shopSettings as Partial<ShopSettings>) } as Partial<ShopSettings> & {
    __cloudSync?: StoreStateCloudSyncMeta;
  };
  if (typeof data.cloudSynced === 'boolean') {
    Object.defineProperty(result, '__cloudSync', {
      value: {
        cloudSynced: data.cloudSynced,
        cloudStorageMode: typeof data.cloudStorageMode === 'string' ? data.cloudStorageMode : undefined,
        cloudMessage: typeof data.cloudMessage === 'string' ? data.cloudMessage : undefined,
      },
      enumerable: false,
    });
  }
  return result;
}

export async function saveRuleDeckViaApi(
  token: string,
  ruleDeck: RulePage[]
): Promise<RulePage[] & { __cloudSync?: StoreStateCloudSyncMeta }> {
  const res = await fetch('/api/admin/rules', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify({ ruleDeck }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !Array.isArray(data.ruleDeck)) {
    throw new AdminApiError(
      String(data.error || 'Không thể lưu nội dung lưu ý lên máy chủ.'),
      res.status
    );
  }
  const result = [...(data.ruleDeck as RulePage[])] as RulePage[] & {
    __cloudSync?: StoreStateCloudSyncMeta;
  };
  if (typeof data.cloudSynced === 'boolean') {
    Object.defineProperty(result, '__cloudSync', {
      value: {
        cloudSynced: data.cloudSynced,
        cloudStorageMode: typeof data.cloudStorageMode === 'string' ? data.cloudStorageMode : undefined,
        cloudMessage: typeof data.cloudMessage === 'string' ? data.cloudMessage : undefined,
      },
      enumerable: false,
    });
  }
  return result;
}

export async function saveScheduleViaApi(
  token: string,
  schedule: StoreSchedule
): Promise<StoreSchedule & { __cloudSync?: StoreStateCloudSyncMeta }> {
  const res = await fetch('/api/admin/schedule', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(schedule),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.schedule) {
    throw new AdminApiError(String(data.error || 'Không thể lưu lịch mở web.'), res.status);
  }
  const result = { ...(data.schedule as StoreSchedule) } as StoreSchedule & {
    __cloudSync?: StoreStateCloudSyncMeta;
  };
  if (typeof data.cloudSynced === 'boolean') {
    Object.defineProperty(result, '__cloudSync', {
      value: {
        cloudSynced: data.cloudSynced,
        cloudStorageMode: typeof data.cloudStorageMode === 'string' ? data.cloudStorageMode : undefined,
        cloudMessage: typeof data.cloudMessage === 'string' ? data.cloudMessage : undefined,
      },
      enumerable: false,
    });
  }
  return result;
}

export type BrandLibraryStorageMode =
  | 'idle'
  | 'google_drive'
  | 'needs_script_update'
  | 'key_mismatch'
  | 'drive_error';

export interface BrandLibrarySyncResponse {
  brands: SavedBrandCatalog[];
  storageMode: BrandLibraryStorageMode;
  folderName: string;
  folderUrl: string;
  cloudMessage: string;
}

function parseBrandLibraryMode(raw: unknown): BrandLibraryStorageMode {
  if (
    raw === 'google_drive' ||
    raw === 'needs_script_update' ||
    raw === 'key_mismatch' ||
    raw === 'drive_error'
  ) {
    return raw;
  }
  return 'drive_error';
}

export async function fetchBrandLibraryViaApi(
  token: string,
  gasUrl?: string
): Promise<BrandLibrarySyncResponse> {
  const res = await fetch(withGasUrlQuery('/api/admin/library', gasUrl), {
    cache: 'no-store',
    headers: authHeaders(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !Array.isArray(data.brands)) {
    throw new AdminApiError(
      String(data.error || 'Không thể tải thư viện hãng từ Google Drive.'),
      res.status
    );
  }
  return {
    brands: data.brands as SavedBrandCatalog[],
    storageMode: parseBrandLibraryMode(data.storageMode),
    folderName: typeof data.folderName === 'string' ? data.folderName : 'Buri Tabadi - Thu Vien Hang',
    folderUrl: typeof data.folderUrl === 'string' ? data.folderUrl : '',
    cloudMessage: typeof data.cloudMessage === 'string' ? data.cloudMessage : '',
  };
}

export async function saveBrandViaApi(
  token: string,
  brand: SavedBrandCatalog,
  gasUrl?: string
): Promise<BrandLibrarySyncResponse> {
  const res = await fetch('/api/admin/library', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({
      ...brand,
      ...(gasUrl?.trim() ? { gasUrl: gasUrl.trim() } : {}),
    }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !Array.isArray(data.brands)) {
    throw new AdminApiError(
      String(data.error || 'Không thể lưu hãng lên Google Drive của hutiuxaobo@gmail.com.'),
      res.status,
      data.storageMode ? parseBrandLibraryMode(data.storageMode) : undefined
    );
  }
  return {
    brands: data.brands as SavedBrandCatalog[],
    storageMode: parseBrandLibraryMode(data.storageMode),
    folderName: typeof data.folderName === 'string' ? data.folderName : 'Buri Tabadi - Thu Vien Hang',
    folderUrl: typeof data.folderUrl === 'string' ? data.folderUrl : '',
    cloudMessage: typeof data.cloudMessage === 'string' ? data.cloudMessage : '',
  };
}

export async function publishActiveCatalogViaApi(
  token: string,
  brand: SavedBrandCatalog,
  gasUrl?: string
): Promise<{
  activeCatalog: SavedBrandCatalog;
  brands: SavedBrandCatalog[];
  storageMode: BrandLibraryStorageMode;
  folderName: string;
  folderUrl: string;
  cloudMessage: string;
}> {
  const res = await fetch('/api/admin/active-catalog', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({
      ...brand,
      ...(gasUrl?.trim() ? { gasUrl: gasUrl.trim() } : {}),
    }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.activeCatalog || !Array.isArray(data.brands)) {
    throw new AdminApiError(
      String(data.error || 'Không thể mở bán hãng này lúc này.'),
      res.status
    );
  }
  return {
    activeCatalog: data.activeCatalog as SavedBrandCatalog,
    brands: data.brands as SavedBrandCatalog[],
    storageMode: parseBrandLibraryMode(data.storageMode),
    folderName: typeof data.folderName === 'string' ? data.folderName : 'Buri Tabadi - Thu Vien Hang',
    folderUrl: typeof data.folderUrl === 'string' ? data.folderUrl : '',
    cloudMessage: typeof data.cloudMessage === 'string' ? data.cloudMessage : '',
  };
}

export async function deleteBrandViaApi(
  token: string,
  brandId: string,
  gasUrl?: string
): Promise<BrandLibrarySyncResponse> {
  const res = await fetch(
    withGasUrlQuery(`/api/admin/library/${encodeURIComponent(brandId)}`, gasUrl),
    {
      method: 'DELETE',
      headers: authHeaders(token),
    }
  );
  const data = await parseJsonSafe(res);
  if (!res.ok || !Array.isArray(data.brands)) {
    throw new AdminApiError(
      String(data.error || 'Không thể xóa hãng khỏi Google Drive của hutiuxaobo@gmail.com.'),
      res.status,
      data.storageMode ? parseBrandLibraryMode(data.storageMode) : undefined
    );
  }
  return {
    brands: data.brands as SavedBrandCatalog[],
    storageMode: parseBrandLibraryMode(data.storageMode),
    folderName: typeof data.folderName === 'string' ? data.folderName : 'Buri Tabadi - Thu Vien Hang',
    folderUrl: typeof data.folderUrl === 'string' ? data.folderUrl : '',
    cloudMessage: typeof data.cloudMessage === 'string' ? data.cloudMessage : '',
  };
}

export type VaultStorageMode = 'google_cloud' | 'local_fallback' | 'key_mismatch';

export interface VaultSyncResponse {
  items: import('../types/order').AdminVaultItem[];
  storageMode: VaultStorageMode;
  cloudMessage: string;
}

export interface CreateVaultItemPayload {
  title: string;
  category: 'order_bill' | 'admin_note' | 'supplier_doc';
  customerName?: string;
  customerContact?: string;
  orderCode?: string;
  amountVnd?: number;
  txRef?: string;
  itemsSummary?: string;
  note?: string;
  status?: 'pending' | 'verified' | 'ordered' | 'delivered';
  imageUrl?: string;
  billDriveUrl?: string;
  imageBase64?: string;
  imageMimeType?: string;
}

function parseStorageMode(raw: unknown): VaultStorageMode {
  return raw === 'google_cloud' || raw === 'key_mismatch' ? raw : 'local_fallback';
}

function withGasUrlQuery(path: string, gasUrl?: string): string {
  const trimmed = (gasUrl || '').trim();
  if (!trimmed) return path;
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}gasUrl=${encodeURIComponent(trimmed)}`;
}

export interface AdminGasScriptResponse {
  script: string;
  vaultKeyLine: string;
}

export async function fetchAdminGasScriptViaApi(token: string): Promise<AdminGasScriptResponse> {
  const res = await fetch('/api/admin/gas-script', {
    cache: 'no-store',
    headers: authHeaders(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || typeof data.script !== 'string' || !data.script.trim()) {
    throw new AdminApiError(
      String(data.error || 'Không thể tải Mã Apps Script kèm khóa bảo mật Admin từ máy chủ.'),
      res.status
    );
  }
  const script = data.script;
  if (script.includes('__ADMIN_VAULT_KEY__')) {
    throw new AdminApiError('Mã Apps Script từ máy chủ chưa gắn khóa bảo mật hợp lệ.', 500);
  }
  const matchedLine = script.match(/var\s+ADMIN_VAULT_KEY\s*=\s*'[a-f0-9]{32,64}';/i)?.[0] || '';
  const vaultKeyLine =
    typeof data.vaultKeyLine === 'string' && data.vaultKeyLine.trim()
      ? data.vaultKeyLine.trim()
      : matchedLine;
  return { script, vaultKeyLine };
}

export async function fetchAdminVaultViaApi(
  token: string,
  gasUrl?: string
): Promise<VaultSyncResponse> {
  const res = await fetch(withGasUrlQuery('/api/admin/vault', gasUrl), {
    cache: 'no-store',
    headers: authHeaders(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !Array.isArray(data.items)) {
    throw new Error(String(data.error || 'Không thể tải kho lưu trữ Admin.'));
  }
  return {
    items: data.items as import('../types/order').AdminVaultItem[],
    storageMode: parseStorageMode(data.storageMode),
    cloudMessage: typeof data.cloudMessage === 'string' ? data.cloudMessage : '',
  };
}

export async function createAdminVaultItemViaApi(
  token: string,
  payload: CreateVaultItemPayload,
  gasUrl?: string
): Promise<{
  item: import('../types/order').AdminVaultItem;
  items: import('../types/order').AdminVaultItem[];
  storageMode: VaultStorageMode;
  cloudMessage: string;
}> {
  const res = await fetch('/api/admin/vault', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({
      ...payload,
      ...(gasUrl?.trim() ? { gasUrl: gasUrl.trim() } : {}),
    }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.item || !Array.isArray(data.items)) {
    throw new Error(String(data.error || 'Không thể lưu mục mới vào kho Admin.'));
  }
  return {
    item: data.item as import('../types/order').AdminVaultItem,
    items: data.items as import('../types/order').AdminVaultItem[],
    storageMode: parseStorageMode(data.storageMode),
    cloudMessage: typeof data.cloudMessage === 'string' ? data.cloudMessage : '',
  };
}

export async function updateAdminVaultItemViaApi(
  token: string,
  itemId: string,
  patch: Partial<CreateVaultItemPayload>,
  gasUrl?: string
): Promise<{
  item: import('../types/order').AdminVaultItem;
  items: import('../types/order').AdminVaultItem[];
  storageMode: VaultStorageMode;
}> {
  const res = await fetch(`/api/admin/vault/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({
      ...patch,
      ...(gasUrl?.trim() ? { gasUrl: gasUrl.trim() } : {}),
    }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.item || !Array.isArray(data.items)) {
    throw new Error(String(data.error || 'Không thể cập nhật mục trong kho Admin.'));
  }
  return {
    item: data.item as import('../types/order').AdminVaultItem,
    items: data.items as import('../types/order').AdminVaultItem[],
    storageMode: parseStorageMode(data.storageMode),
  };
}

export async function deleteAdminVaultItemViaApi(
  token: string,
  itemId: string,
  gasUrl?: string
): Promise<{
  items: import('../types/order').AdminVaultItem[];
  storageMode: VaultStorageMode;
}> {
  const res = await fetch(withGasUrlQuery(`/api/admin/vault/${encodeURIComponent(itemId)}`, gasUrl), {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !Array.isArray(data.items)) {
    throw new Error(String(data.error || 'Không thể xóa mục khỏi kho Admin.'));
  }
  return {
    items: data.items as import('../types/order').AdminVaultItem[],
    storageMode: parseStorageMode(data.storageMode),
  };
}

export async function fetchAdminVaultImageBlobUrl(
  token: string,
  itemId: string,
  gasUrl?: string
): Promise<string | null> {
  try {
    const res = await fetch(withGasUrlQuery(`/api/admin/vault/${encodeURIComponent(itemId)}/image`, gasUrl), {
      cache: 'no-store',
      headers: tokenOnlyHeaders(token),
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function fetchAdminOrdersViaApi(
  token: string,
  sheetTab: string,
  gasUrl?: string
): Promise<import('../types/order').AdminOrdersListResponse> {
  const params = new URLSearchParams();
  if (sheetTab.trim()) params.set('sheetTab', sheetTab.trim());
  if (gasUrl?.trim()) params.set('gasUrl', gasUrl.trim());
  const res = await fetch(`/api/admin/orders?${params.toString()}`, {
    cache: 'no-store',
    headers: authHeaders(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new AdminApiError(
      String(data.error || data.message || 'Không thể tải danh sách đơn hàng từ Google Sheet.'),
      res.status
    );
  }
  const parseOrderStorageMode = (
    raw: unknown
  ): 'apps_script' | 'redis_overlay' | 'local_overlay' | 'unavailable' | undefined => {
    if (
      raw === 'apps_script' ||
      raw === 'redis_overlay' ||
      raw === 'local_overlay' ||
      raw === 'unavailable'
    ) {
      return raw;
    }
    return undefined;
  };
  const storageMode = parseOrderStorageMode(data.storageMode);
  return {
    ok: Boolean(data.ok),
    editSupported: Boolean(data.editSupported),
    ...(storageMode ? { storageMode } : {}),
    source:
      data.source === 'apps_script' || data.source === 'public_tracker' ? data.source : 'unavailable',
    sheetTab: typeof data.sheetTab === 'string' ? data.sheetTab : sheetTab,
    availableTabs: Array.isArray(data.availableTabs)
      ? data.availableTabs.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [],
    orders: Array.isArray(data.orders)
      ? (data.orders as import('../types/order').AdminEditableOrderRecord[])
      : [],
    ...(typeof data.message === 'string' && data.message.trim() ? { message: data.message } : {}),
  };
}

export async function updateAdminOrderViaApi(
  token: string,
  payload: import('../types/order').AdminOrderUpdatePayload
): Promise<{
  ok: boolean;
  storageMode?: 'apps_script' | 'redis_overlay' | 'local_overlay';
  order: import('../types/order').AdminEditableOrderRecord | null;
  orders: import('../types/order').AdminEditableOrderRecord[];
  availableTabs: string[];
  sheetTab: string;
  vaultSynced: boolean;
  message: string;
}> {
  const res = await fetch('/api/admin/orders', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || data.ok === false) {
    throw new AdminApiError(
      String(data.error || data.message || 'Không thể lưu chỉnh sửa đơn hàng lên Google Sheet.'),
      res.status
    );
  }
  const storageMode =
    data.storageMode === 'apps_script' ||
    data.storageMode === 'redis_overlay' ||
    data.storageMode === 'local_overlay'
      ? data.storageMode
      : undefined;
  return {
    ok: true,
    ...(storageMode ? { storageMode } : {}),
    order: (data.order as import('../types/order').AdminEditableOrderRecord | null) || null,
    orders: Array.isArray(data.orders)
      ? (data.orders as import('../types/order').AdminEditableOrderRecord[])
      : [],
    availableTabs: Array.isArray(data.availableTabs)
      ? data.availableTabs.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [],
    sheetTab: typeof data.sheetTab === 'string' ? data.sheetTab : payload.sheetTab,
    vaultSynced: Boolean(data.vaultSynced),
    message: typeof data.message === 'string' ? data.message : 'Đã cập nhật đơn hàng thành công.',
  };
}
