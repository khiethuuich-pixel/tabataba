import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Check,
  Edit3,
  Loader2,
  MessageCircle,
  Reply,
  Send,
  ShieldCheck,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import type { ChatMessage, ChatReplyTarget } from '../types/order';
import {
  CHAT_NAME_MAX_LEN,
  CHAT_QUICK_EMOJIS,
  CHAT_SEND_COOLDOWN_MS,
  CHAT_TEXT_MAX_LEN,
  buildReplySnippet,
  formatChatDateDividerVi,
  formatChatTimeVi,
  getChatDateKey,
  getSenderAvatarStyle,
  normalizeChatName,
  validateChatDraft,
} from '../utils/chatLogic';

interface ChatPanelProps {
  messages: ChatMessage[];
  loading: boolean;
  syncError: string | null;
  isPermissionDenied: boolean;
  senderId: string;
  senderName: string;
  suggestedName?: string;
  isAdmin: boolean;
  isGoogleAdmin: boolean;
  compact?: boolean;
  onChangeSenderName: (name: string) => void;
  onSendMessage: (params: {
    senderName: string;
    text: string;
    replyTo: ChatReplyTarget | null;
  }) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onNotify: (message: string) => void;
}

export function ChatPanel({
  messages,
  loading,
  syncError,
  isPermissionDenied,
  senderId,
  senderName,
  suggestedName = '',
  isAdmin,
  isGoogleAdmin,
  compact = false,
  onChangeSenderName,
  onSendMessage,
  onDeleteMessage,
  onNotify,
}: ChatPanelProps) {
  const [nameDraft, setNameDraft] = useState(senderName || normalizeChatName(suggestedName));
  const [editingName, setEditingName] = useState(!senderName);
  const [textDraft, setTextDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatReplyTarget | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [lastSentAtMs, setLastSentAtMs] = useState(0);
  const [cooldownActive, setCooldownActive] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isNearBottomRef = useRef(true);
  const prevCountRef = useRef(0);

  useEffect(() => {
    if (lastSentAtMs <= 0) return;
    const waitMs = CHAT_SEND_COOLDOWN_MS - (Date.now() - lastSentAtMs);
    if (waitMs <= 0) {
      setCooldownActive(false);
      return;
    }
    setCooldownActive(true);
    const id = window.setTimeout(() => setCooldownActive(false), waitMs);
    return () => window.clearTimeout(id);
  }, [lastSentAtMs]);

  // Sync suggested name when user hasn't picked a custom nickname yet
  useEffect(() => {
    if (!senderName && !nameDraft.trim() && suggestedName.trim()) {
      setNameDraft(normalizeChatName(suggestedName));
    }
  }, [senderName, nameDraft, suggestedName]);

  useEffect(() => {
    if (senderName && !editingName) {
      setNameDraft(senderName);
    }
  }, [senderName, editingName]);

  const scrollToBottom = (smooth = true) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    isNearBottomRef.current = true;
    setShowScrollDown(false);
  };

  useEffect(() => {
    const prevCount = prevCountRef.current;
    prevCountRef.current = messages.length;
    if (messages.length === 0) return;

    if (prevCount === 0) {
      // Initial load: jump right to latest messages
      window.requestAnimationFrame(() => scrollToBottom(false));
      return;
    }

    const latest = messages[messages.length - 1];
    if (latest?.senderId === senderId || isNearBottomRef.current) {
      window.requestAnimationFrame(() => scrollToBottom(true));
    } else if (messages.length > prevCount) {
      setShowScrollDown(true);
    }
  }, [messages, senderId]);

  const handleListScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 96;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setShowScrollDown(false);
    }
  };

  const uniqueParticipants = useMemo(() => {
    const ids = new Set(messages.map((m) => m.senderId));
    return ids.size;
  }, [messages]);

  const handleSaveNickname = () => {
    const normalized = normalizeChatName(nameDraft);
    if (!normalized) {
      setSendError('Bạn nhập tên hiển thị ngắn trước khi vào chat nha.');
      return;
    }
    onChangeSenderName(normalized);
    setNameDraft(normalized);
    setEditingName(false);
    setSendError(null);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleSubmit = async () => {
    if (sending) return;
    const effectiveName = editingName ? nameDraft : senderName || nameDraft;
    const nowMs = Date.now();
    const check = validateChatDraft({
      senderName: effectiveName,
      text: textDraft,
      nowMs,
      lastSentAtMs,
    });
    if (!check.ok) {
      setSendError(check.error);
      if (!normalizeChatName(effectiveName)) {
        setEditingName(true);
      }
      return;
    }

    setSending(true);
    setSendError(null);
    try {
      if (check.senderName !== senderName) {
        onChangeSenderName(check.senderName);
      }
      setEditingName(false);
      await onSendMessage({
        senderName: check.senderName,
        text: check.text,
        replyTo,
      });
      setTextDraft('');
      setReplyTo(null);
      setEmojiOpen(false);
      setLastSentAtMs(Date.now());
      window.requestAnimationFrame(() => {
        scrollToBottom(true);
        textareaRef.current?.focus();
      });
    } catch (err) {
      setSendError(
        err instanceof Error
          ? err.message
          : 'Không thể gửi tin nhắn lúc này. Bạn thử lại nha.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (messageId: string) => {
    if (deletingId) return;
    setDeletingId(messageId);
    try {
      await onDeleteMessage(messageId);
      setConfirmDeleteId(null);
      onNotify('Đã xóa tin nhắn.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa tin nhắn lúc này.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleAppendEmoji = (emoji: string) => {
    setTextDraft((prev) => `${prev}${emoji}`.slice(0, CHAT_TEXT_MAX_LEN));
    textareaRef.current?.focus();
  };

  return (
    <div
      className={`flex flex-col min-h-0 bg-white ${
        compact
          ? 'h-full'
          : 'border-2 border-[#F5CBD8] shadow-[0_6px_0_#FCE3EB] rounded-3xl overflow-hidden h-[calc(100dvh-14.5rem)] min-h-[460px] max-h-[760px]'
      }`}
    >
      {/* Top Nickname & Room Status Bar */}
      <div className="shrink-0 px-3.5 sm:px-4 py-2.5 bg-[#FFF8FA] border-b border-[#F5CBD8] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              isPermissionDenied || syncError ? 'bg-[#C96B16]' : 'bg-[#18804E]'
            }`}
          />
          <p className="text-xs sm:text-[13px] font-bold text-[#3B2118] truncate">
            {isPermissionDenied
              ? 'Chờ kích hoạt phòng chat'
              : syncError
                ? 'Đang kết nối lại...'
                : 'Phòng chat chung'}
          </p>
          {!isPermissionDenied && !syncError && messages.length > 0 && (
            <span className="text-[11px] font-semibold text-[#7A554A] shrink-0 tabular-nums">
              · {uniqueParticipants} người · {messages.length} tin
            </span>
          )}
        </div>

        {!editingName && senderName ? (
          <button
            type="button"
            data-testid="chat-edit-name-btn"
            onClick={() => {
              setNameDraft(senderName);
              setEditingName(true);
            }}
            className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-full bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] text-[11.5px] font-bold text-[#D43F6B] transition-colors cursor-pointer max-w-[220px]"
          >
            <span className="truncate text-[#5C3B31]">Tên: {senderName}</span>
            <Edit3 className="w-3 h-3 shrink-0" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Inline Nickname Editor */}
      {editingName && (
        <div className="shrink-0 px-3.5 sm:px-4 py-2.5 bg-[#FFEFF4] border-b border-[#F5C5D4]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveNickname();
            }}
            className="flex flex-col sm:flex-row sm:items-center gap-2"
          >
            <label
              htmlFor={compact ? 'chat-nickname-drawer' : 'chat-nickname-page'}
              className="text-xs font-bold text-[#5C3B31] shrink-0"
            >
              Tên hiển thị:
            </label>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <input
                id={compact ? 'chat-nickname-drawer' : 'chat-nickname-page'}
                data-testid="chat-nickname-input"
                type="text"
                value={nameDraft}
                maxLength={CHAT_NAME_MAX_LEN}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="VD: Minh Anh, Mèo Con..."
                className="flex-1 min-w-0 min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-[#F0B8C9] text-sm font-semibold text-[#3B2118] placeholder:text-[#B89B94] focus:outline-2 focus:outline-[#D43F6B]"
              />
              <button
                type="submit"
                data-testid="chat-save-name-btn"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#D43F6B] hover:bg-[#BE315B] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lưu</span>
              </button>
              {senderName && (
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(senderName);
                    setEditingName(false);
                  }}
                  aria-label="Hủy đổi tên"
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-white hover:bg-[#FFF8FA] border border-[#F0B8C9] text-[#7A554A] inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Subtle note for ID+Password Admins about Firestore moderation */}
      {isAdmin && !isGoogleAdmin && !isPermissionDenied && (
        <div className="shrink-0 px-3.5 sm:px-4 py-1.5 bg-[#FFF6E8] border-b border-[#F2DCB5] text-[11px] font-semibold text-[#8A5212]">
          Mẹo Admin: Đăng nhập thêm Google Admin trong phần Cài đặt để hiện huy hiệu Admin và nút xóa tin nhắn.
        </div>
      )}

      {/* Message List */}
      <div className="relative flex-1 min-h-0">
        <div
          ref={listRef}
          onScroll={handleListScroll}
          data-testid="chat-message-list"
          className="h-full overflow-y-auto px-3 sm:px-4 py-3.5 space-y-3 bg-[#FFFDFE]"
        >
          {isPermissionDenied ? (
            <div
              data-testid="chat-permission-banner"
              className="mx-auto my-6 max-w-md rounded-2xl bg-[#FFF6E8] border-2 border-[#F2D3A0] p-4 sm:p-5 text-center space-y-2.5"
            >
              <div className="w-11 h-11 mx-auto rounded-2xl bg-[#FFE8C2] text-[#A85C0B] flex items-center justify-center">
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-base font-bold text-[#3B2118]">
                Phòng chat cần cập nhật quyền Firestore
              </h3>
              <p className="text-xs sm:text-sm text-[#5C3B31] leading-relaxed">
                Tính năng chat đã sẵn sàng, nhưng Admin cần dán và <strong>Publish</strong> nội dung mới trong{' '}
                <code className="px-1.5 py-0.5 rounded bg-white border border-[#EBD2AA] text-[11px] font-mono">
                  firestore.rules
                </code>{' '}
                vào <strong>Firebase Console → Firestore Database → Rules</strong> 1 lần là mọi người chat real-time được ngay.
              </p>
            </div>
          ) : loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-[#7A554A] py-10">
              <Loader2 className="w-6 h-6 animate-spin text-[#D43F6B]" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-semibold">Đang tải tin nhắn...</p>
            </div>
          ) : syncError ? (
            <div className="mx-auto my-6 max-w-md rounded-2xl bg-[#FFEFF4] border border-[#F5C5D4] p-4 text-center space-y-1.5">
              <p className="text-sm font-bold text-[#D43F6B]">Chưa kết nối được phòng chat</p>
              <p className="text-xs text-[#5C3B31]">{syncError}</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-2.5 text-center py-10 px-4">
              <div className="w-14 h-14 rounded-3xl bg-[#FFEFF4] border-2 border-[#F5CBD8] text-[#D43F6B] flex items-center justify-center">
                <MessageCircle className="w-7 h-7" aria-hidden="true" />
              </div>
              <p className="font-display text-lg font-bold text-[#3B2118]">
                Chưa có tin nhắn nào
              </p>
              <p className="text-xs sm:text-sm text-[#7A554A] max-w-xs leading-relaxed">
                Gửi lời chào đầu tiên, hỏi mẫu squishy hoặc rủ mọi người gom đơn chung tại đây nhé!
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isOwn = msg.senderId === senderId;
              const prev = idx > 0 ? messages[idx - 1] : null;
              const showDateDivider =
                !prev || getChatDateKey(prev.createdAtMs) !== getChatDateKey(msg.createdAtMs);
              const isGroupedWithPrev =
                !showDateDivider &&
                prev &&
                prev.senderId === msg.senderId &&
                prev.senderName === msg.senderName &&
                msg.createdAtMs - prev.createdAtMs < 5 * 60 * 1000;
              const avatar = getSenderAvatarStyle(msg.senderId, msg.senderName);
              const timeLabel = msg.isPending ? 'Đang gửi…' : formatChatTimeVi(msg.createdAtMs);

              return (
                <div key={msg.messageId}>
                  {showDateDivider && (
                    <div className="flex items-center justify-center my-2">
                      <span className="px-3 py-1 rounded-full bg-[#FFF1F5] border border-[#F6D5DF] text-[11px] font-bold text-[#7A554A] tabular-nums">
                        {formatChatDateDividerVi(msg.createdAtMs)}
                      </span>
                    </div>
                  )}

                  <div
                    data-testid={`chat-msg-${isOwn ? 'own' : 'other'}`}
                    className={`flex items-end gap-2 ${isOwn ? 'justify-end' : 'justify-start'} ${
                      isGroupedWithPrev ? 'mt-1' : 'mt-2.5'
                    }`}
                  >
                    {/* Avatar for other participants */}
                    {!isOwn && (
                      <div className="w-8 shrink-0">
                        {!isGroupedWithPrev && (
                          <div
                            aria-hidden="true"
                            style={{ backgroundColor: avatar.bg, color: avatar.text }}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold ring-1 ring-black/5"
                          >
                            {avatar.initial}
                          </div>
                        )}
                      </div>
                    )}

                    <div className={`flex flex-col max-w-[82%] sm:max-w-[72%] ${isOwn ? 'items-end' : 'items-start'}`}>
                      {!isGroupedWithPrev && (
                        <div className={`flex items-center gap-1.5 mb-1 px-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
                          <span className="text-[11.5px] font-bold text-[#5C3B31]">
                            {isOwn ? `${msg.senderName} (Bạn)` : msg.senderName}
                          </span>
                          {msg.isAdmin && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#E6F5EE] border border-[#B5E2CB] text-[10px] font-extrabold text-[#187549]">
                              <ShieldCheck className="w-2.5 h-2.5" aria-hidden="true" />
                              Admin
                            </span>
                          )}
                        </div>
                      )}

                      <div className={`group flex items-end gap-1.5 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                        <div
                          className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap ${
                            isOwn
                              ? 'bg-[#D43F6B] text-white rounded-br-md shadow-[0_2px_0_#A82A50]'
                              : msg.isAdmin
                                ? 'bg-[#F0FAF5] text-[#263C32] border border-[#BDE5CF] rounded-bl-md'
                                : 'bg-[#FFF3F7] text-[#3B2118] border border-[#F5D0DC] rounded-bl-md'
                          } ${msg.isPending ? 'opacity-80' : ''}`}
                        >
                          {msg.replyToId && msg.replyToSnippet && (
                            <div
                              className={`mb-1.5 px-2.5 py-1.5 rounded-xl border-l-[3px] text-[11.5px] leading-snug ${
                                isOwn
                                  ? 'bg-white/15 border-white/75 text-white/95'
                                  : 'bg-white/85 border-[#F47A9A] text-[#5C3B31]'
                              }`}
                            >
                              <p className="font-bold truncate">{msg.replyToName || 'Tin nhắn'}</p>
                              <p className="line-clamp-2 opacity-90">{msg.replyToSnippet}</p>
                            </div>
                          )}
                          <p>{msg.text}</p>
                        </div>

                        {/* Message actions: reply + Google Admin delete */}
                        <div className="flex items-center gap-0.5 shrink-0 pb-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setReplyTo({
                                messageId: msg.messageId,
                                senderName: msg.senderName,
                                snippet: buildReplySnippet(msg.text),
                              });
                              textareaRef.current?.focus();
                            }}
                            aria-label={`Trả lời ${msg.senderName}`}
                            title="Trả lời"
                            className="w-7 h-7 rounded-full text-[#9B7A70] hover:text-[#D43F6B] hover:bg-[#FFEFF4] inline-flex items-center justify-center transition-colors cursor-pointer sm:opacity-60 sm:group-hover:opacity-100 focus-visible:opacity-100"
                          >
                            <Reply className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          {isGoogleAdmin &&
                            (confirmDeleteId === msg.messageId ? (
                              <div className="inline-flex items-center gap-1 bg-white border border-[#F5C5D4] rounded-full px-1.5 py-0.5 shadow-xs">
                                <button
                                  type="button"
                                  disabled={deletingId === msg.messageId}
                                  onClick={() => void handleDelete(msg.messageId)}
                                  className="text-[10.5px] font-bold text-[#C92A4C] hover:underline cursor-pointer disabled:opacity-50"
                                >
                                  {deletingId === msg.messageId ? '...' : 'Xóa'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  aria-label="Hủy xóa"
                                  className="text-[#7A554A] hover:text-[#3B2118] cursor-pointer"
                                >
                                  <X className="w-3 h-3" aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(msg.messageId)}
                                aria-label="Xóa tin nhắn"
                                title="Xóa tin nhắn (Admin)"
                                className="w-7 h-7 rounded-full text-[#B89B94] hover:text-[#C92A4C] hover:bg-[#FFE9EE] inline-flex items-center justify-center transition-colors cursor-pointer sm:opacity-50 sm:group-hover:opacity-100 focus-visible:opacity-100"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            ))}
                        </div>
                      </div>

                      <span className="mt-0.5 px-1 text-[10.5px] font-mono tabular-nums text-[#9E8077]">
                        {timeLabel}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Scroll-to-latest pill when reading older messages */}
        {showScrollDown && (
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-[#3B2118] text-white text-xs font-bold shadow-md inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#523025] transition-colors"
          >
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tin nhắn mới</span>
          </button>
        )}
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-[#F5CBD8] bg-[#FFF8FA] px-3 sm:px-4 py-2.5 space-y-2">
        {replyTo && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#F5C5D4] text-xs">
            <div className="min-w-0">
              <span className="font-bold text-[#D43F6B]">Trả lời {replyTo.senderName}: </span>
              <span className="text-[#5C3B31] truncate">{replyTo.snippet}</span>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              aria-label="Bỏ trả lời"
              className="w-6 h-6 rounded-full hover:bg-[#FFEFF4] text-[#7A554A] inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {emojiOpen && !isPermissionDenied && (
          <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 rounded-xl bg-white border border-[#F5CBD8]">
            {CHAT_QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleAppendEmoji(emoji)}
                className="w-9 h-9 rounded-lg hover:bg-[#FFEFF4] text-lg flex items-center justify-center cursor-pointer transition-transform active:scale-90"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {sendError && (
          <p role="alert" className="text-xs font-bold text-[#C92A4C] px-1">
            {sendError}
          </p>
        )}

        <div className="flex items-end gap-2">
          <button
            type="button"
            disabled={isPermissionDenied}
            onClick={() => setEmojiOpen((prev) => !prev)}
            aria-label="Chọn biểu tượng cảm xúc"
            aria-expanded={emojiOpen && !isPermissionDenied}
            className={`min-w-[44px] min-h-[44px] rounded-2xl border inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              emojiOpen && !isPermissionDenied
                ? 'bg-[#FFE0EA] border-[#F47A9A] text-[#D43F6B]'
                : 'bg-white border-[#F0C2D0] text-[#7A554A] hover:text-[#D43F6B] hover:bg-[#FFEFF4]'
            }`}
          >
            <Smile className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="flex-1 min-w-0 relative">
            <textarea
              ref={textareaRef}
              data-testid="chat-message-input"
              rows={1}
              value={textDraft}
              maxLength={CHAT_TEXT_MAX_LEN}
              disabled={isPermissionDenied}
              onChange={(e) => {
                setTextDraft(e.target.value);
                if (sendError) setSendError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder={
                isPermissionDenied ? 'Chờ kích hoạt chat...' : 'Nhập tin nhắn...'
              }
              className={`block w-full min-h-[44px] max-h-28 resize-none px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0C2D0] text-sm text-[#3B2118] placeholder:text-[#B89B94] placeholder:truncate focus:outline-2 focus:outline-[#D43F6B] disabled:opacity-60 leading-snug ${
                textDraft.length === 0 ? 'overflow-hidden' : ''
              }`}
            />
          </div>

          <button
            type="button"
            data-testid="chat-send-btn"
            disabled={sending || isPermissionDenied || !textDraft.trim()}
            onClick={() => void handleSubmit()}
            aria-label="Gửi tin nhắn"
            className="min-w-[48px] min-h-[44px] px-3.5 rounded-2xl bg-[#D43F6B] hover:bg-[#BE315B] active:translate-y-[1px] text-white shadow-[0_3px_0_#9E2448] inline-flex items-center justify-center gap-1.5 shrink-0 font-bold text-sm transition-all cursor-pointer disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{cooldownActive ? '...' : 'Gửi'}</span>
          </button>
        </div>

        {textDraft.length > 450 && (
          <p className="text-right text-[11px] font-mono tabular-nums text-[#7A554A] pr-1">
            {textDraft.length}/{CHAT_TEXT_MAX_LEN}
          </p>
        )}
      </div>
    </div>
  );
}
