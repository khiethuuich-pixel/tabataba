import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Clock, EyeOff } from 'lucide-react';
import { CatalogStep } from './components/CatalogStep';
import { ChatLauncher } from './components/ChatLauncher';
import { ChatStep } from './components/ChatStep';
import { ClosedStoreScreen } from './components/ClosedStoreScreen';
import { CustomerInfoStep } from './components/CustomerInfoStep';
import { OrderGuideModal } from './components/OrderGuideModal';
import { OrderTrackingStep } from './components/OrderTrackingStep';
import { PaymentStep } from './components/PaymentStep';
import { RulesStep } from './components/RulesStep';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import {
  claimAdminAccount,
  deleteBrandViaApi,
  fetchAdminStatus,
  fetchBrandLibraryViaApi,
  fetchStoreState,
  isAdminUnauthorizedError,
  loginAdminWithPassword,
  logoutAdminSession,
  publishActiveCatalogViaApi,
  saveBrandViaApi,
  saveRuleDeckViaApi,
  saveScheduleViaApi,
  saveShopSettingsViaApi,
  type AdminAuthMode,
  type BrandLibraryStorageMode,
} from './api/adminApi';
import {
  AI_CHI_YU_YUAN_NIE_CATALOG,
  BUILT_IN_BRAND_LIBRARY,
  BURI_LOGO_IMAGE,
  BURI_RULE_DECK,
  DEFAULT_SHOP_SETTINGS,
  LEGACY_RETIRED_GAS_URLS,
  LEGACY_RETIRED_SHEET_IDS,
  STOREFRONT_BRAND_PAGES,
} from './data/catalog';
import {
  deleteChatMessageFirestore,
  publishActiveCatalogFirestore,
  saveStoreScheduleToFirestore,
  sendChatMessageFirestore,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeActiveCatalog,
  subscribeAuth,
  subscribeChatMessages,
  subscribeStoreSchedule,
  verifyAdminUser,
} from './firebase';
import type {
  BrandAvailabilityConfig,
  ChatMessage,
  ChatReplyTarget,
  CustomerInfo,
  OrderStep,
  ProductItem,
  RulePage,
  SavedBrandCatalog,
  ShopSettings,
  StoreSchedule,
  SubmittedOrder,
} from './types/order';
import {
  CHAT_SENDER_ID_MAX_LEN,
  countUnreadChatMessages,
  createChatId,
  isValidChatId,
  normalizeChatName,
} from './utils/chatLogic';
import {
  buildStorefrontBrandPages,
  calculateCartSummary,
  canNavigateToRulePage,
  canUnlockAgreement,
  collectAllStorefrontProducts,
  createOrderCode,
  DEFAULT_STORE_SCHEDULE,
  evaluateBrandAvailability,
  evaluateStoreSchedule,
  filterVisibleStorefrontBrandPages,
  formatCloseTimeVi,
  formatCountdownVi,
  getAllRulePartIds,
  hasActiveBrandTimers,
  isRulePageFullyRead,
  mergeBrandLibrary,
  mergeRemoteStoreSchedule,
  mergeRemoteStoreSettings,
  normalizeBrandControls,
  parseCartKey,
  resolveEffectiveSheetTab,
  resolveStepAccess,
  resolveVisibleBatchLabel,
  slugifyBrandId,
  validateCustomerInfo,
} from './utils/orderLogic';

const STORAGE_KEY = 'buri_tabadi_storefront_v10';
const CHAT_PROFILE_STORAGE_KEY = 'buri_tabadi_chat_profile_v1';
const CHAT_LAST_SEEN_STORAGE_KEY = 'buri_tabadi_chat_last_seen_v1';

function readInitialChatProfile(): { senderId: string; senderName: string } {
  const freshId = () => createChatId('usr').slice(0, CHAT_SENDER_ID_MAX_LEN);
  if (typeof window === 'undefined') {
    return { senderId: freshId(), senderName: '' };
  }
  try {
    const raw = window.localStorage.getItem(CHAT_PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { senderId?: unknown; senderName?: unknown };
      const senderId = isValidChatId(parsed.senderId, CHAT_SENDER_ID_MAX_LEN)
        ? parsed.senderId
        : freshId();
      const senderName =
        typeof parsed.senderName === 'string' ? normalizeChatName(parsed.senderName) : '';
      return { senderId, senderName };
    }
  } catch {
    // Ignore storage read error
  }
  const created = { senderId: freshId(), senderName: '' };
  try {
    window.localStorage.setItem(CHAT_PROFILE_STORAGE_KEY, JSON.stringify(created));
  } catch {
    // Ignore storage write error
  }
  return created;
}

function readInitialChatLastSeenMs(): number {
  if (typeof window === 'undefined') return Date.now();
  try {
    const raw = window.localStorage.getItem(CHAT_LAST_SEEN_STORAGE_KEY);
    if (raw !== null) {
      const val = Number(raw);
      if (Number.isFinite(val) && val > 0) return val;
    }
  } catch {
    // Ignore storage error
  }
  const now = Date.now();
  try {
    window.localStorage.setItem(CHAT_LAST_SEEN_STORAGE_KEY, String(now));
  } catch {
    // Ignore storage error
  }
  return now;
}

interface PersistedState {
  settings: ShopSettings;
  storeSchedule: StoreSchedule;
  products: ProductItem[];
  ruleDeck: RulePage[];
  customer: CustomerInfo;
  cart: Record<string, number>;
  readRuleIndices: number[];
  orderHistory: SubmittedOrder[];
}

function readInitialState(): PersistedState {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const fallback: PersistedState = {
    settings: { ...DEFAULT_SHOP_SETTINGS },
    storeSchedule: {
      ...DEFAULT_STORE_SCHEDULE,
      batchLabel: DEFAULT_SHOP_SETTINGS.batchLabel,
    },
    products: AI_CHI_YU_YUAN_NIE_CATALOG,
    ruleDeck: BURI_RULE_DECK,
    customer: autostart
      ? { name: 'Minh Anh', contact: '0912345678', note: '' }
      : { name: '', contact: '', note: '' },
    cart: {},
    readRuleIndices: autostart ? [0, 1, 2] : [],
    orderHistory: [],
  };

  if (typeof window === 'undefined' || autostart) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const savedGasUrl = parsed.settings?.gasUrl?.trim() || '';
    const savedSheetId = parsed.settings?.sheetId?.trim() || '';
    const normalizedBrandControls = normalizeBrandControls(
      parsed.settings?.brandControls,
      DEFAULT_SHOP_SETTINGS.brandControls
    );
    const mergedSettings: ShopSettings = {
      ...DEFAULT_SHOP_SETTINGS,
      ...(parsed.settings || {}),
      sheetId:
        savedSheetId && !LEGACY_RETIRED_SHEET_IDS.has(savedSheetId)
          ? savedSheetId
          : DEFAULT_SHOP_SETTINGS.sheetId,
      sheetTab: resolveEffectiveSheetTab(
        parsed.settings?.sheetTab || DEFAULT_SHOP_SETTINGS.sheetTab,
        STOREFRONT_BRAND_PAGES,
        normalizedBrandControls
      ),
      gasUrl:
        savedGasUrl && !LEGACY_RETIRED_GAS_URLS.has(savedGasUrl)
          ? savedGasUrl
          : DEFAULT_SHOP_SETTINGS.gasUrl,
      brandControls: normalizedBrandControls,
    };
    const rawSched = parsed.storeSchedule;
    const validMode =
      rawSched &&
      (rawSched.mode === 'always_open' ||
        rawSched.mode === 'timed' ||
        rawSched.mode === 'manual_closed');
    const restoredSchedule: StoreSchedule = validMode
      ? {
          ...DEFAULT_STORE_SCHEDULE,
          ...rawSched,
          closeAtMs:
            Number.isFinite(Number(rawSched.closeAtMs)) && Number(rawSched.closeAtMs) > 0
              ? Math.round(Number(rawSched.closeAtMs))
              : 0,
          batchLabel: rawSched.batchLabel || mergedSettings.batchLabel,
        }
      : {
          ...DEFAULT_STORE_SCHEDULE,
          batchLabel: mergedSettings.batchLabel,
        };
    return {
      settings: mergedSettings,
      storeSchedule: restoredSchedule,
      products:
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : AI_CHI_YU_YUAN_NIE_CATALOG,
      ruleDeck: BURI_RULE_DECK,
      customer: { name: '', contact: '', note: '' },
      cart: parsed.cart && typeof parsed.cart === 'object' ? parsed.cart : {},
      readRuleIndices: [],
      orderHistory: Array.isArray(parsed.orderHistory) ? parsed.orderHistory : [],
    };
  } catch {
    return fallback;
  }
}

export default function App() {
  const initial = useMemo(() => readInitialState(), []);
  const isAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [step, setStep] = useState<OrderStep>(isAutostart ? 3 : 1);
  const [settings, setSettings] = useState<ShopSettings>(initial.settings);
  const [products, setProducts] = useState<ProductItem[]>(initial.products);
  const [ruleDeck, setRuleDeck] = useState<RulePage[]>(initial.ruleDeck);
  const [customer, setCustomer] = useState<CustomerInfo>(initial.customer);
  const [cart, setCart] = useState<Record<string, number>>(initial.cart);
  const [ruleIndex, setRuleIndex] = useState<number>(0);
  const [readRuleIndices, setReadRuleIndices] = useState<number[]>(initial.readRuleIndices);
  const [readPartIds, setReadPartIds] = useState<string[]>(() =>
    isAutostart ? getAllRulePartIds(initial.ruleDeck) : []
  );
  const [orderCode, setOrderCode] = useState<string>(() =>
    createOrderCode(
      new Date(),
      undefined,
      initial.orderHistory.map((o) => o.orderCode)
    )
  );
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedOrder | null>(null);
  const [orderHistory, setOrderHistory] = useState<SubmittedOrder[]>(initial.orderHistory);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [orderGuideOpen, setOrderGuideOpen] = useState(false);
  const [hasSeenOrderGuide, setHasSeenOrderGuide] = useState(isAutostart);
  const [toast, setToast] = useState<string | null>(null);

  // Community real-time Chat state (Firebase Firestore /chatMessages)
  const initialChatProfile = useMemo(() => readInitialChatProfile(), []);
  const [chatSenderId] = useState<string>(initialChatProfile.senderId);
  const [chatSenderName, setChatSenderName] = useState<string>(initialChatProfile.senderName);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(true);
  const [chatSyncError, setChatSyncError] = useState<string | null>(null);
  const [chatPermissionDenied, setChatPermissionDenied] = useState(false);
  const [chatLastSeenMs, setChatLastSeenMs] = useState<number>(() => readInitialChatLastSeenMs());

  const chatUnreadCount = useMemo(
    () =>
      step === 6 || chatDrawerOpen
        ? 0
        : countUnreadChatMessages(chatMessages, chatLastSeenMs, chatSenderId),
    [step, chatDrawerOpen, chatMessages, chatLastSeenMs, chatSenderId]
  );

  // Admin Auth (Server ID+Password Bearer session in memory ONLY + optional Google Auth)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [adminAuthMode, setAdminAuthMode] = useState<AdminAuthMode>('loading');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isGoogleAdmin, setIsGoogleAdmin] = useState(false);

  const isAdmin = Boolean(adminToken && adminUsername) || isGoogleAdmin;
  const adminDisplayLabel = adminUsername ? `ID: ${adminUsername}` : authUser?.email || '';

  const [storeSchedule, setStoreSchedule] = useState<StoreSchedule>(initial.storeSchedule);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [savingBrandControls, setSavingBrandControls] = useState(false);
  const [adminPreviewBypass, setAdminPreviewBypass] = useState(false);

  // Saved Brand Library (strictly stored in hutiuxaobo@gmail.com Google Drive, never on web)
  const [remoteBrandLibrary, setRemoteBrandLibrary] = useState<SavedBrandCatalog[]>([]);
  const [activeBrandId, setActiveBrandId] = useState<string>('brand_an_khoai_mon');
  const [selectedBrandPageId, setSelectedBrandPageId] = useState<string>(
    STOREFRONT_BRAND_PAGES[0]?.brandId || 'brand_0707toyclub'
  );
  const [savingLibrary, setSavingLibrary] = useState(false);
  const [brandLibrarySync, setBrandLibrarySync] = useState<{
    storageMode: BrandLibraryStorageMode;
    folderName: string;
    folderUrl: string;
    cloudMessage: string;
    loading: boolean;
  }>({
    storageMode: 'idle',
    folderName: 'Buri Tabadi - Thu Vien Hang',
    folderUrl: '',
    cloudMessage: '',
    loading: false,
  });

  const brandLibrary = useMemo(
    () => mergeBrandLibrary(BUILT_IN_BRAND_LIBRARY, remoteBrandLibrary),
    [remoteBrandLibrary]
  );

  const effectiveBrandControls = useMemo(
    () => normalizeBrandControls(settings.brandControls, DEFAULT_SHOP_SETTINGS.brandControls),
    [settings.brandControls]
  );

  const allManagedBrandPages = useMemo(
    () =>
      buildStorefrontBrandPages(
        STOREFRONT_BRAND_PAGES,
        activeBrandId,
        products,
        settings.batchLabel,
        settings.sheetTab
      ),
    [activeBrandId, products, settings.batchLabel, settings.sheetTab]
  );

  const visibleBrandPages = useMemo(
    () => filterVisibleStorefrontBrandPages(allManagedBrandPages, effectiveBrandControls),
    [allManagedBrandPages, effectiveBrandControls]
  );

  const visibleBatchLabel = useMemo(
    () => resolveVisibleBatchLabel(settings.batchLabel, allManagedBrandPages, effectiveBrandControls),
    [settings.batchLabel, allManagedBrandPages, effectiveBrandControls]
  );

  const effectiveSheetTab = useMemo(
    () => resolveEffectiveSheetTab(settings.sheetTab, allManagedBrandPages, effectiveBrandControls),
    [settings.sheetTab, allManagedBrandPages, effectiveBrandControls]
  );

  const effectiveSettings = useMemo(
    () =>
      settings.sheetTab === effectiveSheetTab
        ? settings
        : { ...settings, sheetTab: effectiveSheetTab },
    [settings, effectiveSheetTab]
  );

  const allStoreProducts = useMemo(
    () => collectAllStorefrontProducts(allManagedBrandPages),
    [allManagedBrandPages]
  );

  useEffect(() => {
    if (visibleBrandPages.length === 0) return;
    if (!visibleBrandPages.some((bp) => bp.brandId === selectedBrandPageId)) {
      setSelectedBrandPageId(visibleBrandPages[0].brandId);
    }
  }, [visibleBrandPages, selectedBrandPageId]);

  const scheduleStatus = useMemo(
    () => evaluateStoreSchedule(storeSchedule, nowMs),
    [storeSchedule, nowMs]
  );

  // Allow ?autostart=1 to keep open for automated verification, otherwise strictly enforce schedule
  const effectiveStoreClosed = !isAutostart && !scheduleStatus.isOpen && !(isAdmin && adminPreviewBypass);

  const adminTokenRef = useRef<string | null>(adminToken);
  adminTokenRef.current = adminToken;

  const handleAdminSessionExpired = useCallback(() => {
    setAdminToken(null);
    setAdminUsername(null);
    setAdminPreviewBypass(false);
    setToast('Phiên đăng nhập Admin vừa hết hạn. Bạn đăng nhập lại 1 lần nha.');
  }, []);

  // Sync & auto-restore persistent Admin session from server HttpOnly cookie on mount and modal open
  useEffect(() => {
    let active = true;
    const tokenAtCheck = adminTokenRef.current;
    void fetchAdminStatus(tokenAtCheck).then((status) => {
      if (!active) return;
      setAdminAuthMode(status ? status.mode : 'claimed');
      setAuthReady(true);
      if (status?.authenticated && status.username) {
        if (!adminTokenRef.current && status.token) {
          setAdminToken(status.token);
          setAdminUsername(status.username);
        }
        return;
      }
      if (
        tokenAtCheck &&
        tokenAtCheck === adminTokenRef.current &&
        status &&
        !status.authenticated
      ) {
        setAdminToken(null);
        setAdminUsername(null);
        setAdminPreviewBypass(false);
        setToast('Phiên đăng nhập Admin vừa hết hạn (máy chủ vừa cập nhật). Bạn đăng nhập lại 1 lần nha.');
      }
    });
    return () => {
      active = false;
    };
  }, [settingsOpen]);

  // Poll public server store state (schedule + active catalog) for live multi-device sync
  useEffect(() => {
    let active = true;
    const syncServerStoreState = () => {
      void fetchStoreState().then((state) => {
        if (!active || !state) return;
        if (state.shopSettings) {
          setSettings((prev) => {
            const next = mergeRemoteStoreSettings(
              prev,
              state.shopSettings,
              DEFAULT_SHOP_SETTINGS.brandControls
            );
            return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
          });
        }
        if (state.ruleDeck && state.ruleDeck.length > 0) {
          setRuleDeck((prev) =>
            JSON.stringify(prev) === JSON.stringify(state.ruleDeck) ? prev : state.ruleDeck!
          );
        }
        if (state.schedule) {
          setStoreSchedule((prev) => {
            const merged = mergeRemoteStoreSchedule(prev, state.schedule);
            if (merged.batchLabel && merged !== prev) {
              setSettings((sPrev) =>
                sPrev.batchLabel === merged.batchLabel
                  ? sPrev
                  : { ...sPrev, batchLabel: merged.batchLabel }
              );
            }
            return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
          });
        }
        if (state.activeCatalog && state.activeCatalog.products.length > 0) {
          setActiveBrandId((prev) =>
            prev === state.activeCatalog!.brandId ? prev : state.activeCatalog!.brandId
          );
          setProducts((prev) =>
            JSON.stringify(prev) === JSON.stringify(state.activeCatalog!.products)
              ? prev
              : state.activeCatalog!.products
          );
          setSettings((prev) => {
            const nextBatch = state.activeCatalog!.brandName;
            const prevControls = normalizeBrandControls(
              prev.brandControls,
              DEFAULT_SHOP_SETTINGS.brandControls
            );
            const nextTab = resolveEffectiveSheetTab(
              state.activeCatalog!.sheetTab || state.activeCatalog!.brandName,
              STOREFRONT_BRAND_PAGES,
              prevControls
            );
            if (prev.batchLabel === nextBatch && prev.sheetTab === nextTab) return prev;
            return {
              ...prev,
              batchLabel: nextBatch,
              sheetTab: nextTab,
            };
          });
        }
      });
    };

    syncServerStoreState();
    const intervalId = window.setInterval(syncServerStoreState, 15000);
    window.addEventListener('focus', syncServerStoreState);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncServerStoreState);
    };
  }, []);

  // Optional secondary Google Admin auth listener
  useEffect(() => {
    const unsubAuth = subscribeAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setIsGoogleAdmin(false);
        return;
      }
      void verifyAdminUser(user)
        .then((ok) => setIsGoogleAdmin(ok))
        .catch(() => setIsGoogleAdmin(false));
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    const unsubSchedule = subscribeStoreSchedule((remoteSchedule) => {
      if (!remoteSchedule) return;
      setStoreSchedule((prev) =>
        (remoteSchedule.updatedAtMs || 0) >= (prev.updatedAtMs || 0) ? remoteSchedule : prev
      );
      if (remoteSchedule.batchLabel) {
        setSettings((prev) =>
          prev.batchLabel === remoteSchedule.batchLabel
            ? prev
            : { ...prev, batchLabel: remoteSchedule.batchLabel }
        );
      }
    });
    return unsubSchedule;
  }, []);

  useEffect(() => {
    const unsubActiveCatalog = subscribeActiveCatalog((activeBrand) => {
      if (!activeBrand || activeBrand.products.length === 0) return;
      setActiveBrandId(activeBrand.brandId);
      setProducts(activeBrand.products);
      setSettings((prev) => {
        const prevControls = normalizeBrandControls(
          prev.brandControls,
          DEFAULT_SHOP_SETTINGS.brandControls
        );
        return {
          ...prev,
          batchLabel: activeBrand.brandName,
          sheetTab: resolveEffectiveSheetTab(
            activeBrand.sheetTab || activeBrand.brandName,
            STOREFRONT_BRAND_PAGES,
            prevControls
          ),
        };
      });
    });
    return unsubActiveCatalog;
  }, []);

  useEffect(() => {
    const unsubChat = subscribeChatMessages(
      (items) => {
        setChatMessages(items);
        setChatLoading(false);
        setChatSyncError(null);
        setChatPermissionDenied(false);
      },
      ({ error, isPermissionDenied }) => {
        setChatLoading(false);
        setChatPermissionDenied(isPermissionDenied);
        setChatSyncError(
          isPermissionDenied
            ? 'Phòng chat chưa được cấp quyền trên Firebase Console.'
            : error.message || 'Không thể đồng bộ phòng chat lúc này.'
        );
      }
    );
    return unsubChat;
  }, []);

  useEffect(() => {
    if (step !== 6 && !chatDrawerOpen) return;
    const latestMs =
      chatMessages.length > 0
        ? Math.max(Date.now(), chatMessages[chatMessages.length - 1].createdAtMs)
        : Date.now();
    setChatLastSeenMs((prev) => (latestMs > prev ? latestMs : prev));
    try {
      window.localStorage.setItem(CHAT_LAST_SEEN_STORAGE_KEY, String(latestMs));
    } catch {
      // Ignore storage write error
    }
  }, [step, chatDrawerOpen, chatMessages]);

  const handleChangeChatName = useCallback(
    (name: string) => {
      const normalized = normalizeChatName(name);
      setChatSenderName(normalized);
      try {
        window.localStorage.setItem(
          CHAT_PROFILE_STORAGE_KEY,
          JSON.stringify({ senderId: chatSenderId, senderName: normalized })
        );
      } catch {
        // Ignore storage write error
      }
    },
    [chatSenderId]
  );

  const handleSendChatMessage = useCallback(
    async (params: { senderName: string; text: string; replyTo: ChatReplyTarget | null }) => {
      await sendChatMessageFirestore({
        senderId: chatSenderId,
        senderName: params.senderName,
        text: params.text,
        isGoogleAdmin,
        replyTo: params.replyTo,
      });
    },
    [chatSenderId, isGoogleAdmin]
  );

  const handleDeleteChatMessage = useCallback(async (messageId: string) => {
    await deleteChatMessageFirestore(messageId);
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      setRemoteBrandLibrary([]);
      setAdminPreviewBypass(false);
      setBrandLibrarySync({
        storageMode: 'idle',
        folderName: 'Buri Tabadi - Thu Vien Hang',
        folderUrl: '',
        cloudMessage: '',
        loading: false,
      });
      return;
    }

    if (!adminToken) {
      return;
    }

    let cancelled = false;
    setBrandLibrarySync((prev) => ({ ...prev, loading: true }));
    void fetchBrandLibraryViaApi(adminToken, settings.gasUrl)
      .then((res) => {
        if (cancelled) return;
        setRemoteBrandLibrary(res.brands);
        setBrandLibrarySync({
          storageMode: res.storageMode,
          folderName: res.folderName,
          folderUrl: res.folderUrl,
          cloudMessage: res.cloudMessage,
          loading: false,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        if (isAdminUnauthorizedError(err)) {
          setAdminToken(null);
          setAdminUsername(null);
          setAdminPreviewBypass(false);
          setToast('Phiên đăng nhập Admin vừa hết hạn (máy chủ vừa cập nhật). Bạn đăng nhập lại 1 lần nha.');
          return;
        }
        setBrandLibrarySync((prev) => ({
          ...prev,
          storageMode: 'drive_error',
          cloudMessage:
            err instanceof Error
              ? err.message
              : 'Không thể đọc Thư viện hãng từ Google Drive của hutiuxaobo@gmail.com.',
          loading: false,
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, adminToken, settings.gasUrl]);

  const anyBrandTimerActive = useMemo(
    () => hasActiveBrandTimers(effectiveBrandControls),
    [effectiveBrandControls]
  );

  useEffect(() => {
    const needGlobalClock = storeSchedule.mode === 'timed' && storeSchedule.closeAtMs > 0;
    if (!needGlobalClock && !anyBrandTimerActive) {
      return;
    }
    setNowMs(Date.now());
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [storeSchedule.mode, storeSchedule.closeAtMs, anyBrandTimerActive]);

  const cartSummary = useMemo(
    () => calculateCartSummary(allStoreProducts, cart, settings.weightFeePerKg),
    [allStoreProducts, cart, settings.weightFeePerKg]
  );

  const customerValid = Object.keys(validateCustomerInfo(customer)).length === 0;
  const { canAccessStep2, canAccessStep3, canAccessStep4 } = resolveStepAccess({
    isAdmin,
    readRuleIndices,
    customerValid,
    cartQty: cartSummary.totalQty,
  });

  const prevIsAdminRef = useRef<boolean>(false);
  useEffect(() => {
    if (isAdmin && !prevIsAdminRef.current) {
      setHasSeenOrderGuide(true);
      setOrderGuideOpen(false);
      setStep((prev) => (prev === 1 ? 3 : prev));
    }
    prevIsAdminRef.current = isAdmin;
  }, [isAdmin]);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        settings,
        storeSchedule,
        products,
        ruleDeck,
        customer: { name: '', contact: '', note: '' },
        cart,
        readRuleIndices: [],
        orderHistory,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, storeSchedule, products, ruleDeck, cart, orderHistory]);

  useEffect(() => {
    document.body.dataset.step = String(step);
  }, [step]);

  const showToast = (message: string) => {
    setToast(message);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const forceJumpToPageTop = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const html = document.documentElement;
    const prevScrollBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    html.scrollTop = 0;
    document.body.scrollTop = 0;
    html.scrollLeft = 0;
    document.body.scrollLeft = 0;
    if (document.scrollingElement) {
      document.scrollingElement.scrollTop = 0;
      document.scrollingElement.scrollLeft = 0;
    }
    html.style.scrollBehavior = prevScrollBehavior;
  };

  const scrollToPageTop = () => {
    forceJumpToPageTop();
    window.requestAnimationFrame(() => {
      forceJumpToPageTop();
    });
  };

  useLayoutEffect(() => {
    forceJumpToPageTop();
    const rafId = window.requestAnimationFrame(() => {
      forceJumpToPageTop();
    });
    const timerId = window.setTimeout(() => {
      forceJumpToPageTop();
    }, 60);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [step, ruleIndex]);

  const handleSelectRulePage = (idx: number) => {
    if (!isAdmin && idx > ruleIndex && !canNavigateToRulePage(idx, readRuleIndices)) {
      showToast('Bạn nhớ tích "Đã đọc" đủ từng phần ở trang hiện tại rồi mới qua trang tiếp được nhen!');
      return;
    }
    setRuleIndex(idx);
    scrollToPageTop();
  };

  const handleToggleRulePart = (_pageIdx: number, partId: string, checked: boolean) => {
    const nextPartIds = checked
      ? readPartIds.includes(partId)
        ? readPartIds
        : [...readPartIds, partId]
      : readPartIds.filter((id) => id !== partId);

    setReadPartIds(nextPartIds);

    const nextReadIndices = ruleDeck
      .filter((page) => isRulePageFullyRead(page, nextPartIds))
      .map((page) => page.index);
    setReadRuleIndices(nextReadIndices);
  };

  const handleAdvanceFromRulePage = () => {
    if (!isAdmin && !readRuleIndices.includes(ruleIndex)) {
      showToast('Bạn nhớ tích "Đã đọc" đủ từng phần ở trang hiện tại nha!');
      return;
    }
    if (ruleIndex < ruleDeck.length - 1) {
      setRuleIndex(ruleIndex + 1);
      scrollToPageTop();
    } else if (isAdmin || canUnlockAgreement(readRuleIndices)) {
      setStep(isAdmin ? 3 : 2);
      scrollToPageTop();
    }
  };

  const handleSelectStep = (target: OrderStep) => {
    if (target === 6) {
      setChatDrawerOpen(false);
      setStep(6);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === 5) {
      setStep(5);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === 1) {
      setStep(1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === 2) {
      if (!canAccessStep2) {
        showToast('Bạn nhớ đọc và tích "Đã đọc" đủ từng phần ở cả 3 trang lưu ý trước nha.');
        return;
      }
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === 3) {
      if (!canAccessStep2) {
        showToast('Bạn nhớ đọc và tích "Đã đọc" đủ từng phần ở cả 3 trang lưu ý trước nha.');
        return;
      }
      if (!isAdmin && !customerValid) {
        showToast('Bạn điền tên và thông tin liên hệ trước khi chọn sản phẩm nha.');
        return;
      }
      if (submittedOrder) {
        setSubmittedOrder(null);
        setOrderCode(mintFreshOrderCode(submittedOrder.orderCode));
      }
      setStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (!isAdmin && !hasSeenOrderGuide) {
        setOrderGuideOpen(true);
      }
      return;
    }
    if (target === 4) {
      if (!canAccessStep3) {
        showToast('Vui lòng hoàn thành các bước Lưu ý và Thông tin khách trước.');
        return;
      }
      if (cartSummary.totalQty === 0 && !submittedOrder) {
        showToast('Hãy chọn ít nhất 1 mẫu sản phẩm trước khi sang thanh toán QR.');
        return;
      }
      setStep(4);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const mintFreshOrderCode = (extraExcluded?: string) => {
    const used = orderHistory.map((o) => o.orderCode);
    if (orderCode) used.push(orderCode);
    if (extraExcluded) used.push(extraExcluded);
    return createOrderCode(new Date(), undefined, used);
  };

  const handleUpdateQty = (cartKey: string, nextQty: number) => {
    const currentQty = cart[cartKey] || 0;
    const { productId } = parseCartKey(cartKey);
    if (nextQty > currentQty) {
      const ownerBrand = allManagedBrandPages.find((bp) =>
        bp.products.some((p) => p.id === productId)
      );
      if (ownerBrand) {
        const status = evaluateBrandAvailability(effectiveBrandControls[ownerBrand.brandId], nowMs);
        if (!status.isOpen) {
          showToast(
            status.reason === 'scheduled_upcoming'
              ? `Hãng ${ownerBrand.brandName} chưa đến giờ mở nhận order.`
              : `Hãng ${ownerBrand.brandName} hiện đã đóng nhận order.`
          );
          return;
        }
      }
    }
    if (submittedOrder) {
      setSubmittedOrder(null);
      setOrderCode(mintFreshOrderCode(submittedOrder.orderCode));
    }
    setCart((prev) => {
      const copy = { ...prev };
      if (nextQty <= 0) {
        delete copy[cartKey];
      } else {
        copy[cartKey] = nextQty;
      }
      return copy;
    });
  };

  const handleSaveBrandControls = async (
    nextControls: Record<string, BrandAvailabilityConfig>
  ): Promise<boolean> => {
    if (!isAdmin) {
      showToast('Chỉ Admin sau khi đăng nhập mới có thể lưu cài đặt đóng/mở hãng.');
      return false;
    }
    const updatedAtMs = Date.now();
    const normalizedControls = normalizeBrandControls(
      nextControls,
      DEFAULT_SHOP_SETTINGS.brandControls
    );
    const nextSettings: ShopSettings = {
      ...settings,
      brandControls: normalizedControls,
      brandControlsUpdatedAtMs: updatedAtMs,
    };
    setSettings(nextSettings);
    setNowMs(updatedAtMs);

    if (!adminToken) {
      showToast('Đã lưu cài đặt đóng/mở từng hãng!');
      return true;
    }

    setSavingBrandControls(true);
    try {
      const saved = await saveShopSettingsViaApi(adminToken, nextSettings);
      const savedTs = Math.max(updatedAtMs, Number(saved.brandControlsUpdatedAtMs) || 0);
      setSettings((prev) => ({
        ...prev,
        ...saved,
        brandControls: normalizeBrandControls(
          saved.brandControls ?? normalizedControls,
          DEFAULT_SHOP_SETTINGS.brandControls
        ),
        brandControlsUpdatedAtMs: savedTs,
      }));
      showToast('Đã lưu cài đặt đóng/mở từng hãng & đồng bộ!');
      return true;
    } catch (err) {
      if (isAdminUnauthorizedError(err)) {
        handleAdminSessionExpired();
        return false;
      }
      showToast(
        err instanceof Error
          ? `${err.message} (đã giữ cài đặt trên máy này)`
          : 'Đã lưu cài đặt trên máy này (chưa đồng bộ được máy chủ lúc này).'
      );
      return true;
    } finally {
      setSavingBrandControls(false);
    }
  };

  const handleClearCart = () => {
    setCart({});
    showToast('Đã xóa toàn bộ mẫu trong giỏ.');
  };

  const handleOrderConfirmed = (order: SubmittedOrder) => {
    setSubmittedOrder(order);
    setOrderHistory((prev) => [order, ...prev].slice(0, 30));
    setCart({});
    showToast(`Đã xác nhận đơn ${order.orderCode}!`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewOrder = () => {
    const prevCode = submittedOrder?.orderCode;
    setSubmittedOrder(null);
    setCart({});
    setOrderCode(mintFreshOrderCode(prevCode));
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReplaceCatalog = (items: ProductItem[], newBatchLabel?: string) => {
    const prevCode = submittedOrder?.orderCode;
    setProducts(items);
    setCart({});
    setSubmittedOrder(null);
    setOrderCode(mintFreshOrderCode(prevCode));
    const label = newBatchLabel?.trim() || settings.batchLabel;
    const nextBrandId = slugifyBrandId(label);
    setActiveBrandId(nextBrandId);
    setSelectedBrandPageId(nextBrandId);
    if (newBatchLabel) {
      setSettings((prev) => ({ ...prev, batchLabel: label, sheetTab: label }));
    }
    const brandPayload: SavedBrandCatalog = {
      brandId: nextBrandId,
      brandName: label,
      sheetTab: label,
      itemCount: items.length,
      products: items,
    };
    if (adminToken && items.length > 0) {
      void publishActiveCatalogViaApi(adminToken, brandPayload, settings.gasUrl).catch(() => {
        // Active catalog update failed transiently
      });
      void saveBrandViaApi(adminToken, brandPayload, settings.gasUrl)
        .then((res) => {
          setRemoteBrandLibrary(res.brands);
          setBrandLibrarySync({
            storageMode: res.storageMode,
            folderName: res.folderName,
            folderUrl: res.folderUrl,
            cloudMessage: res.cloudMessage,
            loading: false,
          });
        })
        .catch(() => {
          // If GAS Drive script isn't updated yet, Drive warning banner will guide Admin
        });
    }
    if (isGoogleAdmin && items.length > 0) {
      void publishActiveCatalogFirestore(brandPayload).catch(() => {
        // Local catalog still updated
      });
    }
  };

  const handleRefreshBrandLibrary = async (): Promise<void> => {
    if (!adminToken) {
      showToast('Hãy đăng nhập Admin (ID & Mật khẩu) để đồng bộ Thư viện hãng từ Google Drive.');
      return;
    }
    setBrandLibrarySync((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetchBrandLibraryViaApi(adminToken, settings.gasUrl);
      setRemoteBrandLibrary(res.brands);
      setBrandLibrarySync({
        storageMode: res.storageMode,
        folderName: res.folderName,
        folderUrl: res.folderUrl,
        cloudMessage: res.cloudMessage,
        loading: false,
      });
      if (res.storageMode === 'google_drive') {
        showToast(`Đã tải ${res.brands.length} hãng từ Google Drive (hutiuxaobo@gmail.com).`);
      } else if (res.cloudMessage) {
        showToast(res.cloudMessage);
      }
    } catch (err) {
      if (isAdminUnauthorizedError(err)) {
        setAdminToken(null);
        setAdminUsername(null);
        setAdminPreviewBypass(false);
        showToast('Phiên đăng nhập Admin vừa hết hạn. Bạn đăng nhập lại 1 lần để tiếp tục nhé.');
        return;
      }
      const msg =
        err instanceof Error ? err.message : 'Không thể tải Thư viện hãng từ Google Drive lúc này.';
      setBrandLibrarySync((prev) => ({
        ...prev,
        storageMode: 'drive_error',
        cloudMessage: msg,
        loading: false,
      }));
      showToast(msg);
    }
  };

  const handleSaveCurrentBrandToLibrary = async (brandNameInput?: string, sheetTabInput?: string): Promise<boolean> => {
    if (!isAdmin || !adminToken) {
      showToast('Bạn cần đăng nhập Admin (ID & Mật khẩu) để lưu hãng vào Google Drive của hutiuxaobo@gmail.com.');
      return false;
    }
    const brandName = (brandNameInput || settings.batchLabel || 'Đợt mới').trim();
    const sheetTab = (sheetTabInput || settings.sheetTab || brandName).trim();
    const brandId = slugifyBrandId(brandName);
    const payload: SavedBrandCatalog = {
      brandId,
      brandName,
      sheetTab,
      itemCount: products.length,
      products,
    };
    setSavingLibrary(true);
    try {
      const res = await saveBrandViaApi(adminToken, payload, settings.gasUrl);
      setRemoteBrandLibrary(res.brands);
      setBrandLibrarySync({
        storageMode: res.storageMode,
        folderName: res.folderName,
        folderUrl: res.folderUrl,
        cloudMessage: res.cloudMessage,
        loading: false,
      });
      showToast(
        `Đã lưu hãng "${brandName}" (${products.length} mẫu) vào Google Drive của hutiuxaobo@gmail.com (${res.folderName})!`
      );
      return true;
    } catch (err) {
      if (isAdminUnauthorizedError(err)) {
        setAdminToken(null);
        setAdminUsername(null);
        setAdminPreviewBypass(false);
        showToast('Phiên đăng nhập Admin vừa hết hạn. Bạn đăng nhập lại 1 lần rồi bấm Lưu lại nhé.');
        return false;
      }
      const typedErr = err as Error & { storageMode?: BrandLibraryStorageMode };
      const msg =
        typedErr?.message ||
        'Không thể lưu hãng lên Google Drive của hutiuxaobo@gmail.com lúc này.';
      setBrandLibrarySync((prev) => ({
        ...prev,
        storageMode: typedErr?.storageMode || 'drive_error',
        cloudMessage: msg,
        loading: false,
      }));
      showToast(msg);
      return false;
    } finally {
      setSavingLibrary(false);
    }
  };

  const handleActivateBrandFromLibrary = async (brand: SavedBrandCatalog): Promise<boolean> => {
    setProducts(brand.products);
    setCart({});
    setSubmittedOrder(null);
    setActiveBrandId(brand.brandId);
    setSelectedBrandPageId(brand.brandId);
    setSettings((prev) => ({
      ...prev,
      batchLabel: brand.brandName,
      sheetTab: brand.sheetTab || brand.brandName,
    }));

    if (!isAdmin) {
      showToast(`Đã chuyển xem trước sang "${brand.brandName}" (${brand.products.length} mẫu). Đăng nhập Admin để đồng bộ cho toàn bộ khách.`);
      return true;
    }

    setSavingLibrary(true);
    try {
      if (adminToken) {
        const res = await publishActiveCatalogViaApi(adminToken, brand, settings.gasUrl);
        if (res.storageMode === 'google_drive') {
          setRemoteBrandLibrary(res.brands);
          setBrandLibrarySync({
            storageMode: res.storageMode,
            folderName: res.folderName,
            folderUrl: res.folderUrl,
            cloudMessage: res.cloudMessage,
            loading: false,
          });
        }
      }
      if (isGoogleAdmin) {
        await publishActiveCatalogFirestore(brand);
      }
      showToast(`Đã mở bán hãng "${brand.brandName}" (${brand.products.length} mẫu) cho toàn bộ khách!`);
      return true;
    } catch (err) {
      if (isAdminUnauthorizedError(err)) {
        setAdminToken(null);
        setAdminUsername(null);
        setAdminPreviewBypass(false);
        showToast('Phiên đăng nhập Admin vừa hết hạn. Bạn đăng nhập lại 1 lần rồi thử lại nhé.');
        return false;
      }
      showToast('Không thể đồng bộ hãng lúc này. Bạn thử lại nha.');
      return false;
    } finally {
      setSavingLibrary(false);
    }
  };

  const handleDeleteBrandFromLibrary = async (brand: SavedBrandCatalog): Promise<boolean> => {
    if (!isAdmin || !adminToken) {
      showToast('Bạn cần đăng nhập Admin (ID & Mật khẩu) để xóa hãng khỏi Google Drive.');
      return false;
    }
    setSavingLibrary(true);
    try {
      const res = await deleteBrandViaApi(adminToken, brand.brandId, settings.gasUrl);
      setRemoteBrandLibrary(res.brands);
      setBrandLibrarySync({
        storageMode: res.storageMode,
        folderName: res.folderName,
        folderUrl: res.folderUrl,
        cloudMessage: res.cloudMessage,
        loading: false,
      });
      showToast(`Đã xóa "${brand.brandName}" khỏi Google Drive của hutiuxaobo@gmail.com.`);
      return true;
    } catch (err) {
      if (isAdminUnauthorizedError(err)) {
        setAdminToken(null);
        setAdminUsername(null);
        setAdminPreviewBypass(false);
        showToast('Phiên đăng nhập Admin vừa hết hạn. Bạn đăng nhập lại 1 lần rồi thử lại nhé.');
        return false;
      }
      const typedErr = err as Error & { storageMode?: BrandLibraryStorageMode };
      const msg =
        typedErr?.message ||
        'Không thể xóa hãng khỏi Google Drive của hutiuxaobo@gmail.com lúc này.';
      setBrandLibrarySync((prev) => ({
        ...prev,
        storageMode: typedErr?.storageMode || 'drive_error',
        cloudMessage: msg,
        loading: false,
      }));
      showToast(msg);
      return false;
    } finally {
      setSavingLibrary(false);
    }
  };

  const handleClaimAdmin = async (username: string, password: string): Promise<void> => {
    const result = await claimAdminAccount(username, password);
    setAdminToken(result.token);
    setAdminUsername(result.username);
    setAdminAuthMode('claimed');
    showToast(`Đã thiết lập & đăng nhập Admin (${result.username}) thành công!`);
  };

  const handleLoginAdminWithPassword = async (username: string, password: string): Promise<void> => {
    const result = await loginAdminWithPassword(username, password);
    setAdminToken(result.token);
    setAdminUsername(result.username);
    showToast(`Đăng nhập Admin (${result.username}) thành công!`);
  };

  const handleSignInAdmin = async () => {
    try {
      const user = await signInAdminWithGoogle();
      const verified = await verifyAdminUser(user);
      setIsGoogleAdmin(verified);
      if (verified) {
        showToast('Đăng nhập Google Admin thành công!');
      } else {
        showToast(`Tài khoản ${user.email || ''} không có quyền Admin.`);
      }
    } catch {
      showToast('Trình duyệt đang chặn popup Google. Bạn đăng nhập bằng ID & mật khẩu ngay phía trên nha!');
    }
  };

  const handleSignOutAdmin = async () => {
    try {
      await logoutAdminSession(adminToken);
      if (authUser) {
        await signOutAdmin();
      }
      setAdminToken(null);
      setAdminUsername(null);
      setIsGoogleAdmin(false);
      setAdminPreviewBypass(false);
      showToast('Đã đăng xuất tài khoản Admin.');
    } catch {
      setAdminToken(null);
      setAdminUsername(null);
      setIsGoogleAdmin(false);
      setAdminPreviewBypass(false);
      showToast('Đã đăng xuất tài khoản Admin.');
    }
  };

  const handleSaveStoreSchedule = async (next: StoreSchedule): Promise<boolean> => {
    setSavingSchedule(true);
    const stampedAtMs = Date.now();
    const stampedNext: StoreSchedule = {
      ...next,
      updatedAtMs: stampedAtMs,
    };
    try {
      let savedSchedule: StoreSchedule = stampedNext;
      if (adminToken) {
        savedSchedule = await saveScheduleViaApi(adminToken, stampedNext);
      }
      if (isGoogleAdmin) {
        await saveStoreScheduleToFirestore(stampedNext);
      }
      if (!adminToken && !isGoogleAdmin) {
        throw new Error('Chưa đăng nhập Admin');
      }
      const finalizedSchedule: StoreSchedule = {
        ...savedSchedule,
        updatedAtMs: Math.max(stampedAtMs, Number(savedSchedule.updatedAtMs) || 0),
      };
      setStoreSchedule(finalizedSchedule);
      setNowMs(Date.now());
      if (finalizedSchedule.mode !== 'manual_closed') {
        setAdminPreviewBypass(false);
      }
      if (finalizedSchedule.batchLabel && finalizedSchedule.batchLabel !== settings.batchLabel) {
        setSettings((prev) => ({ ...prev, batchLabel: finalizedSchedule.batchLabel }));
      }
      if (finalizedSchedule.mode === 'timed') {
        showToast(`Đã mở web! Tự động đóng lúc ${formatCloseTimeVi(finalizedSchedule.closeAtMs)}.`);
      } else if (finalizedSchedule.mode === 'manual_closed') {
        showToast('Đã đóng web ngay lập tức cho tất cả khách hàng.');
      } else {
        showToast('Đã lưu cài đặt giờ mở web!');
      }
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('hết hạn')) {
        setAdminToken(null);
        setAdminUsername(null);
      }
      showToast(msg || 'Lưu thời gian mở web thất bại. Kiểm tra lại đăng nhập Admin nhé.');
      return false;
    } finally {
      setSavingSchedule(false);
    }
  };

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip flex flex-col bg-[#FFF8FA] text-[#3B2118]">
      <TopBar
        brandName={settings.brandName}
        currentStep={step}
        canAccessStep2={canAccessStep2}
        canAccessStep3={canAccessStep3}
        canAccessStep4={canAccessStep4 || Boolean(submittedOrder)}
        cartQty={cartSummary.totalQty}
        chatUnreadCount={chatUnreadCount}
        isStoreClosed={effectiveStoreClosed}
        onSelectStep={handleSelectStep}
      />

      {/* Admin Preview Strip (only visible to Admin while previewing a closed storefront) */}
      {isAdmin && !scheduleStatus.isOpen && adminPreviewBypass && (
        <div className="w-full bg-[#3B2118] text-white px-3 sm:px-6 py-2 text-xs font-semibold flex flex-wrap items-center justify-center gap-2.5">
          <span>Chế độ xem trước của Admin (Khách bên ngoài đang thấy màn hình đóng web)</span>
          <button
            type="button"
            onClick={() => setAdminPreviewBypass(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Thoát xem trước</span>
          </button>
        </div>
      )}

      {/* Live Auto-Close Countdown Strip (when storefront is open with an active timer) */}
      {!effectiveStoreClosed && scheduleStatus.reason === 'timed_open' && (
        <div
          data-testid="live-countdown-banner"
          className="w-full bg-[#FFEFF4] border-b border-[#F5CBD8] px-3 sm:px-6 py-1.5 text-center"
        >
          <p className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs sm:text-sm font-bold text-[#3B2118] tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[#D43F6B]">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span>Đang mở nhận order</span>
            </span>
            <span aria-hidden="true" className="text-[#E2B5C3]">·</span>
            <span>
              Tự đóng sau:{' '}
              <strong className="font-mono text-[#D43F6B]">
                {formatCountdownVi(scheduleStatus.remainingMs)}
              </strong>
            </span>
          </p>
        </div>
      )}

      <div className="flex-1 w-full min-w-0">
        {step === 6 ? (
          <ChatStep
            messages={chatMessages}
            loading={chatLoading}
            syncError={chatSyncError}
            isPermissionDenied={chatPermissionDenied}
            senderId={chatSenderId}
            senderName={chatSenderName}
            suggestedName={customer.name}
            isStoreClosed={effectiveStoreClosed}
            isAdmin={isAdmin}
            isGoogleAdmin={isGoogleAdmin}
            onChangeSenderName={handleChangeChatName}
            onSendMessage={handleSendChatMessage}
            onDeleteMessage={handleDeleteChatMessage}
            onBack={() => {
              setStep(effectiveStoreClosed ? 5 : canAccessStep3 ? 3 : 1);
              scrollToPageTop();
            }}
            onNotify={showToast}
          />
        ) : step === 5 ? (
          <OrderTrackingStep
            batchLabel={visibleBatchLabel}
            sheetTab={effectiveSheetTab}
            sheetId={settings.sheetId}
            gasUrl={settings.gasUrl}
            products={allStoreProducts}
            brandLibrary={brandLibrary}
            isStoreClosed={effectiveStoreClosed}
            isAdmin={isAdmin}
            localOrderHistory={orderHistory}
            onBackToOrder={() => {
              setStep(canAccessStep3 ? 3 : 1);
              scrollToPageTop();
            }}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : effectiveStoreClosed ? (
          <ClosedStoreScreen
            schedule={storeSchedule}
            status={scheduleStatus}
            isAdmin={isAdmin}
            chatUnreadCount={chatUnreadCount}
            onOpenOrderTracking={() => {
              setStep(5);
              scrollToPageTop();
            }}
            onOpenChat={() => {
              setChatDrawerOpen(false);
              setStep(6);
              scrollToPageTop();
            }}
            onOpenAdminSettings={() => setSettingsOpen(true)}
            onToggleAdminPreview={() => setAdminPreviewBypass(true)}
          />
        ) : (
          <>
            {step === 1 && (
              <RulesStep
                batchLabel={visibleBatchLabel}
                ruleDeck={ruleDeck}
                ruleIndex={ruleIndex}
                readRuleIndices={isAdmin ? ruleDeck.map((p) => p.index) : readRuleIndices}
                readPartIds={isAdmin ? getAllRulePartIds(ruleDeck) : readPartIds}
                onSelectRulePage={handleSelectRulePage}
                onToggleRulePart={handleToggleRulePart}
                onAdvanceFromRulePage={handleAdvanceFromRulePage}
                onProceedToInfo={() => {
                  setStep(isAdmin ? 3 : 2);
                  scrollToPageTop();
                }}
              />
            )}

            {step === 2 && (
              <CustomerInfoStep
                batchLabel={visibleBatchLabel}
                customer={customer}
                onChangeCustomer={setCustomer}
                onBackToRules={() => {
                  setStep(1);
                  scrollToPageTop();
                }}
                onProceedToCatalog={() => {
                  setStep(3);
                  scrollToPageTop();
                  if (!isAdmin && !hasSeenOrderGuide) {
                    setOrderGuideOpen(true);
                  }
                }}
              />
            )}

            {step === 3 && (
              <CatalogStep
                batchLabel={visibleBatchLabel}
                weightFeePerKg={settings.weightFeePerKg}
                pageSize={settings.pageSize}
                products={products}
                brandPages={visibleBrandPages}
                brandControls={effectiveBrandControls}
                nowMs={nowMs}
                activeBrandPageId={selectedBrandPageId}
                allProducts={allStoreProducts}
                onSelectBrandPage={setSelectedBrandPageId}
                cart={cart}
                cartSummary={cartSummary}
                onUpdateQty={handleUpdateQty}
                onClearCart={handleClearCart}
                onProceedToPayment={() => {
                  setStep(4);
                  scrollToPageTop();
                }}
                onBackToRules={() => {
                  setStep(1);
                  scrollToPageTop();
                }}
              />
            )}

            {step === 4 && (
              <PaymentStep
                orderCode={orderCode}
                customer={customer}
                cartSummary={cartSummary}
                settings={effectiveSettings}
                submittedOrder={submittedOrder}
                onBackToCatalog={() => {
                  setStep(3);
                  scrollToPageTop();
                }}
                onBackToInfo={() => {
                  setStep(2);
                  scrollToPageTop();
                }}
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenOrderTracking={() => {
                  setStep(5);
                  scrollToPageTop();
                }}
                onOrderConfirmed={handleOrderConfirmed}
                onStartNewOrder={handleStartNewOrder}
                onNotify={showToast}
              />
            )}
          </>
        )}
      </div>

      {/* Quiet Footer — Buri Tabadi logo quietly opens Admin Settings */}
      <footer
        className={`border-t border-dashed border-[#F5CBD8] py-6 px-4 sm:px-6 text-center flex items-center justify-center ${
          !effectiveStoreClosed && step === 3 ? 'pb-28 sm:pb-24' : ''
        }`}
      >
        <button
          type="button"
          data-testid="footer-admin-trigger"
          onClick={() => setSettingsOpen(true)}
          aria-label={settings.brandName}
          className="inline-flex items-center justify-center gap-2 rounded-full px-3 py-1.5 transition-opacity hover:opacity-85 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
        >
          <img
            src={BURI_LOGO_IMAGE}
            alt="Logo Buri Tabadi"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-full object-cover ring-2 ring-[#F8A3B9] bg-[#FFE9F0]"
          />
          <span className="font-display text-base font-bold text-[#D43F6B]">{settings.brandName}</span>
        </button>
      </footer>

      <SettingsModal
        open={settingsOpen}
        settings={effectiveSettings}
        ruleDeck={ruleDeck}
        productsCount={products.length}
        orderHistory={orderHistory}
        storeSchedule={storeSchedule}
        scheduleStatus={scheduleStatus}
        authUser={authUser}
        authReady={authReady}
        isAdmin={isAdmin}
        adminToken={adminToken}
        adminAuthMode={adminAuthMode}
        adminDisplayLabel={adminDisplayLabel}
        savingSchedule={savingSchedule}
        brandLibrary={brandLibrary}
        allBrandPages={allManagedBrandPages}
        brandControls={effectiveBrandControls}
        nowMs={nowMs}
        activeBrandId={activeBrandId}
        savingLibrary={savingLibrary}
        brandLibrarySync={brandLibrarySync}
        savingBrandControls={savingBrandControls}
        onSaveBrandControls={handleSaveBrandControls}
        onRefreshBrandLibrary={handleRefreshBrandLibrary}
        onSaveCurrentBrandToLibrary={handleSaveCurrentBrandToLibrary}
        onActivateBrandFromLibrary={handleActivateBrandFromLibrary}
        onDeleteBrandFromLibrary={handleDeleteBrandFromLibrary}
        onClaimAdmin={handleClaimAdmin}
        onLoginAdminWithPassword={handleLoginAdminWithPassword}
        onSignInAdmin={handleSignInAdmin}
        onSignOutAdmin={handleSignOutAdmin}
        onSessionExpired={handleAdminSessionExpired}
        onSaveStoreSchedule={handleSaveStoreSchedule}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={(next) => {
          if (!isAdmin) {
            showToast('Chỉ Admin sau khi đăng nhập mới có thể sửa cài đặt.');
            return;
          }
          const mergedNext: ShopSettings = {
            ...next,
            brandControls: effectiveBrandControls,
            brandControlsUpdatedAtMs: settings.brandControlsUpdatedAtMs,
          };
          setSettings(mergedNext);
          if (adminToken) {
            void saveShopSettingsViaApi(adminToken, mergedNext)
              .then((saved) => {
                setSettings((prev) => ({
                  ...prev,
                  ...saved,
                  brandControls: normalizeBrandControls(
                    saved.brandControls ?? effectiveBrandControls,
                    DEFAULT_SHOP_SETTINGS.brandControls
                  ),
                  brandControlsUpdatedAtMs: Math.max(
                    Number(prev.brandControlsUpdatedAtMs) || 0,
                    Number(saved.brandControlsUpdatedAtMs) || 0
                  ),
                }));
                showToast('Đã lưu cài đặt Sheet & đồng bộ sang mọi thiết bị!');
              })
              .catch((err) => {
                if (isAdminUnauthorizedError(err)) {
                  handleAdminSessionExpired();
                  return;
                }
                showToast(err instanceof Error ? err.message : 'Đã lưu cục bộ (chưa đồng bộ được máy chủ).');
              });
          }
        }}
        onSaveRuleDeck={(next) => {
          if (!isAdmin) {
            showToast('Chỉ Admin sau khi đăng nhập mới có thể sửa nội dung lưu ý.');
            return;
          }
          setRuleDeck(next);
          if (adminToken) {
            void saveRuleDeckViaApi(adminToken, next)
              .then((saved) => {
                setRuleDeck(saved);
                showToast('Đã lưu nội dung lưu ý & đồng bộ sang mọi thiết bị!');
              })
              .catch((err) => {
                if (isAdminUnauthorizedError(err)) {
                  setAdminToken(null);
                  setAdminUsername(null);
                  setAdminPreviewBypass(false);
                  showToast('Phiên đăng nhập Admin vừa hết hạn. Bạn đăng nhập lại 1 lần rồi bấm Lưu nhé.');
                  return;
                }
                showToast(
                  err instanceof Error
                    ? err.message
                    : 'Đã lưu cục bộ (chưa đồng bộ được nội dung lưu ý lên máy chủ).'
                );
              });
          }
        }}
        onReplaceCatalog={(items, newBatchLabel) => {
          if (!isAdmin) {
            showToast('Chỉ Admin sau khi đăng nhập mới có thể đổi danh mục sản phẩm.');
            return;
          }
          handleReplaceCatalog(items, newBatchLabel);
        }}
        onNotify={showToast}
      />

      <OrderGuideModal
        open={orderGuideOpen}
        customerName={customer.name}
        onConfirm={() => {
          setOrderGuideOpen(false);
          setHasSeenOrderGuide(true);
        }}
      />

      {step !== 6 && (
        <ChatLauncher
          open={chatDrawerOpen}
          onOpen={() => setChatDrawerOpen(true)}
          onClose={() => setChatDrawerOpen(false)}
          onExpandToTab={() => {
            setChatDrawerOpen(false);
            setStep(6);
            scrollToPageTop();
          }}
          unreadCount={chatUnreadCount}
          liftAboveCartBar={!effectiveStoreClosed && step === 3}
          messages={chatMessages}
          loading={chatLoading}
          syncError={chatSyncError}
          isPermissionDenied={chatPermissionDenied}
          senderId={chatSenderId}
          senderName={chatSenderName}
          suggestedName={customer.name}
          isAdmin={isAdmin}
          isGoogleAdmin={isGoogleAdmin}
          onChangeSenderName={handleChangeChatName}
          onSendMessage={handleSendChatMessage}
          onDeleteMessage={handleDeleteChatMessage}
          onNotify={showToast}
        />
      )}

      {/* Accessible Non-Blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#3B2118] text-white text-xs sm:text-sm font-semibold shadow-lg max-w-[90vw] text-center"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
