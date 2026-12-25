import { Clock, Eye, Lock, MessageCircle, PackageSearch, ShieldCheck } from 'lucide-react';
import { BURI_LOGO_IMAGE } from '../data/catalog';
import type { StoreSchedule, StoreScheduleStatus } from '../types/order';
import { formatUnreadBadge } from '../utils/chatLogic';
import { DEFAULT_CLOSED_MESSAGE, formatCloseTimeVi } from '../utils/orderLogic';

interface ClosedStoreScreenProps {
  schedule: StoreSchedule;
  status: StoreScheduleStatus;
  isAdmin: boolean;
  chatUnreadCount?: number;
  onOpenOrderTracking: () => void;
  onOpenChat: () => void;
  onOpenAdminSettings: () => void;
  onToggleAdminPreview: () => void;
}

export function ClosedStoreScreen({
  schedule,
  status,
  isAdmin,
  chatUnreadCount = 0,
  onOpenOrderTracking,
  onOpenChat,
  onOpenAdminSettings,
  onToggleAdminPreview,
}: ClosedStoreScreenProps) {
  const closedAtLabel =
    status.reason === 'expired' && schedule.closeAtMs > 0
      ? formatCloseTimeVi(schedule.closeAtMs)
      : '';
  const unreadBadge = formatUnreadBadge(chatUnreadCount);

  return (
    <main className="w-full max-w-xl mx-auto px-3 sm:px-6 py-8 sm:py-16">
      <section
        aria-label="Thông báo đóng đợt order"
        data-testid="closed-store-screen"
        className="bg-white border-2 border-[#F5CBD8] shadow-[0_6px_0_#FCE3EB] rounded-3xl p-5 sm:p-8 text-center space-y-5"
      >
        <div className="mx-auto w-20 h-20 sm:w-24 sm:h-24 rounded-full p-1 bg-white ring-2 ring-[#F89BB4] shadow-[0_3px_0_#F7C5D4]">
          <img
            src={BURI_LOGO_IMAGE}
            alt="Linh vật Buri Tabadi"
            referrerPolicy="no-referrer"
            className="w-full h-full rounded-full object-cover bg-[#FFE9F0]"
          />
        </div>

        <div className="space-y-2">
          <p className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#D43F6B]">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {status.reason === 'expired'
                ? 'Hết thời gian nhận đơn'
                : 'Đợt order hiện đang đóng'}
            </span>
          </p>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#3B2118] [text-wrap:balance]">
            Đợt order {schedule.batchLabel} đã đóng
          </h1>

          {closedAtLabel && (
            <p className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold text-[#7A554A] tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#D43F6B] shrink-0" aria-hidden="true" />
              <span>Đã tự động đóng lúc {closedAtLabel}</span>
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-[#FFF8FA] border border-dashed border-[#F5CBD8] px-4 py-4 text-sm text-[#5C3B31] leading-relaxed whitespace-pre-line">
          {schedule.closedMessage?.trim() || DEFAULT_CLOSED_MESSAGE}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onOpenOrderTracking}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-[#D43F6B] bg-[#FFEFF4] hover:bg-[#FFE0EA] border-2 border-[#F5C5D4] rounded-2xl transition-colors cursor-pointer"
          >
            <PackageSearch className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Theo dõi đơn (Tab 5)</span>
          </button>
          <button
            type="button"
            onClick={onOpenChat}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-[#5C3B31] bg-white hover:bg-[#FFF8FA] border-2 border-[#F5C5D4] rounded-2xl transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 text-[#D43F6B] shrink-0" aria-hidden="true" />
            <span>Chat cùng mọi người</span>
            {unreadBadge && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#D43F6B] text-white font-mono tabular-nums text-[10px] font-extrabold inline-flex items-center justify-center leading-none">
                {unreadBadge}
              </span>
            )}
          </button>
        </div>

        {isAdmin && (
          <div className="pt-2 border-t border-dashed border-[#F5CBD8]">
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#18804E] inline-flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Bạn đang đăng nhập với quyền Admin</span>
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenAdminSettings}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] rounded-2xl transition-all cursor-pointer"
                >
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  <span>Mở lại web / Hẹn giờ mới</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleAdminPreview}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-[#5C3B31] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] rounded-2xl transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-[#D43F6B]" aria-hidden="true" />
                  <span>Xem trước web</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
