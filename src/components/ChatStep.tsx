import { ArrowLeft, MessageCircle } from 'lucide-react';
import { ChatPanel } from './ChatPanel';
import type { ChatMessage, ChatReplyTarget } from '../types/order';

interface ChatStepProps {
  messages: ChatMessage[];
  loading: boolean;
  syncError: string | null;
  isPermissionDenied: boolean;
  senderId: string;
  senderName: string;
  suggestedName?: string;
  isStoreClosed: boolean;
  isAdmin: boolean;
  isGoogleAdmin: boolean;
  onChangeSenderName: (name: string) => void;
  onSendMessage: (params: {
    senderName: string;
    text: string;
    replyTo: ChatReplyTarget | null;
  }) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onBack: () => void;
  onNotify: (message: string) => void;
}

export function ChatStep({
  messages,
  loading,
  syncError,
  isPermissionDenied,
  senderId,
  senderName,
  suggestedName,
  isStoreClosed,
  isAdmin,
  isGoogleAdmin,
  onChangeSenderName,
  onSendMessage,
  onDeleteMessage,
  onBack,
  onNotify,
}: ChatStepProps) {
  return (
    <main className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-3.5 sm:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#FFEFF4] border-2 border-[#F5CBD8] text-[#D43F6B] flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#3B2118] leading-tight">
              Chat cùng mọi người
            </h1>
            <p className="text-xs sm:text-sm text-[#7A554A]">
              Nhắn tin real-time, hỏi mẫu squishy & trao đổi cùng Buri Tabadi
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white hover:bg-[#FFEFF4] border border-[#F5C5D4] text-xs sm:text-sm font-bold text-[#5C3B31] inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-[#D43F6B]" aria-hidden="true" />
          <span>{isStoreClosed ? 'Theo dõi đơn' : 'Quay lại đặt hàng'}</span>
        </button>
      </div>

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
        onChangeSenderName={onChangeSenderName}
        onSendMessage={onSendMessage}
        onDeleteMessage={onDeleteMessage}
        onNotify={onNotify}
      />
    </main>
  );
}
