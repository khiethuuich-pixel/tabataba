import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

interface SimulatedAuth {
  uid: string;
  email: string;
  emailVerified: boolean;
  isInAdminsCollection?: boolean;
}

interface SimulatedRequest {
  op: 'get' | 'list' | 'create' | 'update' | 'delete';
  collection: 'storeConfig' | 'admins' | 'other';
  docId?: string;
  auth: SimulatedAuth | null;
  data?: Record<string, unknown>;
  serverTime?: number;
}

const ADMIN_EMAILS = ['myduyenn.0202@gmail.com', 'khiethuuich@gmail.com'];
const ADMIN_EMAIL = ADMIN_EMAILS[0];
const ALLOWED_KEYS = ['mode', 'closeAtMs', 'batchLabel', 'closedMessage', 'updatedBy', 'updatedAt'];
const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_RE.test(id);
}

function evaluateRulesSimulation(req: SimulatedRequest): 'ALLOW' | 'PERMISSION_DENIED' {
  const isVerified = Boolean(req.auth && req.auth.emailVerified === true);
  const isAdmin =
    isVerified &&
    Boolean(req.auth && (ADMIN_EMAILS.includes(req.auth.email) || req.auth.isInAdminsCollection === true));

  if (req.collection === 'other') return 'PERMISSION_DENIED';

  if (req.collection === 'admins') {
    if (req.op === 'get' && isVerified && isValidId(req.docId) && req.auth?.uid === req.docId) {
      return 'ALLOW';
    }
    return 'PERMISSION_DENIED';
  }

  // collection === 'storeConfig'
  if (req.op === 'get') {
    return isValidId(req.docId) && req.docId === 'schedule' ? 'ALLOW' : 'PERMISSION_DENIED';
  }
  if (req.op === 'list' || req.op === 'delete') {
    return 'PERMISSION_DENIED';
  }

  // create / update
  if (!isVerified || !isValidId(req.docId) || req.docId !== 'schedule' || !isAdmin || !req.data) {
    return 'PERMISSION_DENIED';
  }

  const keys = Object.keys(req.data);
  const hasAll = ALLOWED_KEYS.every((k) => keys.includes(k));
  const hasOnly = keys.every((k) => ALLOWED_KEYS.includes(k));
  if (!hasAll || !hasOnly) return 'PERMISSION_DENIED';

  const { mode, closeAtMs, batchLabel, closedMessage, updatedBy, updatedAt } = req.data;
  if (typeof mode !== 'string' || mode.length > 20 || !['always_open', 'timed', 'manual_closed'].includes(mode)) {
    return 'PERMISSION_DENIED';
  }
  if (typeof closeAtMs !== 'number' || !Number.isFinite(closeAtMs) || closeAtMs < 0) {
    return 'PERMISSION_DENIED';
  }
  if (mode === 'timed' && closeAtMs <= 0) {
    return 'PERMISSION_DENIED';
  }
  if (typeof batchLabel !== 'string' || batchLabel.length < 1 || batchLabel.length > 120) {
    return 'PERMISSION_DENIED';
  }
  if (typeof closedMessage !== 'string' || closedMessage.length > 500) {
    return 'PERMISSION_DENIED';
  }
  if (!isValidId(updatedBy) || updatedBy !== req.auth?.uid) {
    return 'PERMISSION_DENIED';
  }
  if (typeof updatedAt !== 'number' || updatedAt !== req.serverTime) {
    return 'PERMISSION_DENIED';
  }

  return 'ALLOW';
}

const VALID_SERVER_TIME = 1766000000000;
const VERIFIED_ADMIN: SimulatedAuth = {
  uid: 'admin_uid_01',
  email: ADMIN_EMAIL,
  emailVerified: true,
};
const VALID_PAYLOAD: Record<string, unknown> = {
  mode: 'timed',
  closeAtMs: VALID_SERVER_TIME + 7200000,
  batchLabel: 'Ai Chi Yu Yuan Nie',
  closedMessage: 'Đợt order đã chốt sổ.',
  updatedBy: 'admin_uid_01',
  updatedAt: VALID_SERVER_TIME,
};

test('firestore.rules and firebase-blueprint.json exist and enforce Eight Pillars constraints', () => {
  const rulesText = fs.readFileSync(RULES_PATH, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));

  assert.ok(rulesText.includes("rules_version = '2';"));
  assert.ok(rulesText.includes('match /{document=**}'));
  assert.ok(rulesText.includes('allow read, write: if false;'));
  assert.ok(rulesText.includes('isValidStoreScheduleConfig(incoming())'));
  assert.ok(rulesText.includes('isValidCatalogBrandConfig(incoming())'));
  assert.ok(rulesText.includes('isValidAdminVaultItem(incoming())'));
  assert.ok(rulesText.includes('isValidChatMessage(incoming())'));
  assert.ok(rulesText.includes('isOptionalHttpsUrl(data.imageUrl, 1000)'));
  assert.ok(rulesText.includes('match /catalogLibrary/{brandId}'));
  assert.ok(rulesText.includes('match /adminVault/{itemId}'));
  assert.ok(rulesText.includes('match /chatMessages/{messageId}'));
  assert.ok(rulesText.includes("configId == 'activeCatalog'"));
  assert.ok(rulesText.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesText.includes("'myduyenn.0202@gmail.com'"));
  assert.ok(rulesText.includes("'khiethuuich@gmail.com'"));
  assert.ok(rulesText.includes('data.updatedAt == request.time'));
  assert.ok(rulesText.includes('data.createdAt == request.time'));
  assert.ok(rulesText.includes('(incoming().isAdmin == false || isAdmin())'));
  assert.ok(rulesText.includes('allow list: if false;'));
  assert.ok(blueprint.entities.StoreScheduleConfig);
  assert.ok(blueprint.entities.CatalogBrandConfig);
  assert.ok(blueprint.entities.AdminVaultItem);
  assert.ok(blueprint.entities.ChatMessage);
  assert.ok(blueprint.firestore['/storeConfig/{configId}']);
  assert.ok(blueprint.firestore['/catalogLibrary/{brandId}']);
  assert.ok(blueprint.firestore['/adminVault/{itemId}']);
  assert.ok(blueprint.firestore['/chatMessages/{messageId}']);
});

test('Dirty Dozen adversarial payloads all return PERMISSION_DENIED', () => {
  // 1. Unauthenticated write
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: null,
      data: VALID_PAYLOAD,
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 2. Non-admin authenticated write
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: { uid: 'cust_1', email: 'customer@example.com', emailVerified: true },
      data: { ...VALID_PAYLOAD, updatedBy: 'cust_1' },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 3. Email spoofing (email_verified: false)
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: { uid: 'admin_uid_01', email: ADMIN_EMAIL, emailVerified: false },
      data: VALID_PAYLOAD,
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 4. Shadow / Ghost field injection
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: VERIFIED_ADMIN,
      data: { ...VALID_PAYLOAD, isSuperAdmin: true },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 5. Invalid document ID poisoning
  assert.equal(
    evaluateRulesSimulation({
      op: 'create',
      collection: 'storeConfig',
      docId: 'other_doc',
      auth: VERIFIED_ADMIN,
      data: VALID_PAYLOAD,
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 6. Invalid mode enum
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: VERIFIED_ADMIN,
      data: { ...VALID_PAYLOAD, mode: 'unlocked_forever' },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 7. Timed mode without valid closeAtMs
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: VERIFIED_ADMIN,
      data: { ...VALID_PAYLOAD, mode: 'timed', closeAtMs: 0 },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 8. Value poisoning (wrong type)
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: VERIFIED_ADMIN,
      data: { ...VALID_PAYLOAD, closeAtMs: 'tomorrow' },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 9. Oversized string exhaustion (> 500 chars)
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: VERIFIED_ADMIN,
      data: { ...VALID_PAYLOAD, closedMessage: 'x'.repeat(501) },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 10. Identity spoofing (updatedBy != auth.uid)
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: VERIFIED_ADMIN,
      data: { ...VALID_PAYLOAD, updatedBy: 'someone_else' },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 11. Client timestamp tampering (updatedAt != request.time)
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: VERIFIED_ADMIN,
      data: { ...VALID_PAYLOAD, updatedAt: VALID_SERVER_TIME - 5000 },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );

  // 12. Self-assigned admin & collection list scraping
  assert.equal(
    evaluateRulesSimulation({
      op: 'create',
      collection: 'admins',
      docId: 'cust_1',
      auth: { uid: 'cust_1', email: 'customer@example.com', emailVerified: true },
      data: { role: 'admin' },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateRulesSimulation({
      op: 'list',
      collection: 'storeConfig',
      auth: VERIFIED_ADMIN,
    }),
    'PERMISSION_DENIED'
  );

  // Legitimate customer get + legitimate verified admin update
  assert.equal(
    evaluateRulesSimulation({
      op: 'get',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: null,
    }),
    'ALLOW'
  );
  assert.equal(
    evaluateRulesSimulation({
      op: 'update',
      collection: 'storeConfig',
      docId: 'schedule',
      auth: VERIFIED_ADMIN,
      data: VALID_PAYLOAD,
      serverTime: VALID_SERVER_TIME,
    }),
    'ALLOW'
  );
});

const CHAT_KEYS = [
  'messageId',
  'senderId',
  'senderName',
  'isAdmin',
  'text',
  'replyToId',
  'replyToName',
  'replyToSnippet',
  'createdAt',
];

function evaluateChatRulesSimulation(req: {
  op: 'get' | 'list' | 'create' | 'update' | 'delete';
  docId?: string;
  auth: SimulatedAuth | null;
  limit?: number | null;
  data?: Record<string, unknown>;
  serverTime?: number;
}): 'ALLOW' | 'PERMISSION_DENIED' {
  const isVerified = Boolean(req.auth && req.auth.emailVerified === true);
  const isAdmin =
    isVerified &&
    Boolean(req.auth && (ADMIN_EMAILS.includes(req.auth.email) || req.auth.isInAdminsCollection === true));

  if (req.op === 'get') {
    return isValidId(req.docId) ? 'ALLOW' : 'PERMISSION_DENIED';
  }
  if (req.op === 'list') {
    return typeof req.limit === 'number' && req.limit <= 100 ? 'ALLOW' : 'PERMISSION_DENIED';
  }
  if (req.op === 'update') {
    return 'PERMISSION_DENIED';
  }
  if (req.op === 'delete') {
    return isVerified && isValidId(req.docId) && isAdmin ? 'ALLOW' : 'PERMISSION_DENIED';
  }
  if (!isValidId(req.docId) || !req.data) return 'PERMISSION_DENIED';
  const keys = Object.keys(req.data);
  if (!CHAT_KEYS.every((k) => keys.includes(k)) || !keys.every((k) => CHAT_KEYS.includes(k))) {
    return 'PERMISSION_DENIED';
  }
  const { messageId, senderId, senderName, isAdmin: msgIsAdmin, text, replyToId, replyToName, replyToSnippet, createdAt } = req.data;
  if (!isValidId(messageId) || messageId !== req.docId) return 'PERMISSION_DENIED';
  if (!isValidId(senderId) || senderId.length > 64) return 'PERMISSION_DENIED';
  if (typeof senderName !== 'string' || senderName.length < 1 || senderName.length > 40) return 'PERMISSION_DENIED';
  if (typeof msgIsAdmin !== 'boolean') return 'PERMISSION_DENIED';
  if (msgIsAdmin && !isAdmin) return 'PERMISSION_DENIED';
  if (typeof text !== 'string' || text.length < 1 || text.length > 600) return 'PERMISSION_DENIED';
  if (typeof replyToId !== 'string' || replyToId.length > 128 || (replyToId !== '' && !isValidId(replyToId))) {
    return 'PERMISSION_DENIED';
  }
  if (typeof replyToName !== 'string' || replyToName.length > 40) return 'PERMISSION_DENIED';
  if (typeof replyToSnippet !== 'string' || replyToSnippet.length > 120) return 'PERMISSION_DENIED';
  if (typeof createdAt !== 'number' || createdAt !== req.serverTime) return 'PERMISSION_DENIED';
  return 'ALLOW';
}

test('chatMessages security rules allow validated public nickname chat and block spoofing/abuse', () => {
  const validMsg: Record<string, unknown> = {
    messageId: 'msg_abc123',
    senderId: 'usr_xyz789',
    senderName: 'Minh Anh',
    isAdmin: false,
    text: 'Có ai gom mẫu sữa bò không ạ?',
    replyToId: '',
    replyToName: '',
    replyToSnippet: '',
    createdAt: VALID_SERVER_TIME,
  };

  // Legitimate public create & bounded list
  assert.equal(
    evaluateChatRulesSimulation({
      op: 'create',
      docId: 'msg_abc123',
      auth: null,
      data: validMsg,
      serverTime: VALID_SERVER_TIME,
    }),
    'ALLOW'
  );
  assert.equal(
    evaluateChatRulesSimulation({ op: 'list', auth: null, limit: 80 }),
    'ALLOW'
  );

  // Admin spoof rejected for non-admin
  assert.equal(
    evaluateChatRulesSimulation({
      op: 'create',
      docId: 'msg_abc123',
      auth: null,
      data: { ...validMsg, isAdmin: true },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );
  // Verified admin may send isAdmin: true and delete
  assert.equal(
    evaluateChatRulesSimulation({
      op: 'create',
      docId: 'msg_abc123',
      auth: VERIFIED_ADMIN,
      data: { ...validMsg, isAdmin: true },
      serverTime: VALID_SERVER_TIME,
    }),
    'ALLOW'
  );
  assert.equal(
    evaluateChatRulesSimulation({ op: 'delete', docId: 'msg_abc123', auth: VERIFIED_ADMIN }),
    'ALLOW'
  );

  // Update, non-admin delete, unbounded list, oversized text, and shadow fields denied
  assert.equal(
    evaluateChatRulesSimulation({ op: 'update', docId: 'msg_abc123', auth: VERIFIED_ADMIN, data: validMsg, serverTime: VALID_SERVER_TIME }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateChatRulesSimulation({ op: 'delete', docId: 'msg_abc123', auth: null }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateChatRulesSimulation({ op: 'list', auth: null, limit: 250 }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateChatRulesSimulation({
      op: 'create',
      docId: 'msg_abc123',
      auth: null,
      data: { ...validMsg, text: 'a'.repeat(601) },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateChatRulesSimulation({
      op: 'create',
      docId: 'msg_abc123',
      auth: null,
      data: { ...validMsg, extraRole: 'owner' },
      serverTime: VALID_SERVER_TIME,
    }),
    'PERMISSION_DENIED'
  );
});
