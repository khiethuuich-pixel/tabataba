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
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { StoreSchedule, StoreScheduleMode } from './types/order';
import { DEFAULT_CLOSED_MESSAGE } from './utils/orderLogic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_EMAIL = 'khiethuuich@gmail.com';
export const STORE_SCHEDULE_PATH = 'storeConfig/schedule';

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
  return Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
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
