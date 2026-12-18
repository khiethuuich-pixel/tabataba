import { useEffect, useMemo, useState } from 'react';
import { CatalogStep } from './components/CatalogStep';
import { PaymentStep } from './components/PaymentStep';
import { RulesStep } from './components/RulesStep';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import {
  AI_CHI_YU_YUAN_NIE_CATALOG,
  BURI_LOGO_IMAGE,
  BURI_RULE_DECK,
  DEFAULT_SHOP_SETTINGS,
} from './data/catalog';
import type {
  CustomerInfo,
  OrderStep,
  PaymentGateMode,
  ProductItem,
  RulePage,
  ShopSettings,
  SubmittedOrder,
} from './types/order';
import {
  calculateCartSummary,
  canUnlockAgreement,
  createOrderCode,
  validateCustomerInfo,
} from './utils/orderLogic';

const STORAGE_KEY = 'buri_tabadi_storefront_v2';

interface PersistedState {
  settings: ShopSettings;
  products: ProductItem[];
  ruleDeck: RulePage[];
  customer: CustomerInfo;
  cart: Record<string, number>;
  readRuleIndices: number[];
  agreedRules: boolean;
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
    readRuleIndices: autostart ? [0, 1, 2] : [0],
    agreedRules: autostart,
    orderHistory: [],
  };

  if (typeof window === 'undefined' || autostart) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      settings: { ...DEFAULT_SHOP_SETTINGS, ...(parsed.settings || {}) },
      products:
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : AI_CHI_YU_YUAN_NIE_CATALOG,
      ruleDeck:
        Array.isArray(parsed.ruleDeck) && parsed.ruleDeck.length > 0
          ? parsed.ruleDeck
          : BURI_RULE_DECK,
      customer: { ...fallback.customer, ...(parsed.customer || {}) },
      cart: parsed.cart && typeof parsed.cart === 'object' ? parsed.cart : {},
      readRuleIndices:
        Array.isArray(parsed.readRuleIndices) && parsed.readRuleIndices.length > 0
          ? parsed.readRuleIndices
          : [0],
      agreedRules: Boolean(parsed.agreedRules),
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

  const [step, setStep] = useState<OrderStep>(isAutostart ? 2 : 1);
  const [settings, setSettings] = useState<ShopSettings>(initial.settings);
  const [products, setProducts] = useState<ProductItem[]>(initial.products);
  const [ruleDeck, setRuleDeck] = useState<RulePage[]>(initial.ruleDeck);
  const [customer, setCustomer] = useState<CustomerInfo>(initial.customer);
  const [cart, setCart] = useState<Record<string, number>>(initial.cart);
  const [ruleIndex, setRuleIndex] = useState<number>(0);
  const [readRuleIndices, setReadRuleIndices] = useState<number[]>(initial.readRuleIndices);
  const [agreedRules, setAgreedRules] = useState<boolean>(initial.agreedRules);
  const [orderCode, setOrderCode] = useState<string>(() => createOrderCode());
  const [submittedOrder, setSubmittedOrder] = useState<SubmittedOrder | null>(null);
  const [orderHistory, setOrderHistory] = useState<SubmittedOrder[]>(initial.orderHistory);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const cartSummary = useMemo(
    () => calculateCartSummary(products, cart, settings.weightFeePerKg),
    [products, cart, settings.weightFeePerKg]
  );

  const rulesCompleted = canUnlockAgreement(readRuleIndices) && agreedRules;
  const customerValid = Object.keys(validateCustomerInfo(customer)).length === 0;
  const canAccessStep2 = rulesCompleted && customerValid;
  const canAccessStep3 = canAccessStep2 && cartSummary.totalQty > 0;

  useEffect(() => {
    try {
      const payload: PersistedState = {
        settings,
        products,
        ruleDeck,
        customer,
        cart,
        readRuleIndices,
        agreedRules,
        orderHistory,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, products, ruleDeck, customer, cart, readRuleIndices, agreedRules, orderHistory]);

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

  const handleSelectRulePage = (idx: number) => {
    setRuleIndex(idx);
    setReadRuleIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  const handleSelectStep = (target: OrderStep) => {
    if (target === 1) {
      setStep(1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === 2) {
      if (!canAccessStep2) {
        showToast('Vui lòng đọc hết Trang 1/3 → 3/3, tick đồng ý và điền tên + liên hệ trước.');
        return;
      }
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === 3) {
      if (!canAccessStep2) {
        showToast('Vui lòng hoàn thành Bước 1 (Lưu ý & thông tin khách) trước.');
        return;
      }
      if (cartSummary.totalQty === 0 && !submittedOrder) {
        showToast('Hãy chọn ít nhất 1 mẫu sản phẩm trước khi sang thanh toán QR.');
        return;
      }
      setStep(3);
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
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReplaceCatalog = (items: ProductItem[], newBatchLabel?: string) => {
    setProducts(items);
    setCart({});
    setSubmittedOrder(null);
    if (newBatchLabel) {
      setSettings((prev) => ({ ...prev, batchLabel: newBatchLabel }));
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF8FA] text-[#3B2118]">
      <TopBar
        brandName={settings.brandName}
        currentStep={step}
        canAccessStep2={canAccessStep2}
        canAccessStep3={canAccessStep3 || Boolean(submittedOrder)}
        cartQty={cartSummary.totalQty}
        onSelectStep={handleSelectStep}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="flex-1">
        {step === 1 && (
          <RulesStep
            batchLabel={settings.batchLabel}
            totalCatalogCount={products.length}
            ruleDeck={ruleDeck}
            ruleIndex={ruleIndex}
            readRuleIndices={readRuleIndices}
            agreedRules={agreedRules}
            customer={customer}
            onSelectRulePage={handleSelectRulePage}
            onToggleAgreed={setAgreedRules}
            onChangeCustomer={setCustomer}
            onProceedToCatalog={() => {
              setStep(2);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {step === 2 && (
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
              setStep(3);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToRules={() => {
              setStep(1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {step === 3 && (
          <PaymentStep
            orderCode={orderCode}
            customer={customer}
            cartSummary={cartSummary}
            settings={settings}
            submittedOrder={submittedOrder}
            onChangePaymentMode={handleChangePaymentMode}
            onBackToCatalog={() => {
              setStep(2);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToRules={() => {
              setStep(1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            onOrderConfirmed={handleOrderConfirmed}
            onStartNewOrder={handleStartNewOrder}
            onNotify={showToast}
          />
        )}
      </div>

      {/* Quiet Footer (hidden on Step 2 where sticky cart bar sits cleanly at bottom) */}
      {step !== 2 && (
        <footer className="border-t border-dashed border-[#F5CBD8] py-6 px-4 sm:px-6 text-center text-xs font-semibold text-[#825B50] flex items-center justify-center gap-2">
          <img
            src={BURI_LOGO_IMAGE}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-full object-cover ring-1 ring-[#F8A3B9] bg-[#FFE9F0]"
          />
          <span className="text-[#3B2118] font-bold">{settings.brandName}</span>
          <span aria-hidden="true">·</span>
          <span>Cổng đặt order kết nối Google Sheet</span>
        </footer>
      )}

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        ruleDeck={ruleDeck}
        productsCount={products.length}
        orderHistory={orderHistory}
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
