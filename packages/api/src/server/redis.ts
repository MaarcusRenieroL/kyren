import Redis from "ioredis";

type RedisGlobals = typeof globalThis & {
  __kyrenRedis?: Redis | null;
  __kyrenRedisSub?: Redis | null;
};

const g = globalThis as RedisGlobals;

function canUseRedis(): boolean {
  return Boolean(process.env.REDIS_URL) && process.env.NODE_ENV !== "test";
}

function createClient(lazyConnect = true): Redis | null {
  if (!canUseRedis()) {
    return null;
  }

  const url = process.env.REDIS_URL;

  if (!url) {
    return null;
  }

  const client = new Redis(url, {
    maxRetriesPerRequest: 2,
    enableOfflineQueue: false,
    lazyConnect,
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
    g.__kyrenRedis = createClient(true);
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
