import { Check, SlidersHorizontal } from 'lucide-react';
import { BURI_LOGO_IMAGE } from '../data/catalog';
import type { OrderStep } from '../types/order';

interface TopBarProps {
  brandName: string;
  currentStep: OrderStep;
  canAccessStep2: boolean;
  canAccessStep3: boolean;
  canAccessStep4: boolean;
  cartQty: number;
  isStoreClosed?: boolean;
  isAdmin?: boolean;
  onSelectStep: (step: OrderStep) => void;
  onOpenSettings: () => void;
}

const STEPS: { step: OrderStep; label: string; shortLabel: string }[] = [
  { step: 1, label: '1. Lưu ý', shortLabel: '1. Lưu ý' },
  { step: 2, label: '2. Thông tin', shortLabel: '2. Thông tin' },
  { step: 3, label: '3. Chọn sản phẩm', shortLabel: '3. Chọn' },
  { step: 4, label: '4. Thanh toán QR', shortLabel: '4. QR' },
];

export function TopBar({
  brandName,
  currentStep,
  canAccessStep2,
  canAccessStep3,
  canAccessStep4,
  cartQty,
  isStoreClosed = false,
  isAdmin = false,
  onSelectStep,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 sm:h-15 w-full bg-white/95 backdrop-blur-md border-b-2 border-[#F8CFD9]">
      <div className="max-w-7xl mx-auto h-full px-2 sm:px-6 flex items-center justify-between gap-1 sm:gap-6">
        {/* Zone 1: Mascot Logo + Single Wordmark */}
        <button
          type="button"
          onClick={() => onSelectStep(1)}
          aria-label={brandName}
          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center sm:justify-start gap-2 sm:gap-2.5 font-display text-base sm:text-xl font-bold tracking-tight text-[#D43F6B] hover:text-[#B52B55] active:scale-[0.97] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B] rounded-full sm:pr-1 cursor-pointer"
        >
          <img
            src={BURI_LOGO_IMAGE}
            alt="Logo Buri Tabadi"
            referrerPolicy="no-referrer"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover ring-2 ring-[#F8A3B9] shrink-0 bg-[#FFE9F0]"
          />
          <span className={isStoreClosed ? 'inline' : 'hidden sm:inline'}>{brandName}</span>
        </button>

        {/* Zone 2: Clean single-line 4-step links (hidden when storefront is closed) */}
        {!isStoreClosed ? (
          <nav
            aria-label="Tiến trình đặt hàng"
            className="flex-1 min-w-0 flex items-center justify-around sm:justify-center gap-1 sm:gap-5 md:gap-6 overflow-x-auto no-scrollbar snap-x"
          >
            {STEPS.map(({ step, label, shortLabel }) => {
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
                  onClick={() => onSelectStep(step)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`relative h-14 sm:h-15 min-w-[44px] px-1.5 sm:px-1 inline-flex items-center justify-center gap-1 sm:gap-1.5 text-[12px] sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 snap-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#D43F6B] ${
                    isActive
                      ? 'text-[#D43F6B]'
                      : isLocked
                        ? 'text-[#B89B94] hover:text-[#7A554A]'
                        : 'text-[#6A483E] hover:text-[#3B2118]'
                  }`}
                >
                  {isCompleted && !isActive && (
                    <Check className="hidden md:inline w-3.5 h-3.5 text-[#18804E] shrink-0" aria-hidden="true" />
                  )}
                  <span className="hidden md:inline">{label}</span>
                  <span className="md:hidden">{shortLabel}</span>
                  {step === 3 && cartQty > 0 && (
                    <span className="font-mono tabular-nums text-[11px] sm:text-xs text-[#D43F6B]">({cartQty})</span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-1 right-1 sm:left-0 sm:right-0 h-[3px] rounded-t-full bg-[#F47A9A]"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <div className="flex-1" />
        )}

        {/* Zone 3: Single utility action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Cài đặt Admin & Hẹn giờ"
            className="min-w-[44px] min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-2 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-bold text-[#3B2118] bg-[#FFEFF4] hover:bg-[#FFE0EA] active:scale-[0.97] border border-[#F5C5D4] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#D43F6B]" aria-hidden="true" />
            <span className="hidden sm:inline">{isAdmin ? 'Admin · Hẹn giờ' : 'Cài đặt Admin'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
