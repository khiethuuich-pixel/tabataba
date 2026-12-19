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
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  ProductItem,
  SavedBrandCatalog,
  StoreSchedule,
  StoreScheduleMode,
} from './types/order';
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
