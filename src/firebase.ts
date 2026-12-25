import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  AdminVaultCategory,
  AdminVaultItem,
  AdminVaultStatus,
  ChatMessage,
  ChatReplyTarget,
  ProductItem,
  SavedBrandCatalog,
  StoreSchedule,
  StoreScheduleMode,
} from './types/order';
import {
  CHAT_NAME_MAX_LEN,
  CHAT_QUERY_LIMIT,
  CHAT_SENDER_ID_MAX_LEN,
  CHAT_TEXT_MAX_LEN,
  buildReplySnippet,
  createChatId,
  detectChatPermissionError,
  isValidChatId,
  normalizeChatName,
  normalizeChatText,
  sortChatMessagesAsc,
} from './utils/chatLogic';
import { DEFAULT_CLOSED_MESSAGE, slugifyBrandId } from './utils/orderLogic';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    // Force HTTP long-polling so WebChannel streaming never stalls for 10s behind
    // mobile carrier proxies, VPNs, Safari/iOS WebKit, or embedded preview iframes.
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 20 },
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_EMAILS = ['myduyenn.0202@gmail.com', 'khiethuuich@gmail.com'] as const;
export const ADMIN_EMAIL = ADMIN_EMAILS[0];
export const STORE_SCHEDULE_PATH = 'storeConfig/schedule';
export const ACTIVE_CATALOG_PATH = 'storeConfig/activeCatalog';
export const CATALOG_LIBRARY_COLLECTION = 'catalogLibrary';
export const ADMIN_VAULT_COLLECTION = 'adminVault';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function isBootstrappedAdminUser(user: User | null): boolean {
  const email = user?.email?.toLowerCase();
  return Boolean(
    user && user.emailVerified && email && ADMIN_EMAILS.some((allowed) => allowed.toLowerCase() === email)
  );
}

export async function verifyAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isBootstrappedAdminUser(user)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admins/${user.uid}`);
  }
}

export async function signInAdminWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

function normalizeScheduleMode(raw: unknown): StoreScheduleMode {
  if (raw === 'timed' || raw === 'manual_closed' || raw === 'always_open') {
    return raw;
  }
  return 'always_open';
}

export function subscribeStoreSchedule(
  onData: (schedule: StoreSchedule | null) => void,
  onSyncError?: (error: Error) => void
): Unsubscribe {
  const scheduleRef = doc(db, 'storeConfig', 'schedule');
  return onSnapshot(
    scheduleRef,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      const mode = normalizeScheduleMode(data.mode);
      const closeAtMs =
        typeof data.closeAtMs === 'number' && Number.isFinite(data.closeAtMs) && data.closeAtMs >= 0
          ? data.closeAtMs
          : 0;
      const batchLabel =
        typeof data.batchLabel === 'string' && data.batchLabel.trim()
          ? data.batchLabel.trim().slice(0, 120)
          : 'Ăn Khoai Môn';
      const closedMessage =
        typeof data.closedMessage === 'string'
          ? data.closedMessage.slice(0, 500)
          : DEFAULT_CLOSED_MESSAGE;
      const updatedBy = typeof data.updatedBy === 'string' ? data.updatedBy.slice(0, 128) : undefined;

      onData({
        mode,
        closeAtMs,
        batchLabel,
        closedMessage,
        updatedBy,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, STORE_SCHEDULE_PATH);
      } catch (wrapped) {
        if (onSyncError && wrapped instanceof Error) {
          onSyncError(wrapped);
        }
      }
    }
  );
}

export async function saveStoreScheduleToFirestore(
  schedule: StoreSchedule
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Bạn cần đăng nhập tài khoản Google Admin để lưu thời gian mở web.');
  }

  const mode = normalizeScheduleMode(schedule.mode);
  const closeAtMs =
    mode === 'timed' ? Math.max(1, Math.round(Number(schedule.closeAtMs) || 0)) : 0;
  const batchLabel = (schedule.batchLabel || 'Buri Tabadi').trim().slice(0, 120) || 'Buri Tabadi';
  const closedMessage = (schedule.closedMessage ?? '').trim().slice(0, 500);
  const updatedBy = currentUser.uid.slice(0, 128);

  const payload = {
    mode,
    closeAtMs,
    batchLabel,
    closedMessage,
    updatedBy,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'storeConfig', 'schedule'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, STORE_SCHEDULE_PATH);
  }
}

function parseProductsFromJson(rawJson: unknown): ProductItem[] {
  if (typeof rawJson !== 'string' || rawJson.length < 2) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is ProductItem => Boolean(item && typeof item === 'object' && item.name))
      .map((item, idx) => ({
        id: String(item.id || `P-${idx + 1}`).slice(0, 64),
        code: String(item.code || `MẪU ${String(idx + 1).padStart(2, '0')}`).slice(0, 40),
        name: String(item.name).slice(0, 160),
        group: String(item.group || 'Đợt order').slice(0, 120),
        weight: Math.max(0, Number(item.weight) || 0),
        price: Math.max(0, Math.round(Number(item.price) || 0)),
        packagingNote: item.packagingNote ? String(item.packagingNote).slice(0, 80) : undefined,
        textureNote: item.textureNote ? String(item.textureNote).slice(0, 160) : undefined,
        imageUrl: item.imageUrl ? String(item.imageUrl).slice(0, 500) : undefined,
        inStock: item.inStock !== false,
      }));
  } catch {
    return [];
  }
}

function parseCatalogBrandDoc(data: Record<string, unknown>, fallbackId: string): SavedBrandCatalog | null {
  const products = parseProductsFromJson(data.productsJson);
  if (products.length === 0) return null;
  const brandId =
    typeof data.brandId === 'string' && /^[a-zA-Z0-9_\-]+$/.test(data.brandId)
      ? data.brandId.slice(0, 128)
      : fallbackId;
  const brandName =
    typeof data.brandName === 'string' && data.brandName.trim()
      ? data.brandName.trim().slice(0, 120)
      : 'Đợt order';
  const sheetTab =
    typeof data.sheetTab === 'string' && data.sheetTab.trim()
      ? data.sheetTab.trim().slice(0, 120)
      : brandName;
  const updatedAtMs =
    data.updatedAt instanceof Timestamp
      ? data.updatedAt.toMillis()
      : typeof data.updatedAtMs === 'number'
        ? data.updatedAtMs
        : Date.now();

  return {
    brandId,
    brandName,
    sheetTab,
    itemCount: products.length,
    products,
    updatedAtMs,
  };
}

function buildCatalogBrandPayload(brand: SavedBrandCatalog, uid: string) {
  const safeBrandName = (brand.brandName || 'Đợt mới').trim().slice(0, 120) || 'Đợt mới';
  const safeSheetTab = (brand.sheetTab || safeBrandName).trim().slice(0, 120) || safeBrandName;
  const safeBrandId =
    brand.brandId && /^[a-zA-Z0-9_\-]+$/.test(brand.brandId)
      ? brand.brandId.slice(0, 128)
      : slugifyBrandId(safeBrandName);
  const safeProducts = brand.products.slice(0, 500);
  const productsJson = JSON.stringify(safeProducts);

  if (safeProducts.length === 0) {
    throw new Error('Danh mục hãng cần ít nhất 1 sản phẩm để lưu.');
  }
  if (productsJson.length > 250000) {
    throw new Error('Danh mục quá lớn vượt giới hạn lưu trữ (250KB).');
  }

  return {
    brandId: safeBrandId,
    payload: {
      brandId: safeBrandId,
      brandName: safeBrandName,
      sheetTab: safeSheetTab,
      itemCount: safeProducts.length,
      productsJson,
      updatedBy: uid.slice(0, 128),
      updatedAt: serverTimestamp(),
    },
  };
}

export function subscribeActiveCatalog(
  onData: (active: SavedBrandCatalog | null) => void,
  onSyncError?: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'storeConfig', 'activeCatalog'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(parseCatalogBrandDoc(snap.data(), 'activeCatalog'));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, ACTIVE_CATALOG_PATH);
      } catch (wrapped) {
        if (onSyncError && wrapped instanceof Error) {
          onSyncError(wrapped);
        }
      }
    }
  );
}

export function subscribeCatalogLibrary(
  onData: (brands: SavedBrandCatalog[]) => void,
  onSyncError?: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, CATALOG_LIBRARY_COLLECTION), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: SavedBrandCatalog[] = [];
      snap.forEach((docSnap) => {
        const parsed = parseCatalogBrandDoc(docSnap.data(), docSnap.id);
        if (parsed) items.push(parsed);
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, CATALOG_LIBRARY_COLLECTION);
      } catch (wrapped) {
        if (onSyncError && wrapped instanceof Error) {
          onSyncError(wrapped);
        }
      }
    }
  );
}

export async function saveBrandToLibraryFirestore(brand: SavedBrandCatalog): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Bạn cần đăng nhập Google Admin để lưu hãng vào thư viện.');
  }
  const { brandId, payload } = buildCatalogBrandPayload(brand, currentUser.uid);
  try {
    await setDoc(doc(db, CATALOG_LIBRARY_COLLECTION, brandId), payload);
    return brandId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${CATALOG_LIBRARY_COLLECTION}/${brandId}`);
  }
}

export async function publishActiveCatalogFirestore(brand: SavedBrandCatalog): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Bạn cần đăng nhập Google Admin để đổi hãng đang mở bán trên web.');
  }
  const { brandId, payload } = buildCatalogBrandPayload(brand, currentUser.uid);
  try {
    // Save in library AND publish as active storefront catalog for all customers
    await setDoc(doc(db, CATALOG_LIBRARY_COLLECTION, brandId), payload);
    await setDoc(doc(db, 'storeConfig', 'activeCatalog'), payload);
    return brandId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ACTIVE_CATALOG_PATH);
  }
}

export async function deleteBrandFromLibraryFirestore(brandId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Bạn cần đăng nhập Google Admin để xóa hãng khỏi thư viện.');
  }
  try {
    await deleteDoc(doc(db, CATALOG_LIBRARY_COLLECTION, brandId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${CATALOG_LIBRARY_COLLECTION}/${brandId}`);
  }
}

function sanitizeVaultHttpsUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 1000);
  if (!trimmed.startsWith('https://')) return '';
  return trimmed;
}

function normalizeVaultCategory(raw: unknown): AdminVaultCategory {
  if (raw === 'order_bill' || raw === 'supplier_doc' || raw === 'admin_note') return raw;
  return 'admin_note';
}

function normalizeVaultStatus(raw: unknown): AdminVaultStatus {
  if (raw === 'pending' || raw === 'verified' || raw === 'ordered' || raw === 'delivered') {
    return raw;
  }
  return 'verified';
}

function parseAdminVaultDoc(data: Record<string, unknown>, fallbackId: string): AdminVaultItem | null {
  const title = typeof data.title === 'string' && data.title.trim() ? data.title.trim().slice(0, 140) : '';
  if (!title) return null;
  const itemId =
    typeof data.itemId === 'string' && /^[a-zA-Z0-9_\-]+$/.test(data.itemId)
      ? data.itemId.slice(0, 128)
      : fallbackId;
  const createdAtMs =
    data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
  const updatedAtMs =
    data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : createdAtMs;

  return {
    itemId,
    category: normalizeVaultCategory(data.category),
    title,
    customerName: typeof data.customerName === 'string' ? data.customerName.slice(0, 120) : '',
    customerContact: typeof data.customerContact === 'string' ? data.customerContact.slice(0, 120) : '',
    orderCode: typeof data.orderCode === 'string' ? data.orderCode.slice(0, 48) : '',
    amountVnd:
      typeof data.amountVnd === 'number' && Number.isFinite(data.amountVnd) && data.amountVnd >= 0
        ? Math.round(data.amountVnd)
        : 0,
    txRef: typeof data.txRef === 'string' ? data.txRef.slice(0, 80) : '',
    itemsSummary: typeof data.itemsSummary === 'string' ? data.itemsSummary.slice(0, 1500) : '',
    note: typeof data.note === 'string' ? data.note.slice(0, 1500) : '',
    status: normalizeVaultStatus(data.status),
    imageUrl: sanitizeVaultHttpsUrl(data.imageUrl),
    billDriveUrl: sanitizeVaultHttpsUrl(data.billDriveUrl),
    createdAtMs,
    updatedAtMs,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy.slice(0, 128) : undefined,
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy.slice(0, 128) : undefined,
  };
}

export function subscribeAdminVault(
  onData: (items: AdminVaultItem[]) => void,
  onSyncError?: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, ADMIN_VAULT_COLLECTION), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: AdminVaultItem[] = [];
      snap.forEach((docSnap) => {
        const parsed = parseAdminVaultDoc(docSnap.data(), docSnap.id);
        if (parsed) items.push(parsed);
      });
      items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ADMIN_VAULT_COLLECTION);
      } catch (wrapped) {
        if (onSyncError && wrapped instanceof Error) {
          onSyncError(wrapped);
        }
      }
    }
  );
}

export async function saveAdminVaultItemFirestore(item: AdminVaultItem): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Bạn cần đăng nhập Google Admin để lưu vào kho đám mây.');
  }
  const safeId =
    item.itemId && /^[a-zA-Z0-9_\-]+$/.test(item.itemId)
      ? item.itemId.slice(0, 128)
      : `vault_${Date.now().toString(36)}`;
  const docRef = doc(db, ADMIN_VAULT_COLLECTION, safeId);
  const uid = currentUser.uid.slice(0, 128);

  const baseFields = {
    itemId: safeId,
    category: normalizeVaultCategory(item.category),
    title: (item.title || 'Mục lưu trữ').trim().slice(0, 140) || 'Mục lưu trữ',
    customerName: (item.customerName || '').trim().slice(0, 120),
    customerContact: (item.customerContact || '').trim().slice(0, 120),
    orderCode: (item.orderCode || '').trim().slice(0, 48),
    amountVnd: Math.max(0, Math.min(1_000_000_000, Math.round(Number(item.amountVnd) || 0))),
    txRef: (item.txRef || '').trim().slice(0, 80),
    itemsSummary: (item.itemsSummary || '').trim().slice(0, 1500),
    note: (item.note || '').trim().slice(0, 1500),
    status: normalizeVaultStatus(item.status),
    imageUrl: sanitizeVaultHttpsUrl(item.imageUrl),
    billDriveUrl: sanitizeVaultHttpsUrl(item.billDriveUrl),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      await setDoc(docRef, {
        ...baseFields,
        createdBy: existingData.createdBy || uid,
        createdAt: existingData.createdAt || serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...baseFields,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
    }
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ADMIN_VAULT_COLLECTION}/${safeId}`);
  }
}

export async function deleteAdminVaultItemFirestore(itemId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Bạn cần đăng nhập Google Admin để xóa mục khỏi kho.');
  }
  try {
    await deleteDoc(doc(db, ADMIN_VAULT_COLLECTION, itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ADMIN_VAULT_COLLECTION}/${itemId}`);
  }
}

export const CHAT_MESSAGES_COLLECTION = 'chatMessages';

function parseChatMessageDoc(
  data: Record<string, unknown>,
  fallbackId: string,
  hasPendingWrites: boolean
): ChatMessage | null {
  const messageId = isValidChatId(data.messageId) ? data.messageId : fallbackId;
  if (!isValidChatId(messageId)) return null;
  const senderId = isValidChatId(data.senderId, CHAT_SENDER_ID_MAX_LEN) ? data.senderId : '';
  if (!senderId) return null;
  const senderName = typeof data.senderName === 'string' ? normalizeChatName(data.senderName) : '';
  const text = typeof data.text === 'string' ? data.text.trim().slice(0, CHAT_TEXT_MAX_LEN) : '';
  if (!senderName || !text) return null;
  const replyToId = isValidChatId(data.replyToId) ? data.replyToId : '';
  const replyToName =
    replyToId && typeof data.replyToName === 'string' ? normalizeChatName(data.replyToName) : '';
  const replyToSnippet =
    replyToId && typeof data.replyToSnippet === 'string' ? buildReplySnippet(data.replyToSnippet) : '';
  const createdAtMs =
    data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();

  return {
    messageId,
    senderId,
    senderName,
    isAdmin: data.isAdmin === true,
    text,
    replyToId,
    replyToName,
    replyToSnippet,
    createdAtMs,
    isPending: hasPendingWrites,
  };
}

export function subscribeChatMessages(
  onData: (messages: ChatMessage[]) => void,
  onSyncError?: (info: { error: Error; isPermissionDenied: boolean }) => void
): Unsubscribe {
  const q = query(
    collection(db, CHAT_MESSAGES_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(CHAT_QUERY_LIMIT)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ChatMessage[] = [];
      snap.forEach((docSnap) => {
        const parsed = parseChatMessageDoc(
          docSnap.data(),
          docSnap.id,
          docSnap.metadata.hasPendingWrites
        );
        if (parsed) items.push(parsed);
      });
      onData(sortChatMessagesAsc(items));
    },
    (error) => {
      const errObj = error instanceof Error ? error : new Error(String(error));
      const isPermissionDenied = detectChatPermissionError(errObj);
      console.error('Chat Firestore Error:', errObj.message);
      if (onSyncError) {
        onSyncError({ error: errObj, isPermissionDenied });
      }
    }
  );
}

export async function sendChatMessageFirestore(params: {
  senderId: string;
  senderName: string;
  text: string;
  isGoogleAdmin: boolean;
  replyTo?: ChatReplyTarget | null;
}): Promise<string> {
  const safeSenderId = isValidChatId(params.senderId, CHAT_SENDER_ID_MAX_LEN)
    ? params.senderId
    : createChatId('usr').slice(0, CHAT_SENDER_ID_MAX_LEN);
  const safeSenderName = normalizeChatName(params.senderName).slice(0, CHAT_NAME_MAX_LEN);
  const safeText = normalizeChatText(params.text);

  if (!safeSenderName) {
    throw new Error('Bạn nhập tên hiển thị trước khi gửi tin nhắn nha.');
  }
  if (!safeText) {
    throw new Error('Bạn chưa nhập nội dung tin nhắn.');
  }

  const messageId = createChatId('msg');
  const replyValid = params.replyTo && isValidChatId(params.replyTo.messageId);
  // Only set isAdmin: true when backed by a verified Firebase Admin session; rules reject spoofing.
  const verifiedFirebaseAdmin = Boolean(
    params.isGoogleAdmin && auth.currentUser && auth.currentUser.emailVerified
  );

  const payload = {
    messageId,
    senderId: safeSenderId,
    senderName: safeSenderName,
    isAdmin: verifiedFirebaseAdmin,
    text: safeText,
    replyToId: replyValid ? params.replyTo!.messageId : '',
    replyToName: replyValid ? normalizeChatName(params.replyTo!.senderName) : '',
    replyToSnippet: replyValid ? buildReplySnippet(params.replyTo!.snippet) : '',
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, CHAT_MESSAGES_COLLECTION, messageId), payload);
    return messageId;
  } catch (error) {
    const errObj = error instanceof Error ? error : new Error(String(error));
    if (detectChatPermissionError(errObj)) {
      const friendly = new Error(
        'PERMISSION_DENIED: Phòng chat chưa được cấp quyền trên Firebase Console (cần publish firestore.rules mới).'
      );
      throw friendly;
    }
    throw errObj;
  }
}

export async function deleteChatMessageFirestore(messageId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Bạn cần đăng nhập Google Admin để xóa tin nhắn.');
  }
  if (!isValidChatId(messageId)) {
    throw new Error('Mã tin nhắn không hợp lệ.');
  }
  await deleteDoc(doc(db, CHAT_MESSAGES_COLLECTION, messageId));
}
