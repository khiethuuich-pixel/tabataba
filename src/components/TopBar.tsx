import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { BURI_LOGO_IMAGE } from '../data/catalog';
import type { OrderStep } from '../types/order';
import { formatUnreadBadge } from '../utils/chatLogic';

interface TopBarProps {
  brandName: string;
  currentStep: OrderStep;
  canAccessStep2: boolean;
  canAccessStep3: boolean;
  canAccessStep4: boolean;
  cartQty: number;
  chatUnreadCount?: number;
  isStoreClosed?: boolean;
  onSelectStep: (step: OrderStep) => void;
}

const STEPS: { step: OrderStep; label: string; mdLabel: string; xsLabel: string }[] = [
  { step: 1, label: 'Lưu ý', mdLabel: 'Lưu ý', xsLabel: 'Lưu ý' },
  { step: 2, label: 'Thông tin', mdLabel: 'Thông tin', xsLabel: 'Thông tin' },
  { step: 3, label: 'Chọn sản phẩm', mdLabel: 'Chọn sản phẩm', xsLabel: 'Chọn sản phẩm' },
  { step: 4, label: 'Thanh toán', mdLabel: 'Thanh toán', xsLabel: 'Thanh toán' },
  { step: 5, label: 'Theo dõi đơn hàng', mdLabel: 'Theo dõi đơn hàng', xsLabel: 'Theo dõi đơn' },
  { step: 6, label: 'Chat', mdLabel: 'Chat', xsLabel: 'Chat' },
];

export function TopBar({
  brandName,
  currentStep,
  canAccessStep2,
  canAccessStep3,
  canAccessStep4,
  cartQty,
  chatUnreadCount = 0,
  isStoreClosed = false,
  onSelectStep,
}: TopBarProps) {
  const unreadBadge = formatUnreadBadge(chatUnreadCount);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;
    const activeBtn = navEl.querySelector<HTMLButtonElement>(`[data-testid="nav-step-${currentStep}"]`);
    if (activeBtn && navEl.scrollWidth > navEl.clientWidth) {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [currentStep, isStoreClosed]);

  return (
    <header className="sticky top-0 z-30 h-14 sm:h-15 w-full bg-white/95 backdrop-blur-md border-b-2 border-[#F8CFD9]">
      <div className="max-w-7xl mx-auto h-full px-1.5 sm:px-6 flex items-center justify-between gap-1 sm:gap-5">
        {/* Zone 1: Mascot Logo + Single Wordmark */}
        <button
          type="button"
          onClick={() => onSelectStep(1)}
          aria-label={brandName}
          className="min-w-[40px] sm:min-w-[44px] min-h-[44px] inline-flex items-center justify-center sm:justify-start gap-2 sm:gap-2.5 font-display text-base sm:text-xl font-bold tracking-tight text-[#D43F6B] hover:text-[#B52B55] active:scale-[0.97] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B] rounded-full sm:pr-1 cursor-pointer"
        >
          <img
            src={BURI_LOGO_IMAGE}
            alt="Logo Buri Tabadi"
            referrerPolicy="no-referrer"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover ring-2 ring-[#F8A3B9] shrink-0 bg-[#FFE9F0]"
          />
          <span className={isStoreClosed ? 'inline' : 'hidden sm:inline'}>{brandName}</span>
        </button>

        {/* Zone 2: Clean single-line 6-step links (when storefront is closed, keep Tab 5 Tracking & Tab 6 Chat accessible) */}
        {!isStoreClosed ? (
          <nav
            ref={navRef}
            aria-label="Tiến trình đặt hàng, theo dõi đơn và chat"
            className="flex-1 min-w-0 flex items-center justify-start sm:justify-center gap-3 sm:gap-4 md:gap-5 overflow-x-auto no-scrollbar snap-x px-1 sm:px-0"
          >
            {STEPS.map(({ step, label, mdLabel, xsLabel }) => {
              const isActive = currentStep === step;
              const isCompleted =
                (step === 1 && canAccessStep2) ||
                (step === 2 && canAccessStep3) ||
                (step === 3 && canAccessStep4 && currentStep === 4);
              const isLocked =
                (step === 2 && !canAccessStep2) ||
                (step === 3 && !canAccessStep3) ||
                (step === 4 && !canAccessStep4);

              return (
                <button
                  key={step}
                  type="button"
                  data-testid={`nav-step-${step}`}
                  onClick={() => onSelectStep(step)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`relative h-14 sm:h-15 px-1 sm:px-1.5 inline-flex items-center justify-center gap-0.5 sm:gap-1.5 text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 snap-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#D43F6B] ${
                    isActive
                      ? 'text-[#D43F6B]'
                      : isLocked
                        ? 'text-[#B89B94] hover:text-[#7A554A]'
                        : 'text-[#6A483E] hover:text-[#3B2118]'
                  }`}
                >
                  {isCompleted && !isActive && (
                    <Check className="hidden lg:inline w-3.5 h-3.5 text-[#18804E] shrink-0" aria-hidden="true" />
                  )}
                  <span className="hidden lg:inline">{label}</span>
                  <span className="hidden sm:inline lg:hidden">{mdLabel}</span>
                  <span className="sm:hidden">{xsLabel}</span>
                  {step === 3 && cartQty > 0 && (
                    <span className="font-mono tabular-nums text-[10.5px] sm:text-xs text-[#D43F6B]">({cartQty})</span>
                  )}
                  {step === 6 && unreadBadge && !isActive && (
                    <span
                      data-testid="nav-chat-unread"
                      className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#D43F6B] text-white font-mono tabular-nums text-[10px] font-extrabold inline-flex items-center justify-center leading-none"
                    >
                      {unreadBadge}
                    </span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0.5 right-0.5 sm:left-0 sm:right-0 h-[3px] rounded-t-full bg-[#F47A9A]"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <nav
            aria-label="Theo dõi đơn hàng và chat cộng đồng"
            className="flex-1 min-w-0 flex items-center justify-center gap-3 sm:gap-5"
          >
            <button
              type="button"
              data-testid="nav-step-5"
              onClick={() => onSelectStep(currentStep === 5 ? 1 : 5)}
              aria-current={currentStep === 5 ? 'step' : undefined}
              className={`relative h-14 sm:h-15 min-w-[44px] px-2 inline-flex items-center justify-center text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentStep === 5 ? 'text-[#D43F6B]' : 'text-[#6A483E] hover:text-[#3B2118]'
              }`}
            >
              <span className="hidden sm:inline">Theo dõi đơn hàng</span>
              <span className="sm:hidden">Theo dõi đơn</span>
              {currentStep === 5 && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-1 right-1 h-[3px] rounded-t-full bg-[#F47A9A]"
                />
              )}
            </button>
            <button
              type="button"
              data-testid="nav-step-6"
              onClick={() => onSelectStep(currentStep === 6 ? 1 : 6)}
              aria-current={currentStep === 6 ? 'step' : undefined}
              className={`relative h-14 sm:h-15 min-w-[44px] px-2 inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentStep === 6 ? 'text-[#D43F6B]' : 'text-[#6A483E] hover:text-[#3B2118]'
              }`}
            >
              <span>Chat</span>
              {unreadBadge && currentStep !== 6 && (
                <span
                  data-testid="nav-chat-unread"
                  className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#D43F6B] text-white font-mono tabular-nums text-[10px] font-extrabold inline-flex items-center justify-center leading-none"
                >
                  {unreadBadge}
                </span>
              )}
              {currentStep === 6 && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-1 right-1 h-[3px] rounded-t-full bg-[#F47A9A]"
                />
              )}
            </button>
          </nav>
        )}

        {/* Quiet right spacer on wide desktop to keep navigation visually centered */}
        <div aria-hidden="true" className="hidden xl:block xl:w-28 shrink-0" />
      </div>
    </header>
  );
}
