import Redis from "ioredis";

type RedisGlobals = typeof globalThis & {
  __kyrenRedis?: Redis | null;
  __kyrenRedisSub?: Redis | null;
};

const g = globalThis as RedisGlobals;

function canUseRedis(): boolean {
  return Boolean(process.env.REDIS_URL) && process.env.NODE_ENV !== "test";
}

function createClient(lazyConnect = false): Redis | null {
  if (!canUseRedis()) {
    return null;
  }

  const url = process.env.REDIS_URL;

  if (!url) {
    return null;
  }

  const client = new Redis(url, {
    maxRetriesPerRequest: 2,
    enableOfflineQueue: true,
    connectTimeout: 3_000,
    commandTimeout: 2_000,
    lazyConnect,
    retryStrategy: (times) => Math.min(times * 200, 3_000),
  });

  client.on("error", () => {
    // Keep Redis optional and non-fatal if the broker restarts or is unreachable.
  });

  return client;
}

/** Shared Redis command client; returns null when REDIS_URL is unset or in tests. */
export function getRedis(): Redis | null {
  if (!canUseRedis()) {
    return null;
  }

  if (g.__kyrenRedis === undefined) {
    g.__kyrenRedis = createClient(false);
  }

  return g.__kyrenRedis;
}

/** Dedicated Redis subscriber client for Pub/Sub streams. */
export function getRedisSubscriber(): Redis | null {
  if (!canUseRedis()) {
    return null;
  }

  if (g.__kyrenRedisSub === undefined) {
    g.__kyrenRedisSub = createClient(false);
  }

  return g.__kyrenRedisSub;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = getRedis();

  if (!redis) {
    return null;
  }

  try {
    const raw = await redis.get(key);

    if (!raw) {
      return null;
    }

    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function cacheSet(
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<void> {
  const redis = getRedis();

  if (!redis) {
    return;
  }

  try {
    await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    // Ignore transient cache write errors.
  }
}

export async function cacheDel(...keys: string[]): Promise<void> {
  const redis = getRedis();

  if (!redis || keys.length === 0) {
    return;
  }

  try {
    await redis.del(...keys);
  } catch {
    // Ignore transient cache delete errors.
  }
}

/** Scans and deletes keys matching `prefix*` without blocking Redis with KEYS. */
export async function cacheDelPrefix(prefix: string): Promise<void> {
  const redis = getRedis();

  if (!redis) {
    return;
  }

  try {
    let cursor = "0";

    do {
      const [nextCursor, keys] = await redis.scan(
        cursor,
        "MATCH",
        `${prefix}*`,
        "COUNT",
        100,
      );

      if (keys.length > 0) {
        await redis.del(...keys);
      }

      cursor = nextCursor;
    } while (cursor !== "0");
  } catch {
    // Ignore transient cache scan errors.
  }
}

/** Atomically increments a counter in Redis; returns null if Redis is unavailable. */
export async function redisIncr(key: string): Promise<number | null> {
  const redis = getRedis();

  if (!redis) {
    return null;
  }

  try {
    return await redis.incr(key);
  } catch {
    return null;
  }
}

const FIXED_WINDOW_LUA = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local pttl = redis.call("PTTL", KEYS[1])
return {count, pttl}
`;

/**
 * Atomic Redis fixed-window rate limiter. Returns null when Redis is
 * unavailable so callers can fall back to an in-process limiter.
 */
export async function redisFixedWindowLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; count: number; retryAfterMs: number } | null> {
  const redis = getRedis();

  if (!redis) {
    return null;
  }

  try {
    const result = (await redis.eval(
      FIXED_WINDOW_LUA,
      1,
      key,
      String(windowMs),
    )) as [number, number];
    const count = Number(result?.[0] ?? 0);
    const pttl = Number(result?.[1] ?? windowMs);

    return {
      allowed: count <= limit,
      count,
      retryAfterMs: pttl > 0 ? pttl : windowMs,
    };
  } catch {
    return null;
  }
}

/** Checks Redis connectivity and round-trip latency for deep health probes. */
export async function pingRedis(): Promise<{
  configured: boolean;
  ok: boolean;
  latencyMs?: number;
  error?: string;
}> {
  if (!process.env.REDIS_URL) {
    return { configured: false, ok: true };
  }

  const redis = getRedis();

  if (!redis) {
    return { configured: true, ok: false, error: "Redis client unavailable" };
  }

  const startedAt = Date.now();

  try {
    await redis.ping();

    return { configured: true, ok: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      configured: true,
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Gracefully closes shared Redis command and subscriber clients on shutdown. */
export async function closeRedisClients(): Promise<void> {
  const clients = [g.__kyrenRedis, g.__kyrenRedisSub].filter(
    (client): client is Redis => Boolean(client),
  );

  g.__kyrenRedis = undefined;
  g.__kyrenRedisSub = undefined;

  await Promise.all(
    clients.map(async (client) => {
      try {
        await client.quit();
      } catch {
        client.disconnect();
      }
    }),
  );
}
