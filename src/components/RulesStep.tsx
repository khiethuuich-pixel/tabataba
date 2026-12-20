import { useState, type ReactNode } from 'react';
import { ArrowRight, Check, Eye, Lock, ShieldCheck } from 'lucide-react';
import { BURI_LOGO_IMAGE, HOMIE_EXAMPLE_IMAGE_1, HOMIE_EXAMPLE_IMAGE_2 } from '../data/catalog';
import type { RulePage } from '../types/order';
import {
  canNavigateToRulePage,
  canUnlockAgreement,
  countCoreRulesRead,
  groupRuleParts,
} from '../utils/orderLogic';

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(==[^=]+==|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('==') && part.endsWith('==') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#C8235A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#3B2118]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function renderFormattedText(text: string): ReactNode {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2">
      {lines.map((line, idx) => {
        if (line.startsWith('- ')) {
          return (
            <p key={idx} className="text-sm leading-relaxed text-[#5C3B31] pl-4 relative">
              <span
                aria-hidden="true"
                className="absolute left-0 top-[0.55em] w-1.5 h-1.5 rounded-full bg-[#E85B88]"
              />
              {renderInlineBold(line.slice(2))}
            </p>
          );
        }
        return (
          <p key={idx} className="text-sm leading-relaxed text-[#5C3B31]">
            {renderInlineBold(line)}
          </p>
        );
      })}
    </div>
  );
}

interface RulesStepProps {
  batchLabel: string;
  ruleDeck: RulePage[];
  ruleIndex: number;
  readRuleIndices: number[];
  readPartIds: string[];
  onSelectRulePage: (index: number) => void;
  onToggleRulePart: (pageIndex: number, partId: string, checked: boolean) => void;
  onAdvanceFromRulePage: () => void;
  onProceedToInfo: () => void;
}

export function RulesStep({
  batchLabel,
  ruleDeck,
  ruleIndex,
  readRuleIndices,
  readPartIds,
  onSelectRulePage,
  onToggleRulePart,
  onAdvanceFromRulePage,
  onProceedToInfo,
}: RulesStepProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const activeRule = ruleDeck[ruleIndex] ?? ruleDeck[0];
  const activeParts = groupRuleParts(activeRule);
  const coreReadCount = countCoreRulesRead(readRuleIndices);
  const isUnlocked = canUnlockAgreement(readRuleIndices);
  const readSet = new Set(readRuleIndices);
  const readPartSet = new Set(readPartIds);
  const readPartsOnPageCount = activeParts.filter((part) => readPartSet.has(part.id)).length;
  const isCurrentPageComplete = activeParts.length > 0 && readPartsOnPageCount === activeParts.length;
  const hasNextRulePage = ruleIndex < ruleDeck.length - 1;

  return (
    <main className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-9 space-y-5 sm:space-y-6">
      {/* Brand Mascot Welcome Banner */}
      <div className="rounded-3xl bg-[#FFEFF4] border-2 border-dashed border-[#F79AB3] p-4 sm:p-6 flex flex-col sm:flex-row items-center sm:items-center text-center sm:text-left gap-3.5 sm:gap-5">
        <div className="shrink-0 rounded-full p-1 bg-white ring-2 ring-[#F89BB4] shadow-[0_3px_0_#F7C5D4]">
          <img
            src={BURI_LOGO_IMAGE}
            alt="Linh vật Buri Tabadi"
            referrerPolicy="no-referrer"
            className="w-16 h-16 sm:w-24 sm:h-24 rounded-full object-cover bg-[#FFE9F0]"
          />
        </div>
        <div className="min-w-0 max-w-2xl">
          <p className="text-xs sm:text-sm font-bold text-[#D43F6B] flex items-center justify-center sm:justify-start flex-wrap gap-1.5 sm:gap-2">
            <span>@BuriTabadi</span>
            <span aria-hidden="true" className="text-[#C79BA8]">·</span>
            <span className="text-[#5C3B31]">Đợt mở order {batchLabel}</span>
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-4xl font-bold tracking-tight uppercase text-[#9E1F4E] [text-wrap:balance]">
            LƯU Ý TRƯỚC KHI ĐẶT ORDER
          </h1>
          <p className="mt-1.5 text-xs sm:text-[15px] leading-relaxed text-[#5C3B31]">
            Các cục dàng đọc thật kỹ các lưu ý giúp Buri nhaaa.
            <br />
            Cần phải tích xác nhận <strong className="text-[#D43F6B]">&ldquo;Đã đọc&rdquo;</strong> ở từng phần trong mỗi trang rồi mới qua trang tiếp được nhen.
          </p>
        </div>
      </div>

      {/* Sequential Rules Deck */}
      <section aria-label="Bộ thẻ lưu ý tuần tự" className="space-y-4">
        {/* Segmented Page Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div
            role="tablist"
            aria-label="Các trang lưu ý"
            className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 sm:p-1.5 bg-[#FFEBF1] border border-[#F6CBD8] rounded-2xl w-full sm:w-auto"
          >
            {ruleDeck.map((page) => {
              const active = page.index === ruleIndex;
              const ticked = readSet.has(page.index);
              const unlockedTab = canNavigateToRulePage(page.index, readRuleIndices);
              return (
                <button
                  key={page.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-disabled={!unlockedTab && !active ? true : undefined}
                  onClick={() => onSelectRulePage(page.index)}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#D43F6B] ${
                    active
                      ? 'bg-white text-[#D43F6B] shadow-xs ring-1 ring-[#F5C5D4]'
                      : unlockedTab
                        ? 'text-[#6A483E] hover:text-[#3B2118]'
                        : 'text-[#B89B94] hover:text-[#8B6A62]'
                  }`}
                >
                  {ticked ? (
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#18804E]' : 'text-[#18804E]/80'}`}
                      aria-hidden="true"
                    />
                  ) : !unlockedTab && !active ? (
                    <Lock className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
                  ) : null}
                  <span>{page.tabLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="text-xs sm:text-sm font-semibold text-[#7A554A] tabular-nums whitespace-nowrap text-right sm:text-left">
            Đã đọc đủ: <strong className="text-[#3B2118]">{coreReadCount}/3 trang</strong>
          </div>
        </div>

        {/* Active Rule Card */}
        <article
          key={activeRule.id}
          className="[overflow-anchor:none] bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-4 sm:p-8"
        >
          <div className="pb-4 sm:pb-5 border-b border-dashed border-[#F5CBD8] flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#D43F6B] tabular-nums">{activeRule.pagerLabel}</p>
              <h2 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-[#9E1F4E] tracking-tight">
                {activeRule.title}
              </h2>
              {activeRule.subtitle && (
                <p className="mt-1 text-xs sm:text-sm text-[#7A554A]">{activeRule.subtitle}</p>
              )}
            </div>
            <p className="text-xs font-bold text-[#7A554A] tabular-nums">
              Trang này:{' '}
              <span className={isCurrentPageComplete ? 'text-[#18804E]' : 'text-[#D43F6B]'}>
                {readPartsOnPageCount}/{activeParts.length} phần
              </span>
            </p>
          </div>

          {/* Per-Part Rule Cards — Each part requires its own "Đã đọc" confirmation */}
          <div className="mt-5 space-y-5">
            {activeParts.map((part, partIdx) => {
              const partChecked = readPartSet.has(part.id);
              const showAppendixInside = Boolean(activeRule.isAppendix) && partIdx === activeParts.length - 1;

              return (
                <div
                  key={part.id}
                  data-testid={`rule-part-card-${part.id}`}
                  className={`rounded-2xl border-2 p-3.5 sm:p-6 space-y-3.5 sm:space-y-4 transition-colors ${
                    partChecked
                      ? 'border-[#BFE6D0] bg-[#FAFFFC]'
                      : 'border-[#F5CBD8] bg-[#FFFBFD]'
                  }`}
                >
                  {part.title && (
                    <div className="pb-3 border-b border-dashed border-[#F5CBD8]">
                      <h3 className="font-display text-lg sm:text-xl font-bold text-[#C82E61]">
                        {part.title}
                      </h3>
                      {part.note && (
                        <p className="mt-0.5 text-xs sm:text-sm font-semibold text-[#7A554A]">
                          {part.note}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="space-y-4">
                    {part.entries.map((item, idx) =>
                      item.isCalloutBox ? (
                        <div
                          key={`${item.heading}-${idx}`}
                          className="rounded-2xl border-2 border-[#E85B88] bg-[#FFF0F5] px-4 sm:px-5 py-3.5 sm:py-4 space-y-1"
                        >
                          {item.heading && (
                            <h4 className="text-base sm:text-[17px] font-bold text-[#D43F6B]">
                              {item.heading}
                            </h4>
                          )}
                          <p className="text-base sm:text-[17px] font-bold leading-snug text-[#B02458]">
                            {renderInlineBold(item.text)}
                          </p>
                        </div>
                      ) : (
                        <div key={`${item.heading}-${idx}`} className="space-y-1.5">
                          {item.heading && (
                            <h4 className="text-[15px] sm:text-base font-bold text-[#D43F6B]">
                              {item.heading}
                            </h4>
                          )}
                          {renderFormattedText(item.text)}
                          {item.highlightNote && (
                            <p className="mt-3 text-sm sm:text-base font-bold leading-snug text-[#B02458] bg-[#FFF0F5] border border-[#F4A6BE] px-4 py-3 rounded-2xl">
                              {item.highlightNote}
                            </p>
                          )}
                        </div>
                      )
                    )}
                  </div>

                  {/* Appendix Interactive Two-Angle Comparison (Attached to final part of Trang 3) */}
                  {showAppendixInside && (
                    <div className="pt-4 border-t border-dashed border-[#F5CBD8]">
                      <div className="mb-3">
                        <span className="text-sm font-bold text-[#D43F6B] inline-flex items-center gap-1.5">
                          <Eye className="w-4 h-4 text-[#D43F6B]" aria-hidden="true" />
                          Minh họa thực tế cho taba chất lỏng (Homie chất sữa chua mua mới)
                        </span>
                      </div>

                      {!imgFailed ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <figure className="rounded-2xl overflow-hidden bg-[#FFF0F4] border border-[#F5CBD8]">
                            <div className="relative overflow-hidden aspect-square">
                              <img
                                src={HOMIE_EXAMPLE_IMAGE_1}
                                alt="Hình 1 minh họa mẫu Homie chất sữa chua mua mới bị cấn nứt do vận chuyển"
                                referrerPolicy="no-referrer"
                                onError={() => setImgFailed(true)}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <figcaption className="px-3.5 py-2 text-xs font-bold text-[#5C3B31] bg-[#FFF8FA] border-t border-[#F5CBD8]">
                              Hình 1
                            </figcaption>
                          </figure>

                          <figure className="rounded-2xl overflow-hidden bg-[#FFF0F4] border border-[#F5CBD8]">
                            <div className="relative overflow-hidden aspect-square">
                              <img
                                src={HOMIE_EXAMPLE_IMAGE_2}
                                alt="Hình 2 góc khác minh họa mẫu Homie chất sữa chua bị cấn nứt do vận chuyển"
                                referrerPolicy="no-referrer"
                                onError={() => setImgFailed(true)}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <figcaption className="px-3.5 py-2 text-xs font-bold text-[#5C3B31] bg-[#FFF8FA] border-t border-[#F5CBD8]">
                              Hình 2
                            </figcaption>
                          </figure>
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-[#FFF0F4] border border-[#F5CBD8] p-6 text-center text-[#7A554A]">
                          <p className="text-sm font-bold text-[#3B2118]">Minh họa mẫu Homie chất sữa chua</p>
                          <p className="text-xs mt-1 max-w-sm mx-auto">
                            Chất sữa chua và kem mềm lỏng có độ chảy cao nên dễ xuất hiện vết hằn nén nhẹ khi vận chuyển đường dài.
                          </p>
                        </div>
                      )}

                      <p className="mt-3 text-xs sm:text-sm text-[#5C3B31] leading-relaxed">
                        Cục Homie này chất sữa chua, Buri mua mới mà do vận chuyển nên về tay nó bị cấn nứt như này. Đây là hình tham khảo để cục dàng cân nhắc, không phải lúc nào cũng sẽ 100% bị như này nha. Buri sẽ luôn nhờ hãng đóng gói kĩ hết mức có thể.
                      </p>
                    </div>
                  )}

                  {/* Per-Part "Đã đọc phần này" Tick Control */}
                  <div className="pt-3 border-t border-dashed border-[#F5CBD8]">
                    <label
                      className={`min-h-[48px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border-2 active:scale-[0.99] transition-all cursor-pointer ${
                        partChecked
                          ? 'bg-[#EEF9F3] border-[#A8DFBF] text-[#145C39]'
                          : 'bg-white border-[#F3D2DC] hover:border-[#F47A9A] text-[#3B2118]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          data-testid={`rule-part-check-${part.id}`}
                          checked={partChecked}
                          onChange={(e) => {
                            e.currentTarget.blur();
                            onToggleRulePart(activeRule.index, part.id, e.target.checked);
                          }}
                          className="h-5 w-5 accent-[#D43F6B] rounded-md cursor-pointer shrink-0"
                        />
                        <span className="text-xs sm:text-sm font-bold">
                          Đã đọc phần này
                        </span>
                      </span>

                      {partChecked && (
                        <Check className="w-4 h-4 text-[#18804E] shrink-0" aria-hidden="true" />
                      )}
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Page Completion Bar -> Advance to Next Rule Page or Customer Info */}
          <div className="mt-5 pt-5 border-t border-dashed border-[#F5CBD8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm">
              {isCurrentPageComplete ? (
                <p className="font-bold text-[#145C39] inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#18804E] shrink-0" aria-hidden="true" />
                  <span>
                    Đã tích đọc đủ {readPartsOnPageCount}/{activeParts.length} phần ở {activeRule.tabLabel}!
                  </span>
                </p>
              ) : (
                <p className="text-[#5C3B31]">
                  Vui lòng tích <strong className="text-[#D43F6B]">&ldquo;Đã đọc phần này&rdquo;</strong> cho đủ{' '}
                  <strong className="text-[#3B2118]">
                    {readPartsOnPageCount}/{activeParts.length} phần
                  </strong>{' '}
                  phía trên để tiếp tục nha.
                </p>
              )}
            </div>

            <button
              type="button"
              data-testid="rule-page-next-btn"
              disabled={!isCurrentPageComplete}
              onClick={onAdvanceFromRulePage}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] active:scale-[0.99] disabled:bg-[#E7CFD6] disabled:text-[#927068] disabled:shadow-none disabled:cursor-not-allowed rounded-2xl transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
            >
              <span>
                {hasNextRulePage ? 'Sang trang tiếp theo' : 'Sang trang điền thông tin'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Bottom Gate Strip -> Proceed to Dedicated Customer Info Page */}
        <div
          className={`rounded-3xl p-4 sm:p-6 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 transition-colors ${
            isUnlocked
              ? 'bg-[#EEF9F3] border-[#BFE6D0]'
              : 'bg-white border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB]'
          }`}
        >
          <div className="flex items-start gap-3">
            {isUnlocked ? (
              <ShieldCheck className="w-5 h-5 text-[#18804E] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Lock className="w-5 h-5 text-[#B57B22] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="text-xs sm:text-sm">
              {isUnlocked ? (
                <p className="text-[#145C39]">
                  <strong className="font-bold">Cảm ơn bạn đã đọc đủ 3/3 trang lưu ý!</strong> Giờ bạn bấm nút bên cạnh để sang trang điền thông tin nha.
                </p>
              ) : (
                <p className="text-[#5C3B31]">
                  <strong className="font-bold text-[#3B2118]">Chưa mở khóa điền thông tin ({coreReadCount}/3 trang).</strong> Bạn nhớ tích <strong>Đã đọc</strong> đủ từng phần ở cả Trang 1/3, Trang 2/3 và Trang 3/3 nha.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={!isUnlocked}
            onClick={onProceedToInfo}
            className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] active:scale-[0.99] disabled:bg-[#E7CFD6] disabled:text-[#927068] disabled:shadow-none disabled:cursor-not-allowed rounded-2xl transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
          >
            <span>Điền thông tin</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </main>
  );
}
