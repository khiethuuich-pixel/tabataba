import { Check, SlidersHorizontal } from 'lucide-react';
import type { OrderStep } from '../types/order';

interface TopBarProps {
  brandName: string;
  currentStep: OrderStep;
  canAccessStep2: boolean;
  canAccessStep3: boolean;
  cartQty: number;
  onSelectStep: (step: OrderStep) => void;
  onOpenSettings: () => void;
}

const STEPS: { step: OrderStep; label: string; shortLabel: string }[] = [
  { step: 1, label: '1. Lưu ý đặt mua', shortLabel: '1. Lưu ý' },
  { step: 2, label: '2. Chọn sản phẩm', shortLabel: '2. Chọn' },
  { step: 3, label: '3. Thanh toán QR', shortLabel: '3. QR' },
];

export function TopBar({
  brandName,
  currentStep,
  canAccessStep2,
  canAccessStep3,
  cartQty,
  onSelectStep,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-sm border-b border-[#EAE5DF]">
      <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => onSelectStep(1)}
          className="font-display text-base sm:text-xl font-semibold tracking-tight text-[#1F1B18] hover:text-[#B83B5E] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83B5E] rounded cursor-pointer"
        >
          {brandName}
        </button>

        {/* Zone 2: Clean single-line step links */}
        <nav aria-label="Tiến trình đặt hàng" className="flex items-center gap-3 sm:gap-7 shrink-0">
          {STEPS.map(({ step, label, shortLabel }) => {
            const isActive = currentStep === step;
            const isCompleted =
              (step === 1 && canAccessStep2) ||
              (step === 2 && canAccessStep3 && currentStep === 3);
            const isLocked = (step === 2 && !canAccessStep2) || (step === 3 && !canAccessStep3);

            return (
              <button
                key={step}
                type="button"
                onClick={() => onSelectStep(step)}
                aria-current={isActive ? 'step' : undefined}
                className={`relative h-14 inline-flex items-center gap-1 sm:gap-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#B83B5E] ${
                  isActive
                    ? 'text-[#B83B5E]'
                    : isLocked
                      ? 'text-[#A89F98] hover:text-[#665E58]'
                      : 'text-[#4F4742] hover:text-[#1F1B18]'
                }`}
              >
                {isCompleted && !isActive && (
                  <Check className="hidden sm:inline w-3.5 h-3.5 text-[#157F4D] shrink-0" aria-hidden="true" />
                )}
                <span className="hidden md:inline">{label}</span>
                <span className="md:hidden">{shortLabel}</span>
                {step === 2 && cartQty > 0 && (
                  <span className="font-mono tabular-nums text-[11px] sm:text-xs text-[#B83B5E]">({cartQty})</span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#B83B5E]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single utility action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Cài đặt Sheet"
            className="inline-flex items-center justify-center gap-2 p-2 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-medium text-[#1F1B18] bg-[#F4F1EC] hover:bg-[#EAE5DF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83B5E]"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#665E58]" aria-hidden="true" />
            <span className="hidden sm:inline">Cài đặt Sheet</span>
          </button>
        </div>
      </div>
    </header>
  );
}
