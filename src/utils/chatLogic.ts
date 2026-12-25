import type { ChatMessage } from '../types/order';

export const CHAT_NAME_MAX_LEN = 40;
export const CHAT_TEXT_MAX_LEN = 600;
export const CHAT_REPLY_SNIPPET_MAX_LEN = 120;
export const CHAT_SENDER_ID_MAX_LEN = 64;
export const CHAT_MESSAGE_ID_MAX_LEN = 128;
export const CHAT_SEND_COOLDOWN_MS = 1500;
export const CHAT_QUERY_LIMIT = 80;

export const CHAT_QUICK_EMOJIS = ['😊', '🥰', '💕', '🎉', '✨', '🥺', '👍', '🔥', '💗', '😂'] as const;

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;

const AVATAR_PALETTE: ReadonlyArray<{ bg: string; text: string }> = [
  { bg: '#FFE4EC', text: '#C12B5B' },
  { bg: '#FFF0D9', text: '#A85C0B' },
  { bg: '#E6F5EE', text: '#187549' },
  { bg: '#E8F0FF', text: '#2452B3' },
  { bg: '#F2E8FF', text: '#6D35B8' },
  { bg: '#FFEAE3', text: '#B5401C' },
];

export function isValidChatId(id: unknown, maxLen: number = CHAT_MESSAGE_ID_MAX_LEN): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= maxLen && VALID_ID_RE.test(id);
}

export function createChatId(prefix: string = 'msg'): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'msg';
  const ts = Date.now().toString(36);
  let rand = '';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    rand = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  } else {
    rand = Math.random().toString(36).slice(2, 14);
  }
  return `${safePrefix}_${ts}_${rand}`.slice(0, CHAT_MESSAGE_ID_MAX_LEN);
}

export function normalizeChatName(raw: string): string {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHAT_NAME_MAX_LEN);
}

export function normalizeChatText(raw: string): string {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim()
    .slice(0, CHAT_TEXT_MAX_LEN);
}

export function buildReplySnippet(text: string): string {
  const compact = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (compact.length <= CHAT_REPLY_SNIPPET_MAX_LEN) {
    return compact;
  }
  return `${compact.slice(0, CHAT_REPLY_SNIPPET_MAX_LEN - 1)}…`;
}

export function validateChatDraft(params: {
  senderName: string;
  text: string;
  nowMs: number;
  lastSentAtMs: number;
}): { ok: true; senderName: string; text: string } | { ok: false; error: string } {
  const senderName = normalizeChatName(params.senderName);
  if (senderName.length < 1) {
    return { ok: false, error: 'Bạn nhập tên hiển thị trước khi gửi tin nhắn nha.' };
  }
  const rawTrimmed = String(params.text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (rawTrimmed.length < 1) {
    return { ok: false, error: 'Bạn chưa nhập nội dung tin nhắn.' };
  }
  if (rawTrimmed.length > CHAT_TEXT_MAX_LEN) {
    return { ok: false, error: `Tin nhắn tối đa ${CHAT_TEXT_MAX_LEN} ký tự nha.` };
  }
  if (params.lastSentAtMs > 0 && params.nowMs - params.lastSentAtMs < CHAT_SEND_COOLDOWN_MS) {
    return { ok: false, error: 'Bạn gửi chậm lại một chút nha (1–2 giây).' };
  }
  return { ok: true, senderName, text: rawTrimmed };
}

export function countUnreadChatMessages(
  messages: Pick<ChatMessage, 'createdAtMs' | 'senderId'>[],
  lastSeenMs: number,
  currentSenderId: string
): number {
  if (!Array.isArray(messages) || messages.length === 0) return 0;
  let count = 0;
  for (const msg of messages) {
    if (msg.senderId === currentSenderId) continue;
    if (msg.createdAtMs > lastSeenMs) {
      count += 1;
    }
  }
  return count;
}

export function formatUnreadBadge(count: number): string {
  if (count <= 0) return '';
  if (count > 99) return '99+';
  return String(count);
}

export function formatChatTimeVi(timestampMs: number): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return '';
  const d = new Date(timestampMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatChatDateDividerVi(timestampMs: number, nowMs: number = Date.now()): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return '';
  const d = new Date(timestampMs);
  const now = new Date(nowMs);
  const startOfMsg = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const startOfNow = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diffDays = Math.round((startOfNow - startOfMsg) / 86_400_000);
  if (diffDays === 0) return 'Hôm nay';
  if (diffDays === 1) return 'Hôm qua';
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mo}/${yyyy}`;
}

export function getChatDateKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getSenderAvatarStyle(
  senderId: string,
  senderName: string
): { bg: string; text: string; initial: string } {
  let hash = 0;
  for (let i = 0; i < senderId.length; i += 1) {
    hash = (hash * 31 + senderId.charCodeAt(i)) >>> 0;
  }
  const palette = AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
  const cleanName = normalizeChatName(senderName);
  const initial = cleanName ? Array.from(cleanName)[0].toUpperCase() : '?';
  return { ...palette, initial };
}

export function sortChatMessagesAsc(messages: ChatMessage[]): ChatMessage[] {
  return [...messages].sort((a, b) => {
    if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
    return a.messageId.localeCompare(b.messageId);
  });
}

export function detectChatPermissionError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  return (
    lower.includes('permission-denied') ||
    lower.includes('permission_denied') ||
    lower.includes('missing or insufficient permissions')
  );
}
