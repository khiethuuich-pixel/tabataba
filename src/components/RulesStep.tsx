import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, Lock, ShieldCheck } from 'lucide-react';
import { APPENDIX_LIQUID_IMAGE } from '../data/catalog';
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
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Editorial Intro */}
      <div className="mb-8 max-w-3xl">
        <p className="text-xs sm:text-sm text-[#665E58] flex items-center flex-wrap gap-2">
          <span>@BuriTabadi</span>
          <span aria-hidden="true">·</span>
          <span>Đợt mở order: {batchLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{totalCatalogCount} mẫu</span>
        </p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1F1B18] [text-wrap:balance]">
          Lưu ý nhỏ trước khi đặt order
        </h1>
        <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-[#5C544E]">
          Các cục dàng xem lướt qua 3 trang lưu ý (và Phụ lục minh họa chất lỏng) để hiểu rõ cách đặt order và đặc tính taba thủ công cùng Buri nha.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Sequential Rules Deck (7 columns) */}
        <section aria-label="Bộ thẻ lưu ý tuần tự" className="lg:col-span-7 space-y-5">
          {/* Segmented Page Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div
              role="tablist"
              aria-label="Các trang lưu ý"
              className="inline-flex items-center gap-1 p-1 bg-[#F2EEE9] rounded-xl overflow-x-auto max-w-full"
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
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#B83B5E] ${
                      active
                        ? 'bg-white text-[#1F1B18] shadow-xs'
                        : 'text-[#5C544E] hover:text-[#1F1B18]'
                    }`}
                  >
                    {visited && (
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#157F4D]' : 'text-[#157F4D]/80'}`}
                        aria-hidden="true"
                      />
                    )}
                    <span>{page.tabLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="text-xs font-medium text-[#5C544E] tabular-nums whitespace-nowrap">
              Tiến độ đọc: <strong className="text-[#1F1B18]">{coreReadCount}/3 trang chính</strong>
              {readSet.has(3) ? ' + Phụ lục' : ''}
            </div>
          </div>

          {/* Active Rule Card */}
          <article className="bg-white border border-[#EAE5DF] rounded-2xl p-6 sm:p-8">
            <div className="pb-5 border-b border-[#EFEBE6]">
              <p className="text-xs font-medium text-[#B83B5E] tabular-nums">{activeRule.pagerLabel}</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[#1F1B18]">
                {activeRule.title}
              </h2>
              <p className="mt-1.5 text-sm text-[#665E58]">{activeRule.subtitle}</p>
            </div>

            {/* Appendix Interactive Two-Angle Comparison */}
            {activeRule.isAppendix && (
              <div className="mt-6 pb-6 border-b border-[#EFEBE6]">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <span className="text-xs font-medium text-[#5C544E] inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-[#B83B5E]" aria-hidden="true" />
                    So sánh 2 góc mẫu Homie chất sữa chua (mua mới)
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 bg-[#F2EEE9] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setAngleMode('front')}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        angleMode === 'front'
                          ? 'bg-white text-[#1F1B18] shadow-xs'
                          : 'text-[#5C544E] hover:text-[#1F1B18]'
                      }`}
                    >
                      Góc 1 · Tổng thể túi
                    </button>
                    <button
                      type="button"
                      onClick={() => setAngleMode('closeup')}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        angleMode === 'closeup'
                          ? 'bg-white text-[#1F1B18] shadow-xs'
                          : 'text-[#5C544E] hover:text-[#1F1B18]'
                      }`}
                    >
                      Góc 2 · Cận viền mềm lỏng
                    </button>
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-xl bg-[#F4F1EC] aspect-[16/9]">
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
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#665E58]">
                      <p className="text-sm font-medium text-[#1F1B18]">Minh họa mẫu Homie chất sữa chua</p>
                      <p className="text-xs mt-1 max-w-sm">
                        Chất sữa chua và kem mềm lỏng có độ chảy cao nên dễ xuất hiện vết hằn nén nhẹ khi vận chuyển đường dài.
                      </p>
                    </div>
                  )}
                </div>

                <p className="mt-2.5 text-xs text-[#665E58]">
                  {angleMode === 'front'
                    ? 'Góc 1 (Tổng thể): Phần khối kem sữa chua bên trong túi có thể dẹt nhẹ và dàn theo dáng túi khi đi đường.'
                    : 'Góc 2 (Cận viền): Zoom vùng rìa cho thấy vết cấn nhẹ đặc trưng của dòng chất mềm siêu lỏng — không phải lỗi rách hỏng nặng.'}
                </p>
              </div>
            )}

            {/* Rule Entries */}
            <div className="divide-y divide-[#F0ECE7] mt-2">
              {activeRule.items.map((item) => (
                <div key={item.heading} className="py-4 first:pt-5 last:pb-1">
                  <h3 className="text-[15px] font-semibold text-[#1F1B18]">{item.heading}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#524B46]">{item.text}</p>
                </div>
              ))}
            </div>

            {/* Sequential Prev / Next Controls */}
            <div className="mt-6 pt-5 border-t border-[#EFEBE6] flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={ruleIndex === 0}
                onClick={() => onSelectRulePage(Math.max(0, ruleIndex - 1))}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#4F4742] bg-[#F4F1EC] hover:bg-[#EAE5DF] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Trang trước</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onSelectRulePage(ruleIndex < ruleDeck.length - 1 ? ruleIndex + 1 : 0)
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1F1B18] hover:bg-[#36302B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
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
            className="bg-white border border-[#EAE5DF] rounded-2xl p-6 sm:p-7 space-y-5"
          >
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1F1B18]">
                Thông tin của bạn nè
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#665E58]">
                Điền tên và kênh liên hệ để Buri tiện báo khi hàng về nha. Đơn sẽ được lưu lên Sheet sau khi bạn hoàn tất chuyển khoản ở bước cuối.
              </p>
            </div>

            {/* Reading Gate Status Notice */}
            <div
              className={`rounded-xl px-4 py-3 text-xs sm:text-sm flex items-start gap-2.5 border ${
                isUnlocked
                  ? 'bg-[#EEF8F2] border-[#C9E7D5] text-[#145C39]'
                  : 'bg-[#F8F5F0] border-[#E7E0D8] text-[#5C544E]'
              }`}
            >
              {isUnlocked ? (
                <ShieldCheck className="w-4 h-4 text-[#157F4D] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 text-[#8C7F76] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                {isUnlocked ? (
                  <span>
                    <strong className="font-semibold">Cảm ơn bạn đã xem đủ 3/3 trang lưu ý!</strong> Giờ bạn tick xác nhận rồi vào chọn mẫu thôi nè.
                  </span>
                ) : (
                  <span>
                    <strong className="font-semibold">Bạn xem thêm chút nữa nha ({coreReadCount}/3 trang).</strong> Lật hết Trang 1/3 → 2/3 → 3/3 ở bên trái là mở ngay ô xác nhận ạ.
                  </span>
                )}
              </div>
            </div>

            {/* Form Fields */}
            <div className="space-y-4">
              <div>
                <label htmlFor="customer-name" className="block text-xs font-semibold text-[#3B3430] mb-1.5">
                  Tên khách / Nickname (FB, IG, TikTok) <span className="text-[#B83B5E]">*</span>
                </label>
                <input
                  id="customer-name"
                  type="text"
                  required
                  value={customer.name}
                  onChange={(e) => handleCustomerField('name', e.target.value)}
                  placeholder="Ví dụ: hoatuongvy (Tường Vy)"
                  className={`w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border rounded-lg text-[#1F1B18] placeholder:text-[#A39A93] focus:outline-none focus:bg-white focus:border-[#B83B5E] transition-colors ${
                    errors.name ? 'border-[#B91C1C]' : 'border-[#E2DCD5]'
                  }`}
                />
                {errors.name && (
                  <p role="alert" className="mt-1.5 text-xs text-[#B91C1C]">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="customer-contact" className="block text-xs font-semibold text-[#3B3430] mb-1.5">
                  Số điện thoại / Zalo / Link FB <span className="text-[#B83B5E]">*</span>
                </label>
                <input
                  id="customer-contact"
                  type="text"
                  required
                  value={customer.contact}
                  onChange={(e) => handleCustomerField('contact', e.target.value)}
                  placeholder="Ví dụ: 0912345678 hoặc fb.com/username"
                  className={`w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border rounded-lg text-[#1F1B18] placeholder:text-[#A39A93] focus:outline-none focus:bg-white focus:border-[#B83B5E] transition-colors ${
                    errors.contact ? 'border-[#B91C1C]' : 'border-[#E2DCD5]'
                  }`}
                />
                {errors.contact && (
                  <p role="alert" className="mt-1.5 text-xs text-[#B91C1C]">
                    {errors.contact}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="customer-note" className="block text-xs font-semibold text-[#3B3430] mb-1.5">
                  Ghi chú thêm cho Buri (tuỳ chọn)
                </label>
                <textarea
                  id="customer-note"
                  rows={2}
                  value={customer.note}
                  onChange={(e) => handleCustomerField('note', e.target.value)}
                  placeholder="Ví dụ: Nhờ gói kèm túi thay nếu hãng có tặng..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border border-[#E2DCD5] rounded-lg text-[#1F1B18] placeholder:text-[#A39A93] focus:outline-none focus:bg-white focus:border-[#B83B5E] transition-colors resize-none"
                />
              </div>
            </div>

            {/* Agreement Checkbox */}
            <div className="pt-1">
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors ${
                  isUnlocked
                    ? agreedRules
                      ? 'bg-[#FDF5F7] border-[#E8C1CC] cursor-pointer'
                      : 'bg-[#FAF9F7] border-[#E2DCD5] hover:border-[#CFC7BE] cursor-pointer'
                    : 'bg-[#F6F4F1] border-[#EAE5DF] opacity-65 cursor-not-allowed'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!isUnlocked}
                  checked={isUnlocked && agreedRules}
                  onChange={(e) => onToggleAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#B83B5E] rounded cursor-pointer disabled:cursor-not-allowed shrink-0"
                />
                <span className="text-xs sm:text-sm leading-snug text-[#2D2724]">
                  Mình đã đọc kỹ 3 trang lưu ý của <strong>Buri Tabadi</strong> và đồng ý với cách đặt order của shop nha.
                </span>
              </label>

              {attemptedSubmit && isUnlocked && !agreedRules && (
                <p role="alert" className="mt-2 text-xs text-[#B91C1C]">
                  Bạn tick xác nhận đã đọc lưu ý giúp Buri trước khi sang chọn mẫu nha.
                </p>
              )}
            </div>

            {/* Primary CTA */}
            <button
              type="submit"
              disabled={!isUnlocked}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#B83B5E] hover:bg-[#9E2E4E] disabled:bg-[#D4CBC5] disabled:text-[#7D736C] disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83B5E]"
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
