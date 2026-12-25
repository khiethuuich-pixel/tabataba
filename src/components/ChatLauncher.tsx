import { useEffect } from 'react';
import { Maximize2, MessageCircle, X } from 'lucide-react';
import { ChatPanel } from './ChatPanel';
import type { ChatMessage, ChatReplyTarget } from '../types/order';
import { formatUnreadBadge } from '../utils/chatLogic';

interface ChatLauncherProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onExpandToTab: () => void;
  unreadCount: number;
  liftAboveCartBar: boolean;
  messages: ChatMessage[];
  loading: boolean;
  syncError: string | null;
  isPermissionDenied: boolean;
  senderId: string;
  senderName: string;
  suggestedName?: string;
  isAdmin: boolean;
  isGoogleAdmin: boolean;
  onChangeSenderName: (name: string) => void;
  onSendMessage: (params: {
    senderName: string;
    text: string;
    replyTo: ChatReplyTarget | null;
  }) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onNotify: (message: string) => void;
}

export function ChatLauncher({
  open,
  onOpen,
  onClose,
  onExpandToTab,
  unreadCount,
  liftAboveCartBar,
  messages,
  loading,
  syncError,
  isPermissionDenied,
  senderId,
  senderName,
  suggestedName,
  isAdmin,
  isGoogleAdmin,
  onChangeSenderName,
  onSendMessage,
  onDeleteMessage,
  onNotify,
}: ChatLauncherProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const badge = formatUnreadBadge(unreadCount);

  return (
    <>
      {!open && (
        <button
          type="button"
          data-testid="chat-floating-btn"
          onClick={onOpen}
          aria-label={badge ? `Mở chat cộng đồng (${badge} tin mới)` : 'Mở chat cộng đồng'}
          className={`fixed right-3 sm:right-6 z-30 min-w-[48px] h-12 px-3 sm:px-4 rounded-full bg-[#D43F6B] hover:bg-[#BE315B] active:translate-y-[1px] text-white border-2 border-white shadow-[0_4px_0_#9E2448,0_10px_24px_rgba(212,63,107,0.28)] inline-flex items-center justify-center gap-2 font-bold text-sm transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B] ${
            liftAboveCartBar ? 'bottom-20' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Chat</span>
          {badge && (
            <span
              data-testid="chat-floating-unread"
              className="absolute -top-1.5 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-[#3B2118] text-white text-[10.5px] font-extrabold font-mono tabular-nums flex items-center justify-center ring-2 ring-white"
            >
              {badge}
            </span>
          )}
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-40 flex items-end sm:items-end sm:justify-end bg-[#3B2118]/35 backdrop-blur-[1px] p-0 sm:p-5"
          onClick={onClose}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Khung chat cộng đồng"
            data-testid="chat-drawer"
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full sm:w-[400px] h-[82dvh] sm:h-[580px] max-h-[88dvh] bg-white rounded-t-3xl sm:rounded-3xl border-2 border-[#F5CBD8] shadow-[0_12px_40px_rgba(59,33,24,0.22)] flex flex-col overflow-hidden"
          >
            <div className="shrink-0 h-13 px-4 bg-[#D43F6B] text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MessageCircle className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-base font-bold truncate">
                  Chat cùng mọi người
                </h2>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-testid="chat-expand-tab-btn"
                  onClick={onExpandToTab}
                  aria-label="Mở toàn màn hình (Tab 6)"
                  title="Mở Tab 6 toàn màn hình"
                  className="w-9 h-9 rounded-full hover:bg-white/20 inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Maximize2 className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng khung chat"
                  className="w-9 h-9 rounded-full hover:bg-white/20 inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0">
              <ChatPanel
                messages={messages}
                loading={loading}
                syncError={syncError}
                isPermissionDenied={isPermissionDenied}
                senderId={senderId}
                senderName={senderName}
                suggestedName={suggestedName}
                isAdmin={isAdmin}
                isGoogleAdmin={isGoogleAdmin}
                compact
                onChangeSenderName={onChangeSenderName}
                onSendMessage={onSendMessage}
                onDeleteMessage={onDeleteMessage}
                onNotify={onNotify}
              />
            </div>
          </section>
        </div>
      )}
    </>
  );
}
