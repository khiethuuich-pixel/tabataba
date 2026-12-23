import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  ADMIN_SESSION_TTL_MS,
  createSessionToken,
  hashPassword,
  parseCookieValue,
  sanitizeBrandInput,
  sanitizeScheduleInput,
  validateAdminCredentialsInput,
  verifyPassword,
  verifySessionToken,
} from './adminAuth.ts';

test('scrypt password hashing verifies matching password and rejects wrong or tampered hashes', () => {
  const hash = hashPassword('MyStrongPass.2026');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPassword('MyStrongPass.2026', hash), true);
  assert.equal(verifyPassword('wrong-password', hash), false);
  assert.equal(verifyPassword('MyStrongPass.2026', 'plaintext$bad'), false);
});

test('HMAC Bearer session tokens verify valid tokens, reject tampered/expired/revoked tokens', () => {
  const secret = crypto.randomBytes(32);
  const token = createSessionToken('immdin', secret, 60_000);
  const ok = verifySessionToken(token, secret);
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.username, 'immdin');
    const revoked = new Set<string>([ok.jti]);
    assert.equal(verifySessionToken(token, secret, revoked).valid, false);
  }

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifySessionToken(tampered, secret).valid, false);

  const expired = createSessionToken('immdin', secret, -1000);
  assert.equal(verifySessionToken(expired, secret).valid, false);
});

test('admin credential validation enforces safe username and password bounds', () => {
  assert.equal(validateAdminCredentialsInput('ab', '123456').ok, false);
  assert.equal(validateAdminCredentialsInput('bad user!', '123456').ok, false);
  assert.equal(validateAdminCredentialsInput('immdin', '123').ok, false);
  const good = validateAdminCredentialsInput('immdin', 'SecurePass.2026');
  assert.equal(good.ok, true);
});

test('schedule and brand sanitizers reject malformed payloads and strip unsafe URLs', () => {
  assert.equal(sanitizeScheduleInput({ mode: 'invalid', closeAtMs: 0 }, 'immdin').ok, false);
  assert.equal(sanitizeScheduleInput({ mode: 'timed', closeAtMs: 0 }, 'immdin').ok, false);
  const validSched = sanitizeScheduleInput(
    { mode: 'timed', closeAtMs: Date.now() + 3600_000, batchLabel: 'Ăn Khoai Môn', closedMessage: 'Đã đóng' },
    'immdin'
  );
  assert.equal(validSched.ok, true);

  const brandCheck = sanitizeBrandInput({
    brandId: 'brand_test',
    brandName: 'Hãng Test',
    sheetTab: 'Hãng Test',
    products: [
      {
        id: 'T1',
        code: 'MẪU 01',
        name: 'Bánh Test',
        group: 'Nhóm 1',
        weight: 150,
        price: 120000,
        imageUrl: 'javascript:alert(1)',
      },
    ],
  });
  assert.equal(brandCheck.ok, true);
  if (brandCheck.ok) {
    assert.equal(brandCheck.brand.products[0].imageUrl, undefined);
  }
});

test('parseCookieValue extracts target cookie safely and default session TTL spans 30 days', () => {
  assert.equal(ADMIN_SESSION_TTL_MS, 30 * 24 * 60 * 60 * 1000);
  assert.equal(parseCookieValue('foo=bar; buri_admin_session=abc.def; baz=1', 'buri_admin_session'), 'abc.def');
  assert.equal(parseCookieValue('buri_admin_session=onlytoken', 'buri_admin_session'), 'onlytoken');
  assert.equal(parseCookieValue('other=123', 'buri_admin_session'), '');
  assert.equal(parseCookieValue(undefined, 'buri_admin_session'), '');
});

