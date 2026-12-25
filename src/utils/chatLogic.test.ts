import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReplySnippet,
  CHAT_SEND_COOLDOWN_MS,
  CHAT_TEXT_MAX_LEN,
  countUnreadChatMessages,
  createChatId,
  detectChatPermissionError,
  formatChatDateDividerVi,
  formatChatTimeVi,
  formatUnreadBadge,
  getSenderAvatarStyle,
  isValidChatId,
  normalizeChatName,
  sortChatMessagesAsc,
  validateChatDraft,
} from './chatLogic';

test('createChatId generates Firestore-safe IDs within bounds', () => {
  const msgId = createChatId('msg');
  const usrId = createChatId('usr');
  assert.ok(isValidChatId(msgId));
  assert.ok(isValidChatId(usrId, 64));
  assert.notEqual(msgId, createChatId('msg'));
  assert.equal(isValidChatId('../bad'), false);
  assert.equal(isValidChatId(''), false);
});

test('normalizeChatName and buildReplySnippet enforce whitespace and length rules', () => {
  assert.equal(normalizeChatName('  Minh\n\tAnh   '), 'Minh Anh');
  assert.equal(normalizeChatName('a'.repeat(60)).length, 40);
  assert.equal(buildReplySnippet('  hello\n   world  '), 'hello world');
  const longSnippet = buildReplySnippet('x'.repeat(200));
  assert.equal(longSnippet.length, 120);
  assert.ok(longSnippet.endsWith('…'));
});

test('validateChatDraft rejects empty name, empty message, oversized text, and rapid spam', () => {
  assert.equal(
    validateChatDraft({ senderName: '   ', text: 'hi', nowMs: 5000, lastSentAtMs: 0 }).ok,
    false
  );
  assert.equal(
    validateChatDraft({ senderName: 'Lan', text: '\n  ', nowMs: 5000, lastSentAtMs: 0 }).ok,
    false
  );
  assert.equal(
    validateChatDraft({
      senderName: 'Lan',
      text: 'a'.repeat(CHAT_TEXT_MAX_LEN + 1),
      nowMs: 5000,
      lastSentAtMs: 0,
    }).ok,
    false
  );
  assert.equal(
    validateChatDraft({
      senderName: 'Lan',
      text: 'hi',
      nowMs: 5000,
      lastSentAtMs: 5000 - (CHAT_SEND_COOLDOWN_MS - 100),
    }).ok,
    false
  );
  const ok = validateChatDraft({
    senderName: '  Lan  ',
    text: '  Chào mọi người!  ',
    nowMs: 5000,
    lastSentAtMs: 5000 - CHAT_SEND_COOLDOWN_MS,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.senderName, 'Lan');
    assert.equal(ok.text, 'Chào mọi người!');
  }
});

test('countUnreadChatMessages excludes own messages and messages before lastSeenMs', () => {
  const msgs = [
    { createdAtMs: 100, senderId: 'other_1' },
    { createdAtMs: 250, senderId: 'me' },
    { createdAtMs: 300, senderId: 'other_1' },
    { createdAtMs: 400, senderId: 'other_2' },
  ];
  assert.equal(countUnreadChatMessages(msgs, 200, 'me'), 2);
  assert.equal(countUnreadChatMessages(msgs, 400, 'me'), 0);
  assert.equal(formatUnreadBadge(0), '');
  assert.equal(formatUnreadBadge(5), '5');
  assert.equal(formatUnreadBadge(120), '99+');
});

test('formatters, avatar style, sorting, and permission error detector behave cleanly', () => {
  const now = new Date(2026, 11, 25, 14, 30).getTime();
  const yesterday = new Date(2026, 11, 24, 9, 5).getTime();
  const older = new Date(2026, 11, 20, 8, 0).getTime();

  assert.equal(formatChatDateDividerVi(now, now), 'Hôm nay');
  assert.equal(formatChatDateDividerVi(yesterday, now), 'Hôm qua');
  assert.equal(formatChatDateDividerVi(older, now), '20/12/2026');
  assert.equal(formatChatTimeVi(yesterday), '09:05');

  const style = getSenderAvatarStyle('usr_1', 'lan');
  assert.equal(style.initial, 'L');
  assert.equal(style.bg, getSenderAvatarStyle('usr_1', 'lan').bg);

  const sorted = sortChatMessagesAsc([
    { messageId: 'b', senderId: 'u', senderName: 'U', isAdmin: false, text: '2', replyToId: '', replyToName: '', replyToSnippet: '', createdAtMs: 20 },
    { messageId: 'a', senderId: 'u', senderName: 'U', isAdmin: false, text: '1', replyToId: '', replyToName: '', replyToSnippet: '', createdAtMs: 10 },
  ]);
  assert.equal(sorted[0].messageId, 'a');
  assert.equal(sorted[1].messageId, 'b');

  assert.equal(detectChatPermissionError(new Error('Missing or insufficient permissions.')), true);
  assert.equal(detectChatPermissionError(new Error('FirebaseError: [code=permission-denied]')), true);
  assert.equal(detectChatPermissionError(new Error('Network offline')), false);
});
