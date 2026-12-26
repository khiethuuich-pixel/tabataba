import type { RulePage, ShopSettings, StoreSchedule } from '../types/order.ts';
import type { ServerStoreStateSnapshot } from './storeGuard.ts';

export const REDIS_KEYS = {
  shopSettings: 'buri:store:shopSettings',
  schedule: 'buri:store:schedule',
  ruleDeck: 'buri:store:ruleDeck',
} as const;

export interface RedisRestConfig {
  url: string;
  token: string;
}

export interface RedisStoreWriteResult {
  ok: boolean;
  storageMode: 'redis' | 'redis_error';
  message: string;
}

export interface RedisStoreReadResult {
  ok: boolean;
  state: Partial<ServerStoreStateSnapshot> | null;
  message: string;
}

function normalizeEnvStr(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isAllowedRedisUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') return true;
    const host = parsed.hostname.toLowerCase();
    return parsed.protocol === 'http:' && (host === '127.0.0.1' || host === 'localhost');
  } catch {
    return false;
  }
}

/**
 * Resolves Upstash Redis / Vercel KV REST credentials from environment variables.
 * Supports both Vercel Marketplace (`KV_REST_API_*`) and direct Upstash (`UPSTASH_REDIS_REST_*`).
 */
export function resolveRedisConfigFromEnv(
  env: Record<string, string | undefined> = process.env
): RedisRestConfig | null {
  const pairs: Array<[string | undefined, string | undefined]> = [
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
  ];

  for (const [rawUrl, rawToken] of pairs) {
    const url = normalizeEnvStr(rawUrl).replace(/\/+$/, '');
    const token = normalizeEnvStr(rawToken);
    if (url && token && isAllowedRedisUrl(url)) {
      return { url, token };
    }
  }
  return null;
}

function parseJsonObjectSafe<T>(raw: unknown): T | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as T) : null;
  } catch {
    return null;
  }
}

function parseRuleDeckSafe(raw: unknown): RulePage[] | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as RulePage[]) : null;
  } catch {
    return null;
  }
}

async function execRedisCommand(
  config: RedisRestConfig,
  command: string[],
  fetchImpl: typeof fetch
): Promise<{ ok: boolean; result?: unknown; status?: number }> {
  const res = await fetchImpl(config.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(5000),
  });

  if (!res.ok) {
    return { ok: false, status: res.status };
  }

  const json = (await res.json().catch(() => null)) as { result?: unknown; error?: string } | null;
  if (!json || typeof json !== 'object' || json.error) {
    return { ok: false, status: res.status };
  }

  return { ok: true, result: json.result };
}

export async function readStoreStateFromRedis(
  config: RedisRestConfig,
  fetchImpl: typeof fetch = fetch
): Promise<RedisStoreReadResult> {
  try {
    const res = await execRedisCommand(
      config,
      ['MGET', REDIS_KEYS.shopSettings, REDIS_KEYS.schedule, REDIS_KEYS.ruleDeck],
      fetchImpl
    );
    if (!res.ok) {
      return {
        ok: false,
        state: null,
        message: 'Không thể đọc trạng thái cửa hàng từ Vercel Redis lúc này.',
      };
    }

    const values = Array.isArray(res.result) ? res.result : [];
    const shopSettings = parseJsonObjectSafe<Partial<ShopSettings>>(values[0]);
    const schedule = parseJsonObjectSafe<StoreSchedule>(values[1]);
    const ruleDeck = parseRuleDeckSafe(values[2]);

    if (!shopSettings && !schedule && !ruleDeck) {
      return {
        ok: true,
        state: null,
        message: 'Vercel Redis đã kết nối (chưa có dữ liệu lưu).',
      };
    }

    return {
      ok: true,
      state: {
        shopSettings,
        schedule,
        ruleDeck,
      },
      message: 'Đã đồng bộ trạng thái từ Vercel Redis.',
    };
  } catch {
    return {
      ok: false,
      state: null,
      message: 'Lỗi kết nối tới Vercel Redis khi đọc trạng thái cửa hàng.',
    };
  }
}

export async function saveStoreStateToRedis(
  config: RedisRestConfig,
  partial: {
    shopSettings?: Partial<ShopSettings>;
    schedule?: StoreSchedule;
    ruleDeck?: RulePage[];
  },
  fetchImpl: typeof fetch = fetch
): Promise<RedisStoreWriteResult> {
  const pairs: string[] = [];
  if (partial.shopSettings && typeof partial.shopSettings === 'object') {
    pairs.push(REDIS_KEYS.shopSettings, JSON.stringify(partial.shopSettings));
  }
  if (partial.schedule && typeof partial.schedule === 'object') {
    pairs.push(REDIS_KEYS.schedule, JSON.stringify(partial.schedule));
  }
  if (Array.isArray(partial.ruleDeck) && partial.ruleDeck.length > 0) {
    pairs.push(REDIS_KEYS.ruleDeck, JSON.stringify(partial.ruleDeck));
  }

  if (pairs.length === 0) {
    return {
      ok: true,
      storageMode: 'redis',
      message: 'Không có thay đổi cần lưu lên Vercel Redis.',
    };
  }

  const command = pairs.length === 2 ? ['SET', ...pairs] : ['MSET', ...pairs];

  try {
    const res = await execRedisCommand(config, command, fetchImpl);
    if (!res.ok) {
      return {
        ok: false,
        storageMode: 'redis_error',
        message: 'Không thể lưu trạng thái lên Vercel Redis lúc này. Vui lòng thử bấm Lưu lại nha.',
      };
    }
    return {
      ok: true,
      storageMode: 'redis',
      message: 'Đã lưu vĩnh viễn trên Vercel Redis & đồng bộ sang mọi máy khách!',
    };
  } catch {
    return {
      ok: false,
      storageMode: 'redis_error',
      message: 'Kết nối Vercel Redis bị gián đoạn khi lưu. Vui lòng thử lại sau vài giây.',
    };
  }
}

export const ORDER_OVERRIDES_REDIS_KEY = 'buri:admin:orderOverrides';

export async function readOrderOverridesFromRedis(
  config: RedisRestConfig,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; overrides: unknown[] }> {
  try {
    const res = await execRedisCommand(config, ['GET', ORDER_OVERRIDES_REDIS_KEY], fetchImpl);
    if (!res.ok) return { ok: false, overrides: [] };
    if (typeof res.result !== 'string' || !res.result.trim()) {
      return { ok: true, overrides: [] };
    }
    const parsed = JSON.parse(res.result);
    return { ok: true, overrides: Array.isArray(parsed) ? parsed : [] };
  } catch {
    return { ok: false, overrides: [] };
  }
}

export async function saveOrderOverridesToRedis(
  config: RedisRestConfig,
  overrides: unknown[],
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await execRedisCommand(
      config,
      ['SET', ORDER_OVERRIDES_REDIS_KEY, JSON.stringify(overrides.slice(0, 500))],
      fetchImpl
    );
    if (!res.ok) {
      return {
        ok: false,
        message: 'Không thể lưu thay đổi đơn hàng lên Vercel Redis lúc này.',
      };
    }
    return {
      ok: true,
      message: 'Đã lưu vĩnh viễn trên web (Vercel Redis) mà không cần deploy lại Apps Script!',
    };
  } catch {
    return {
      ok: false,
      message: 'Kết nối Vercel Redis bị gián đoạn khi lưu thay đổi đơn hàng.',
    };
  }
}
