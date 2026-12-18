import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { Clock, EyeOff } from 'lucide-react';
import { CatalogStep } from './components/CatalogStep';
import { ClosedStoreScreen } from './components/ClosedStoreScreen';
import { CustomerInfoStep } from './components/CustomerInfoStep';
import { PaymentStep } from './components/PaymentStep';
import { RulesStep } from './components/RulesStep';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import {
  AI_CHI_YU_YUAN_NIE_CATALOG,
  BUILT_IN_BRAND_LIBRARY,
  BURI_LOGO_IMAGE,
  BURI_RULE_DECK,
  DEFAULT_SHOP_SETTINGS,
} from './data/catalog';
import {
  deleteBrandFromLibraryFirestore,
  publishActiveCatalogFirestore,
  saveBrandToLibraryFirestore,
  saveStoreScheduleToFirestore,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeActiveCatalog,
  subscribeAuth,
  subscribeCatalogLibrary,
  subscribeStoreSchedule,
  verifyAdminUser,
} from './firebase';
import type {
  CustomerInfo,
  OrderStep,
  PaymentGateMode,
  ProductItem,
  RulePage,
  SavedBrandCatalog,
  ShopSettings,
  StoreSchedule,
  SubmittedOrder,
} from './types/order';
import {
  calculateCartSummary,
  canNavigateToRulePage,
  canUnlockAgreement,
  createOrderCode,
  DEFAULT_STORE_SCHEDULE,
  evaluateStoreSchedule,
  formatCloseTimeVi,
  formatCountdownVi,
  mergeBrandLibrary,
  slugifyBrandId,
  validateCustomerInfo,
} from './utils/orderLogic';

const STORAGE_KEY = 'buri_tabadi_storefront_v10';

interface PersistedState {
  settings: ShopSettings;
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
    const mergedSettings: ShopSettings = {
      ...DEFAULT_SHOP_SETTINGS,
      ...(parsed.settings || {}),
      gasUrl: parsed.settings?.gasUrl?.trim() || DEFAULT_SHOP_SETTINGS.gasUrl,
    };
    return {
      settings: mergedSettings,
      products:
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : AI_CHI_YU_YUAN_NIE_CATALOG,
      ruleDeck:
        Array.isArray(parsed.ruleDeck) && parsed.ruleDeck.length > 0
          ? parsed.ruleDeck
          : BURI_RULE_DECK,
      customer: { ...fallback.customer, ...(parsed.customer || {}), note: '' },
      cart: parsed.cart && typeof parsed.cart === 'object' ? parsed.cart : {},
      readRuleIndices: Array.isArray(parsed.readRuleIndices) ? parsed.readRuleIndices : [],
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
  const [orderCode, setOrderCode] = useState<string>(() => createOrderCode());
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedOrder | null>(null);
  const [orderHistory, setOrderHistory] = useState<SubmittedOrder[]>(initial.orderHistory);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Firebase Auth (Admin) + Live Firestore Storefront Schedule
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [storeSchedule, setStoreSchedule] = useState<StoreSchedule>({
    ...DEFAULT_STORE_SCHEDULE,
    batchLabel: initial.settings.batchLabel,
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [adminPreviewBypass, setAdminPreviewBypass] = useState(false);

  // Saved Brand Library + Active Catalog Sync
  const [remoteBrandLibrary, setRemoteBrandLibrary] = useState<SavedBrandCatalog[]>([]);
  const [activeBrandId, setActiveBrandId] = useState<string>('brand_an_khoai_mon');
  const [savingLibrary, setSavingLibrary] = useState(false);

  const brandLibrary = useMemo(
    () => mergeBrandLibrary(BUILT_IN_BRAND_LIBRARY, remoteBrandLibrary),
    [remoteBrandLibrary]
  );

  const scheduleStatus = useMemo(
    () => evaluateStoreSchedule(storeSchedule, nowMs),
    [storeSchedule, nowMs]
  );

  // Allow ?autostart=1 to keep open for automated verification, otherwise strictly enforce schedule
  const effectiveStoreClosed = !isAutostart && !scheduleStatus.isOpen && !(isAdmin && adminPreviewBypass);

  useEffect(() => {
    const unsubAuth = subscribeAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setIsAdmin(false);
        setAdminPreviewBypass(false);
        setRemoteBrandLibrary([]);
        return;
      }
      void verifyAdminUser(user)
        .then((ok) => setIsAdmin(ok))
        .catch(() => setIsAdmin(false));
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    const unsubSchedule = subscribeStoreSchedule((remoteSchedule) => {
      if (!remoteSchedule) return;
      setStoreSchedule(remoteSchedule);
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
      setSettings((prev) => ({
        ...prev,
        batchLabel: activeBrand.brandName,
        sheetTab: activeBrand.sheetTab || activeBrand.brandName,
      }));
    });
    return unsubActiveCatalog;
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      setRemoteBrandLibrary([]);
      return;
    }
    const unsubLibrary = subscribeCatalogLibrary((brands) => {
      setRemoteBrandLibrary(brands);
    });
    return unsubLibrary;
  }, [isAdmin]);

  useEffect(() => {
    if (storeSchedule.mode !== 'timed' || storeSchedule.closeAtMs <= 0) {
      return;
    }
    setNowMs(Date.now());
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [storeSchedule.mode, storeSchedule.closeAtMs]);

  const cartSummary = useMemo(
    () => calculateCartSummary(products, cart, settings.weightFeePerKg),
    [products, cart, settings.weightFeePerKg]
  );

  const canAccessStep2 = canUnlockAgreement(readRuleIndices);
  const customerValid = Object.keys(validateCustomerInfo(customer)).length === 0;
  const canAccessStep3 = canAccessStep2 && customerValid;
  const canAccessStep4 = canAccessStep3 && cartSummary.totalQty > 0;

  useEffect(() => {
    try {
      const payload: PersistedState = {
        settings,
        products,
        ruleDeck,
        customer,
        cart,
        readRuleIndices,
        orderHistory,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, products, ruleDeck, customer, cart, readRuleIndices, orderHistory]);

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

  const scrollToPageTop = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollLeft = 0;
      document.body.scrollLeft = 0;
    });
  };

  useEffect(() => {
    scrollToPageTop();
  }, [step, ruleIndex]);

  const handleSelectRulePage = (idx: number) => {
    if (idx > ruleIndex && !canNavigateToRulePage(idx, readRuleIndices)) {
      showToast('Bạn nhớ xác nhận "Đã đọc" ở cuối trang hiện tại rồi mới qua trang tiếp được nhen!');
      return;
    }
    setRuleIndex(idx);
    scrollToPageTop();
  };

  const handleToggleRuleRead = (idx: number, checked: boolean) => {
    const nextRead = checked
      ? readRuleIndices.includes(idx)
        ? readRuleIndices
        : [...readRuleIndices, idx]
      : readRuleIndices.filter((item) => item !== idx);

    setReadRuleIndices(nextRead);

    if (checked) {
      if (idx < ruleDeck.length - 1) {
        setRuleIndex(idx + 1);
        scrollToPageTop();
      } else if (canUnlockAgreement(nextRead)) {
        setStep(2);
        scrollToPageTop();
      }
    }
  };

  const handleSelectStep = (target: OrderStep) => {
    if (target === 1) {
      setStep(1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === 2) {
      if (!canAccessStep2) {
        showToast('Bạn nhớ đọc và tick "Đã đọc" ở cuối cả 3 trang lưu ý trước nha.');
        return;
      }
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === 3) {
      if (!canAccessStep2) {
        showToast('Bạn nhớ đọc và tick "Đã đọc" ở cuối cả 3 trang lưu ý trước nha.');
        return;
      }
      if (!customerValid) {
        showToast('Bạn điền tên và thông tin liên hệ trước khi chọn sản phẩm nha.');
        return;
      }
      setStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const handleUpdateQty = (productId: string, nextQty: number) => {
    setSubmittedOrder(null);
    setCart((prev) => {
      const copy = { ...prev };
      if (nextQty <= 0) {
        delete copy[productId];
      } else {
        copy[productId] = nextQty;
      }
      return copy;
    });
  };

  const handleClearCart = () => {
    setCart({});
    showToast('Đã xóa toàn bộ mẫu trong giỏ.');
  };

  const handleChangePaymentMode = (mode: PaymentGateMode) => {
    setSettings((prev) => ({ ...prev, paymentMode: mode }));
  };

  const handleOrderConfirmed = (order: SubmittedOrder) => {
    setSubmittedOrder(order);
    setOrderHistory((prev) => [order, ...prev].slice(0, 30));
    setCart({});
    showToast(`Đã xác nhận đơn ${order.orderCode}!`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewOrder = () => {
    setSubmittedOrder(null);
    setCart({});
    setOrderCode(createOrderCode());
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReplaceCatalog = (items: ProductItem[], newBatchLabel?: string) => {
    setProducts(items);
    setCart({});
    setSubmittedOrder(null);
    const label = newBatchLabel?.trim() || settings.batchLabel;
    const nextBrandId = slugifyBrandId(label);
    setActiveBrandId(nextBrandId);
    if (newBatchLabel) {
      setSettings((prev) => ({ ...prev, batchLabel: label, sheetTab: label }));
    }
    // If Admin is signed in, automatically archive & publish to Firestore for all devices
    if (isAdmin && items.length > 0) {
      void publishActiveCatalogFirestore({
        brandId: nextBrandId,
        brandName: label,
        sheetTab: label,
        itemCount: items.length,
        products: items,
      }).catch(() => {
        // Local catalog still updated; toast error only on explicit library action
      });
    }
  };

  const handleSaveCurrentBrandToLibrary = async (brandNameInput?: string, sheetTabInput?: string): Promise<boolean> => {
    if (!isAdmin) {
      showToast('Bạn cần đăng nhập Google Admin để lưu hãng vào thư viện cloud.');
      return false;
    }
    const brandName = (brandNameInput || settings.batchLabel || 'Đợt mới').trim();
    const sheetTab = (sheetTabInput || settings.sheetTab || brandName).trim();
    const brandId = slugifyBrandId(brandName);
    setSavingLibrary(true);
    try {
      await saveBrandToLibraryFirestore({
        brandId,
        brandName,
        sheetTab,
        itemCount: products.length,
        products,
      });
      showToast(`Đã lưu hãng "${brandName}" (${products.length} mẫu) vào thư viện!`);
      return true;
    } catch {
      showToast('Không thể lưu hãng vào thư viện lúc này. Kiểm tra lại kết nối nha.');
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
      await publishActiveCatalogFirestore(brand);
      showToast(`Đã mở bán hãng "${brand.brandName}" (${brand.products.length} mẫu) cho toàn bộ khách!`);
      return true;
    } catch {
      showToast('Không thể đồng bộ hãng lên cloud lúc này. Bạn thử lại nha.');
      return false;
    } finally {
      setSavingLibrary(false);
    }
  };

  const handleDeleteBrandFromLibrary = async (brand: SavedBrandCatalog): Promise<boolean> => {
    if (!isAdmin) {
      showToast('Bạn cần đăng nhập Google Admin để xóa hãng khỏi thư viện.');
      return false;
    }
    setSavingLibrary(true);
    try {
      await deleteBrandFromLibraryFirestore(brand.brandId);
      showToast(`Đã xóa "${brand.brandName}" khỏi thư viện.`);
      return true;
    } catch {
      showToast('Không thể xóa hãng lúc này. Bạn thử lại nha.');
      return false;
    } finally {
      setSavingLibrary(false);
    }
  };

  const handleSignInAdmin = async () => {
    try {
      const user = await signInAdminWithGoogle();
      const verified = await verifyAdminUser(user);
      setIsAdmin(verified);
      if (verified) {
        showToast('Đăng nhập Admin thành công!');
      } else {
        showToast(`Tài khoản ${user.email || ''} không có quyền Admin.`);
      }
    } catch {
      showToast('Chưa hoàn tất đăng nhập Google. Bạn thử lại nha.');
    }
  };

  const handleSignOutAdmin = async () => {
    try {
      await signOutAdmin();
      setIsAdmin(false);
      setAdminPreviewBypass(false);
      showToast('Đã đăng xuất tài khoản Admin.');
    } catch {
      showToast('Không thể đăng xuất lúc này.');
    }
  };

  const handleSaveStoreSchedule = async (next: StoreSchedule): Promise<boolean> => {
    setSavingSchedule(true);
    try {
      await saveStoreScheduleToFirestore(next);
      setStoreSchedule(next);
      setNowMs(Date.now());
      if (next.mode !== 'manual_closed') {
        setAdminPreviewBypass(false);
      }
      if (next.batchLabel && next.batchLabel !== settings.batchLabel) {
        setSettings((prev) => ({ ...prev, batchLabel: next.batchLabel }));
      }
      if (next.mode === 'timed') {
        showToast(`Đã mở web! Tự động đóng lúc ${formatCloseTimeVi(next.closeAtMs)}.`);
      } else if (next.mode === 'manual_closed') {
        showToast('Đã đóng web ngay lập tức cho tất cả khách hàng.');
      } else {
        showToast('Đã mở web không giới hạn thời gian.');
      }
      return true;
    } catch {
      showToast('Lưu thời gian mở web thất bại. Kiểm tra lại quyền tài khoản Admin nhé.');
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
        isStoreClosed={effectiveStoreClosed}
        isAdmin={isAdmin}
        onSelectStep={handleSelectStep}
        onOpenSettings={() => setSettingsOpen(true)}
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
          className="w-full bg-[#FFEFF4] border-b border-[#F5CBD8] px-3 sm:px-6 py-2 text-center"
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
        {effectiveStoreClosed ? (
          <ClosedStoreScreen
            schedule={storeSchedule}
            status={scheduleStatus}
            isAdmin={isAdmin}
            onOpenAdminSettings={() => setSettingsOpen(true)}
            onToggleAdminPreview={() => setAdminPreviewBypass(true)}
          />
        ) : (
          <>
            {step === 1 && (
              <RulesStep
                batchLabel={settings.batchLabel}
                ruleDeck={ruleDeck}
                ruleIndex={ruleIndex}
                readRuleIndices={readRuleIndices}
                onSelectRulePage={handleSelectRulePage}
                onToggleRuleRead={handleToggleRuleRead}
                onProceedToInfo={() => {
                  setStep(2);
                  scrollToPageTop();
                }}
              />
            )}

            {step === 2 && (
              <CustomerInfoStep
                batchLabel={settings.batchLabel}
                customer={customer}
                onChangeCustomer={setCustomer}
                onBackToRules={() => {
                  setStep(1);
                  scrollToPageTop();
                }}
                onProceedToCatalog={() => {
                  setStep(3);
                  scrollToPageTop();
                }}
              />
            )}

            {step === 3 && (
              <CatalogStep
                batchLabel={settings.batchLabel}
                weightFeePerKg={settings.weightFeePerKg}
                pageSize={settings.pageSize}
                products={products}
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
                settings={settings}
                submittedOrder={submittedOrder}
                onChangePaymentMode={handleChangePaymentMode}
                onBackToCatalog={() => {
                  setStep(3);
                  scrollToPageTop();
                }}
                onBackToInfo={() => {
                  setStep(2);
                  scrollToPageTop();
                }}
                onOpenSettings={() => setSettingsOpen(true)}
                onOrderConfirmed={handleOrderConfirmed}
                onStartNewOrder={handleStartNewOrder}
                onNotify={showToast}
              />
            )}
          </>
        )}
      </div>

      {/* Quiet Footer (hidden on Step 3 where sticky cart bar sits cleanly at bottom) */}
      {(effectiveStoreClosed || step !== 3) && (
        <footer className="border-t border-dashed border-[#F5CBD8] py-6 px-4 sm:px-6 text-center flex items-center justify-center gap-2">
          <img
            src={BURI_LOGO_IMAGE}
            alt="Logo Buri Tabadi"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-full object-cover ring-2 ring-[#F8A3B9] bg-[#FFE9F0]"
          />
          <span className="font-display text-base font-bold text-[#D43F6B]">{settings.brandName}</span>
        </footer>
      )}

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        ruleDeck={ruleDeck}
        productsCount={products.length}
        orderHistory={orderHistory}
        storeSchedule={storeSchedule}
        scheduleStatus={scheduleStatus}
        authUser={authUser}
        authReady={authReady}
        isAdmin={isAdmin}
        savingSchedule={savingSchedule}
        brandLibrary={brandLibrary}
        activeBrandId={activeBrandId}
        savingLibrary={savingLibrary}
        onSaveCurrentBrandToLibrary={handleSaveCurrentBrandToLibrary}
        onActivateBrandFromLibrary={handleActivateBrandFromLibrary}
        onDeleteBrandFromLibrary={handleDeleteBrandFromLibrary}
        onSignInAdmin={handleSignInAdmin}
        onSignOutAdmin={handleSignOutAdmin}
        onSaveStoreSchedule={handleSaveStoreSchedule}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={setSettings}
        onSaveRuleDeck={setRuleDeck}
        onReplaceCatalog={handleReplaceCatalog}
        onNotify={showToast}
      />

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
