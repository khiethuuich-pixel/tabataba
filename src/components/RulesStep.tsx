import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, Lock, ShieldCheck } from 'lucide-react';
import { APPENDIX_LIQUID_IMAGE, BURI_LOGO_IMAGE } from '../data/catalog';
import type { CustomerInfo, RulePage } from '../types/order';
import {
  canUnlockAgreement,
  countCoreRulesRead,
  validateCustomerInfo,
  type CustomerValidationErrors,
} from '../utils/orderLogic';

interface RulesStepProps {
  batchLabel: string;
  totalCatalogCount: number;
  ruleDeck: RulePage[];
  ruleIndex: number;
  readRuleIndices: number[];
  agreedRules: boolean;
  customer: CustomerInfo;
  onSelectRulePage: (index: number) => void;
  onToggleAgreed: (agreed: boolean) => void;
  onChangeCustomer: (customer: CustomerInfo) => void;
  onProceedToCatalog: () => void;
}

export function RulesStep({
  batchLabel,
  totalCatalogCount,
  ruleDeck,
  ruleIndex,
  readRuleIndices,
  agreedRules,
  customer,
  onSelectRulePage,
  onToggleAgreed,
  onChangeCustomer,
  onProceedToCatalog,
}: RulesStepProps) {
  const [angleMode, setAngleMode] = useState<'front' | 'closeup'>('front');
  const [imgFailed, setImgFailed] = useState(false);
  const [errors, setErrors] = useState<CustomerValidationErrors>({});
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);

  const activeRule = ruleDeck[ruleIndex] ?? ruleDeck[0];
  const coreReadCount = countCoreRulesRead(readRuleIndices);
  const isUnlocked = canUnlockAgreement(readRuleIndices);
  const readSet = new Set(readRuleIndices);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAttemptedSubmit(true);

    if (!isUnlocked || !agreedRules) {
      return;
    }

    const validation = validateCustomerInfo(customer);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }

    onProceedToCatalog();
  };

  const handleCustomerField = (field: keyof CustomerInfo, value: string) => {
    const next = { ...customer, [field]: value };
    onChangeCustomer(next);
    if (attemptedSubmit) {
      setErrors(validateCustomerInfo(next));
    }
  };

  const nextLabel =
    ruleIndex === 0
      ? 'Trang 2/3'
      : ruleIndex === 1
        ? 'Trang 3/3'
        : ruleIndex === 2
          ? 'Xem Phụ lục'
          : 'Về Trang 1/3';

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-9">
      {/* Brand Mascot Welcome Banner */}
      <div className="mb-8 rounded-3xl bg-[#FFEFF4] border-2 border-dashed border-[#F79AB3] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <div className="shrink-0 rounded-full p-1 bg-white ring-2 ring-[#F89BB4] shadow-[0_3px_0_#F7C5D4]">
          <img
            src={BURI_LOGO_IMAGE}
            alt="Linh vật Buri Tabadi"
            referrerPolicy="no-referrer"
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover bg-[#FFE9F0]"
          />
        </div>
        <div className="min-w-0 max-w-3xl">
          <p className="text-xs sm:text-sm font-semibold text-[#825B50] flex items-center flex-wrap gap-2">
            <span className="text-[#D43F6B] font-bold">@BuriTabadi</span>
            <span aria-hidden="true">·</span>
            <span>Đợt mở order: {batchLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{totalCatalogCount} mẫu</span>
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#3B2118] [text-wrap:balance]">
            Lưu ý nhỏ trước khi đặt order
          </h1>
          <p className="mt-1.5 text-sm sm:text-[15px] leading-relaxed text-[#5C3B31]">
            Các cục dàng xem lướt qua 3 trang lưu ý (và Phụ lục minh họa chất lỏng) để hiểu rõ cách đặt order và đặc tính taba thủ công cùng Buri nha.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Sequential Rules Deck (7 columns) */}
        <section aria-label="Bộ thẻ lưu ý tuần tự" className="lg:col-span-7 space-y-5">
          {/* Segmented Page Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div
              role="tablist"
              aria-label="Các trang lưu ý"
              className="inline-flex items-center gap-0.5 sm:gap-1 p-1 sm:p-1.5 bg-[#FFEBF1] border border-[#F6CBD8] rounded-2xl overflow-x-auto max-w-full"
            >
              {ruleDeck.map((page) => {
                const active = page.index === ruleIndex;
                const visited = readSet.has(page.index);
                return (
                  <button
                    key={page.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectRulePage(page.index)}
                    className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#D43F6B] ${
                      active
                        ? 'bg-white text-[#D43F6B] shadow-xs ring-1 ring-[#F5C5D4]'
                        : 'text-[#6A483E] hover:text-[#3B2118]'
                    }`}
                  >
                    {visited && (
                      <Check
                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${active ? 'text-[#18804E]' : 'text-[#18804E]/80'}`}
                        aria-hidden="true"
                      />
                    )}
                    <span>{page.tabLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="text-xs font-semibold text-[#7A554A] tabular-nums whitespace-nowrap">
              Tiến độ đọc: <strong className="text-[#3B2118]">{coreReadCount}/3 trang chính</strong>
              {readSet.has(3) ? ' + Phụ lục' : ''}
            </div>
          </div>

          {/* Active Rule Card */}
          <article className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-6 sm:p-8">
            <div className="pb-5 border-b border-dashed border-[#F5CBD8]">
              <p className="text-xs font-bold text-[#D43F6B] tabular-nums">{activeRule.pagerLabel}</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#3B2118]">
                {activeRule.title}
              </h2>
              <p className="mt-1 text-sm text-[#7A554A]">{activeRule.subtitle}</p>
            </div>

            {/* Appendix Interactive Two-Angle Comparison */}
            {activeRule.isAppendix && (
              <div className="mt-6 pb-6 border-b border-dashed border-[#F5CBD8]">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <span className="text-xs font-bold text-[#5C3B31] inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-[#D43F6B]" aria-hidden="true" />
                    So sánh 2 góc mẫu Homie chất sữa chua (mua mới)
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 bg-[#FFEBF1] border border-[#F5CBD8] rounded-xl">
                    <button
                      type="button"
                      onClick={() => setAngleMode('front')}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        angleMode === 'front'
                          ? 'bg-white text-[#D43F6B] shadow-xs'
                          : 'text-[#6A483E] hover:text-[#3B2118]'
                      }`}
                    >
                      Góc 1 · Tổng thể túi
                    </button>
                    <button
                      type="button"
                      onClick={() => setAngleMode('closeup')}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        angleMode === 'closeup'
                          ? 'bg-white text-[#D43F6B] shadow-xs'
                          : 'text-[#6A483E] hover:text-[#3B2118]'
                      }`}
                    >
                      Góc 2 · Cận viền mềm lỏng
                    </button>
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-2xl bg-[#FFF0F4] border border-[#F5CBD8] aspect-[16/9]">
                  {!imgFailed ? (
                    <img
                      src={APPENDIX_LIQUID_IMAGE}
                      alt={
                        angleMode === 'front'
                          ? 'Ảnh minh họa mẫu Homie chất sữa chua trong túi OPP nhìn tổng thể'
                          : 'Ảnh phóng cận viền mềm lỏng và vết cấn tự nhiên trên mẫu Homie chất sữa chua'
                      }
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className={`w-full h-full object-cover transition-transform duration-300 ease-out ${
                        angleMode === 'closeup' ? 'scale-135 origin-[62%_58%]' : 'scale-100 origin-center'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#7A554A]">
                      <p className="text-sm font-bold text-[#3B2118]">Minh họa mẫu Homie chất sữa chua</p>
                      <p className="text-xs mt-1 max-w-sm">
                        Chất sữa chua và kem mềm lỏng có độ chảy cao nên dễ xuất hiện vết hằn nén nhẹ khi vận chuyển đường dài.
                      </p>
                    </div>
                  )}
                </div>

                <p className="mt-2.5 text-xs text-[#7A554A]">
                  {angleMode === 'front'
                    ? 'Góc 1 (Tổng thể): Phần khối kem sữa chua bên trong túi có thể dẹt nhẹ và dàn theo dáng túi khi đi đường.'
                    : 'Góc 2 (Cận viền): Zoom vùng rìa cho thấy vết cấn nhẹ đặc trưng của dòng chất mềm siêu lỏng — không phải lỗi rách hỏng nặng.'}
                </p>
              </div>
            )}

            {/* Rule Entries */}
            <div className="divide-y divide-[#FCE6EE] mt-2">
              {activeRule.items.map((item) => (
                <div key={item.heading} className="py-4 first:pt-5 last:pb-1">
                  <h3 className="text-[15px] font-bold text-[#3B2118]">{item.heading}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#5C3B31]">{item.text}</p>
                </div>
              ))}
            </div>

            {/* Sequential Prev / Next Controls */}
            <div className="mt-6 pt-5 border-t border-dashed border-[#F5CBD8] flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={ruleIndex === 0}
                onClick={() => onSelectRulePage(Math.max(0, ruleIndex - 1))}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-[#5C3B31] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] disabled:opacity-40 disabled:cursor-not-allowed rounded-2xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Trang trước</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onSelectRulePage(ruleIndex < ruleDeck.length - 1 ? ruleIndex + 1 : 0)
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#3B2118] hover:bg-[#523024] rounded-2xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{nextLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>
        </section>

        {/* Right: Customer Information & Gate Card (5 columns) */}
        <aside aria-label="Xác nhận lưu ý và thông tin khách hàng" className="lg:col-span-5 lg:sticky lg:top-20">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-6 sm:p-7 space-y-5"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-[#3B2118]">
                Thông tin của bạn nè
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#7A554A]">
                Điền tên và kênh liên hệ để Buri tiện báo khi hàng về nha. Đơn sẽ được lưu lên Sheet sau khi bạn hoàn tất chuyển khoản ở bước cuối.
              </p>
            </div>

            {/* Reading Gate Status Notice */}
            <div
              className={`rounded-2xl px-4 py-3 text-xs sm:text-sm flex items-start gap-2.5 border ${
                isUnlocked
                  ? 'bg-[#EEF9F3] border-[#BFE6D0] text-[#145C39]'
                  : 'bg-[#FFF9E6] border-[#F2DC9B] text-[#6B4A1E]'
              }`}
            >
              {isUnlocked ? (
                <ShieldCheck className="w-4 h-4 text-[#18804E] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 text-[#B57B22] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                {isUnlocked ? (
                  <span>
                    <strong className="font-bold">Cảm ơn bạn đã xem đủ 3/3 trang lưu ý!</strong> Giờ bạn tick xác nhận rồi vào chọn mẫu thôi nè.
                  </span>
                ) : (
                  <span>
                    <strong className="font-bold">Bạn xem thêm chút nữa nha ({coreReadCount}/3 trang).</strong> Lật hết Trang 1/3 → 2/3 → 3/3 ở bên trái là mở ngay ô xác nhận ạ.
                  </span>
                )}
              </div>
            </div>

            {/* Form Fields */}
            <div className="space-y-4">
              <div>
                <label htmlFor="customer-name" className="block text-xs font-bold text-[#4A2E25] mb-1.5">
                  Tên khách / Nickname (FB, IG, TikTok) <span className="text-[#D43F6B]">*</span>
                </label>
                <input
                  id="customer-name"
                  type="text"
                  required
                  value={customer.name}
                  onChange={(e) => handleCustomerField('name', e.target.value)}
                  placeholder="Ví dụ: hoatuongvy (Tường Vy)"
                  className={`w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border-2 rounded-xl text-[#3B2118] placeholder:text-[#B5948B] focus:outline-none focus:bg-white focus:border-[#F47A9A] transition-colors ${
                    errors.name ? 'border-[#C82838]' : 'border-[#F3D2DC]'
                  }`}
                />
                {errors.name && (
                  <p role="alert" className="mt-1.5 text-xs font-semibold text-[#C82838]">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="customer-contact" className="block text-xs font-bold text-[#4A2E25] mb-1.5">
                  Số điện thoại / Zalo / Link FB <span className="text-[#D43F6B]">*</span>
                </label>
                <input
                  id="customer-contact"
                  type="text"
                  required
                  value={customer.contact}
                  onChange={(e) => handleCustomerField('contact', e.target.value)}
                  placeholder="Ví dụ: 0912345678 hoặc fb.com/username"
                  className={`w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border-2 rounded-xl text-[#3B2118] placeholder:text-[#B5948B] focus:outline-none focus:bg-white focus:border-[#F47A9A] transition-colors ${
                    errors.contact ? 'border-[#C82838]' : 'border-[#F3D2DC]'
                  }`}
                />
                {errors.contact && (
                  <p role="alert" className="mt-1.5 text-xs font-semibold text-[#C82838]">
                    {errors.contact}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="customer-note" className="block text-xs font-bold text-[#4A2E25] mb-1.5">
                  Ghi chú thêm cho Buri (tuỳ chọn)
                </label>
                <textarea
                  id="customer-note"
                  rows={2}
                  value={customer.note}
                  onChange={(e) => handleCustomerField('note', e.target.value)}
                  placeholder="Ví dụ: Nhờ gói kèm túi thay nếu hãng có tặng..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] placeholder:text-[#B5948B] focus:outline-none focus:bg-white focus:border-[#F47A9A] transition-colors resize-none"
                />
              </div>
            </div>

            {/* Agreement Checkbox */}
            <div className="pt-1">
              <label
                className={`flex items-start gap-3 p-3.5 rounded-2xl border-2 transition-colors ${
                  isUnlocked
                    ? agreedRules
                      ? 'bg-[#FFEFF4] border-[#F47A9A] cursor-pointer'
                      : 'bg-[#FFF8FA] border-[#F3D2DC] hover:border-[#F6A6BC] cursor-pointer'
                    : 'bg-[#FAF2F4] border-[#F3DCE3] opacity-65 cursor-not-allowed'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!isUnlocked}
                  checked={isUnlocked && agreedRules}
                  onChange={(e) => onToggleAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#D43F6B] rounded cursor-pointer disabled:cursor-not-allowed shrink-0"
                />
                <span className="text-xs sm:text-sm leading-snug text-[#3B2118]">
                  Mình đã đọc kỹ 3 trang lưu ý của <strong>Buri Tabadi</strong> và đồng ý với cách đặt order của shop nha.
                </span>
              </label>

              {attemptedSubmit && isUnlocked && !agreedRules && (
                <p role="alert" className="mt-2 text-xs font-semibold text-[#C82838]">
                  Bạn tick xác nhận đã đọc lưu ý giúp Buri trước khi sang chọn mẫu nha.
                </p>
              )}
            </div>

            {/* Primary CTA */}
            <button
              type="submit"
              disabled={!isUnlocked}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] disabled:bg-[#E7CFD6] disabled:text-[#927068] disabled:shadow-none disabled:cursor-not-allowed rounded-2xl transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
            >
              <span>Tiếp tục chọn đồ</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </aside>
      </div>
    </main>
  );
}
