import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { createApiApp } from './createApiApp.ts';
import { createPaymentProofToken } from './paymentProof.ts';
import {
  REDIS_KEYS,
  readStoreStateFromRedis,
  resolveRedisConfigFromEnv,
  saveStoreStateToRedis,
} from './redisStore.ts';

test('resolveRedisConfigFromEnv supports both UPSTASH_REDIS_REST_* and Vercel KV_REST_API_* env vars', () => {
  assert.equal(resolveRedisConfigFromEnv({}), null);
  assert.equal(
    resolveRedisConfigFromEnv({ UPSTASH_REDIS_REST_URL: 'https://example.upstash.io' }),
    null
  );
  assert.equal(
    resolveRedisConfigFromEnv({
      UPSTASH_REDIS_REST_URL: 'ftp://invalid.example.com',
      UPSTASH_REDIS_REST_TOKEN: 'tok',
    }),
    null
  );

  assert.deepEqual(
    resolveRedisConfigFromEnv({
      KV_REST_API_URL: '"https://vercel-kv.upstash.io/"',
      KV_REST_API_TOKEN: '"kv-token-123"',
    }),
    { url: 'https://vercel-kv.upstash.io', token: 'kv-token-123' }
  );

  assert.deepEqual(
    resolveRedisConfigFromEnv({
      UPSTASH_REDIS_REST_URL: 'https://direct.upstash.io///',
      UPSTASH_REDIS_REST_TOKEN: 'upstash-token-456',
      KV_REST_API_URL: 'https://vercel-kv.upstash.io',
      KV_REST_API_TOKEN: 'kv-token-123',
    }),
    { url: 'https://direct.upstash.io', token: 'upstash-token-456' }
  );
});

test('readStoreStateFromRedis and saveStoreStateToRedis serialize SET/MSET/MGET commands cleanly', async () => {
  const store = new Map<string, string>();
  const capturedCommands: Array<{ auth: string; command: string[] }> = [];

  const mockRedisFetch: typeof fetch = async (_url, init) => {
    const auth = new Headers(init?.headers).get('authorization') || '';
    const command = JSON.parse(String(init?.body || '[]')) as string[];
    capturedCommands.push({ auth, command });

    if (command[0] === 'SET') {
      store.set(command[1], command[2]);
      return new Response(JSON.stringify({ result: 'OK' }), { status: 200 });
    }
    if (command[0] === 'MSET') {
      for (let i = 1; i < command.length; i += 2) {
        store.set(command[i], command[i + 1]);
      }
      return new Response(JSON.stringify({ result: 'OK' }), { status: 200 });
    }
    if (command[0] === 'MGET') {
      const vals = command.slice(1).map((k) => store.get(k) ?? null);
      return new Response(JSON.stringify({ result: vals }), { status: 200 });
    }
    return new Response(JSON.stringify({ error: 'unsupported' }), { status: 400 });
  };

  const cfg = { url: 'https://test-redis.upstash.io', token: 'secret-token' };

  const writeOne = await saveStoreStateToRedis(
    cfg,
    { shopSettings: { brandName: 'Buri Tabadi', brandControls: { brand_dodo: { enabled: false } } } },
    mockRedisFetch
  );
  assert.equal(writeOne.ok, true);
  assert.equal(writeOne.storageMode, 'redis');
  assert.equal(capturedCommands[0].auth, 'Bearer secret-token');
  assert.equal(capturedCommands[0].command[0], 'SET');
  assert.equal(capturedCommands[0].command[1], REDIS_KEYS.shopSettings);

  const writeMany = await saveStoreStateToRedis(
    cfg,
    {
      schedule: { mode: 'manual_closed', closeAtMs: 0, batchLabel: 'DODO', closedMessage: 'Tạm đóng' },
      ruleDeck: [
        {
          id: 'r1',
          index: 0,
          tabLabel: '1/1',
          pagerLabel: 'Trang 1 / 1',
          title: 'Quy định',
          subtitle: '',
          items: [{ heading: 'A', text: 'B' }],
        },
      ],
    },
    mockRedisFetch
  );
  assert.equal(writeMany.ok, true);
  assert.equal(capturedCommands[1].command[0], 'MSET');

  const readBack = await readStoreStateFromRedis(cfg, mockRedisFetch);
  assert.equal(readBack.ok, true);
  assert.equal(readBack.state?.shopSettings?.brandControls?.brand_dodo?.enabled, false);
  assert.equal(readBack.state?.schedule?.mode, 'manual_closed');
  assert.equal(readBack.state?.ruleDeck?.[0]?.title, 'Quy định');
});

test('API persists brand controls via Vercel Redis across cold starts without calling Apps Script for state', async () => {
  const tmpDir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-redis1-'));
  const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-redis2-'));
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  const prevSecret = process.env.ADMIN_SESSION_SECRET;
  process.env.ADMIN_USERNAME = 'redisadmin';
  process.env.ADMIN_PASSWORD = 'RedisPassword123!';
  process.env.ADMIN_SESSION_SECRET = 'redis-test-secret-0123456789';
  const sessionSecret = crypto
    .createHash('sha256')
    .update(process.env.ADMIN_SESSION_SECRET, 'utf8')
    .digest();

  const redisData = new Map<string, string>();
  const mockRedisFetch: typeof fetch = async (_url, init) => {
    const command = JSON.parse(String(init?.body || '[]')) as string[];
    if (command[0] === 'SET') {
      redisData.set(command[1], command[2]);
      return new Response(JSON.stringify({ result: 'OK' }), { status: 200 });
    }
    if (command[0] === 'MSET') {
      for (let i = 1; i < command.length; i += 2) {
        redisData.set(command[i], command[i + 1]);
      }
      return new Response(JSON.stringify({ result: 'OK' }), { status: 200 });
    }
    if (command[0] === 'MGET') {
      return new Response(
        JSON.stringify({ result: command.slice(1).map((k) => redisData.get(k) ?? null) }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ error: 'unsupported' }), { status: 400 });
  };

  let gasStateCalls = 0;
  let gasOrderWrites = 0;
  let lastGasOrderUrl = '';
  const mockGasFetch: typeof fetch = async (url, init) => {
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    if (body.action === 'store_state_get' || body.action === 'store_state_save') {
      gasStateCalls += 1;
      return new Response(JSON.stringify({ ok: false }), { status: 500 });
    }
    lastGasOrderUrl = String(url);
    gasOrderWrites += 1;
    return new Response(JSON.stringify({ ok: true, rows_written: 1, message: 'OK' }), { status: 200 });
  };

  const redisConfig = { url: 'https://buri-test.upstash.io', token: 'tok-test' };
  const gasUrl = 'https://script.google.com/macros/s/AKfycbOldAppsScriptUnchanged/exec';
  const updatedGasUrl = 'https://script.google.com/macros/s/AKfycbUpdatedRedisAppsScriptNew123/exec';

  const app1 = createApiApp({
    rootDir: tmpDir1,
    defaultGasUrl: gasUrl,
    gasFetch: mockGasFetch,
    redisConfig,
    redisFetch: mockRedisFetch,
  });
  const server1 = http.createServer(app1);
  await new Promise<void>((resolve) => server1.listen(0, '127.0.0.1', resolve));
  const url1 = `http://127.0.0.1:${(server1.address() as AddressInfo).port}`;

  let server2: http.Server | null = null;
  try {
    // 1. /api/admin/status reports storeStateBackend: 'redis'
    const statusRes = await fetch(`${url1}/api/admin/status`);
    const statusJson = (await statusRes.json()) as { storeStateBackend: string };
    assert.equal(statusJson.storeStateBackend, 'redis');

    // 2. Admin closes DODO, opens Đồ bóp của bạn Q, and updates gasUrl -> persisted to Redis with ZERO GAS state calls
    const loginRes = await fetch(`${url1}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'redisadmin', password: 'RedisPassword123!' }),
    });
    const { token } = (await loginRes.json()) as { token: string };

    const saveRes = await fetch(`${url1}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        gasUrl: updatedGasUrl,
        brandControls: {
          brand_0707toyclub: { enabled: true },
          brand_do_bop_cua_ban_q: { enabled: true },
          brand_dodo: { enabled: false },
          brand_an_khoai_mon: { enabled: false },
        },
        brandControlsUpdatedAtMs: Date.now(),
      }),
    });
    assert.equal(saveRes.status, 200);
    const saveJson = (await saveRes.json()) as { cloudSynced: boolean; cloudStorageMode: string };
    assert.equal(saveJson.cloudSynced, true);
    assert.equal(saveJson.cloudStorageMode, 'redis');
    assert.equal(gasStateCalls, 0);

    // 3. Simulate Vercel cold start: kill Server 1, wipe tmpDir1, boot fresh Server 2
    await new Promise<void>((resolve) => server1.close(() => resolve()));
    fs.rmSync(tmpDir1, { recursive: true, force: true });

    const app2 = createApiApp({
      rootDir: tmpDir2,
      defaultGasUrl: gasUrl,
      gasFetch: mockGasFetch,
      redisConfig,
      redisFetch: mockRedisFetch,
    });
    server2 = http.createServer(app2);
    await new Promise<void>((resolve) => server2!.listen(0, '127.0.0.1', resolve));
    const url2 = `http://127.0.0.1:${(server2.address() as AddressInfo).port}`;

    // Fresh Server 2 reads saved state directly from Redis (still 0 GAS state calls!)
    const stateRes = await fetch(`${url2}/api/store/state`);
    const stateJson = (await stateRes.json()) as {
      shopSettings: { brandControls?: Record<string, { enabled: boolean }> };
    };
    assert.equal(stateJson.shopSettings?.brandControls?.brand_do_bop_cua_ban_q?.enabled, true);
    assert.equal(stateJson.shopSettings?.brandControls?.brand_dodo?.enabled, false);
    assert.equal(gasStateCalls, 0);

    // Closed DODO order is blocked with 409 on fresh Server 2
    const dProof = createPaymentProofToken(
      {
        orderCode: 'BT2512-REDIS-D',
        expectedAmount: 142000,
        verifiedAmount: 142000,
        method: 'ai_bill',
        txRef: 'REF-D',
      },
      sessionSecret
    );
    const dRes = await fetch(`${url2}/api/orders/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gasUrl,
        paymentProofToken: dProof,
        payload: {
          daThanhToanDu: true,
          order_code: 'BT2512-REDIS-D',
          sheet_tab: 'ORDER',
          customer_name: 'Khách D',
          customer_contact: '0900000111',
          order_subtotal: 142000,
          sheet_rows: [['Khách D', 'D16 - Daifuku chuột', 'DODO', 1, '142.000', '142.000']],
        },
      }),
    });
    assert.equal(dRes.status, 409);
    assert.equal(gasOrderWrites, 0);

    // Open Q03 order succeeds on fresh Server 2 and writes to legacy Apps Script cleanly!
    const qProof = createPaymentProofToken(
      {
        orderCode: 'BT2512-REDIS-Q',
        expectedAmount: 131000,
        verifiedAmount: 131000,
        method: 'ai_bill',
        txRef: 'REF-Q',
      },
      sessionSecret
    );
    const qRes = await fetch(`${url2}/api/orders/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gasUrl,
        paymentProofToken: qProof,
        payload: {
          daThanhToanDu: true,
          order_code: 'BT2512-REDIS-Q',
          sheet_tab: 'ORDER',
          customer_name: 'Khách Q',
          customer_contact: '0900000222',
          order_subtotal: 131000,
          sheet_rows: [['Khách Q', 'Q03 - Hoa mộc tháng 10', 'Đồ bóp của bạn Q', 1, '131.000', '131.000']],
        },
      }),
    });
    assert.equal(qRes.status, 200);
    assert.equal(gasOrderWrites, 1);
    assert.equal(lastGasOrderUrl, updatedGasUrl);
    assert.equal(gasStateCalls, 0);
  } finally {
    try {
      await new Promise<void>((resolve) => server1.close(() => resolve()));
    } catch {
      // already closed
    }
    if (server2) {
      await new Promise<void>((resolve) => server2!.close(() => resolve()));
    }
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    else delete process.env.ADMIN_USERNAME;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    else delete process.env.ADMIN_PASSWORD;
    if (prevSecret !== undefined) process.env.ADMIN_SESSION_SECRET = prevSecret;
    else delete process.env.ADMIN_SESSION_SECRET;
    fs.rmSync(tmpDir1, { recursive: true, force: true });
    fs.rmSync(tmpDir2, { recursive: true, force: true });
  }
});

test('API returns cloudSynced: false and redis_error cleanly when Redis fails on write', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buri-redis-err-'));
  const prevUser = process.env.ADMIN_USERNAME;
  const prevPass = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_USERNAME = 'erradmin';
  process.env.ADMIN_PASSWORD = 'ErrPassword123!';

  const failingRedisFetch: typeof fetch = async () => new Response('down', { status: 503 });
  const app = createApiApp({
    rootDir: tmpDir,
    redisConfig: { url: 'https://down.upstash.io', token: 'tok' },
    redisFetch: failingRedisFetch,
  });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    const loginRes = await fetch(`${url}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'erradmin', password: 'ErrPassword123!' }),
    });
    const { token } = (await loginRes.json()) as { token: string };

    const saveRes = await fetch(`${url}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ brandControls: { brand_dodo: { enabled: false } } }),
    });
    assert.equal(saveRes.status, 200);
    const json = (await saveRes.json()) as { cloudSynced: boolean; cloudStorageMode: string };
    assert.equal(json.cloudSynced, false);
    assert.equal(json.cloudStorageMode, 'redis_error');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevUser !== undefined) process.env.ADMIN_USERNAME = prevUser;
    else delete process.env.ADMIN_USERNAME;
    if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    else delete process.env.ADMIN_PASSWORD;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
