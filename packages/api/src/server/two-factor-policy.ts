import { eq } from "@kyren/db/drizzle";
import type { db as Database } from "@kyren/db";
import { organizations } from "@kyren/db/schema";

import { cacheDel, cacheGet, cacheSet } from "./redis";

const ttlMs = 5_000;
const redisTtlSeconds = 30;
const maxCacheSize = 2_000;
const cache = new Map<string, { required: boolean; until: number }>();

function redisKey(organizationId: string) {
  return `policy:2fa:${organizationId}`;
}

/**
 * Whether an organization requires two-factor. Remembered briefly in L1
 * memory and Redis L2 so the check adds no query to most calls; changing the
 * setting clears both caches.
 */
export async function requiresTwoFactor(
  db: typeof Database,
  organizationId: string,
) {
  const now = Date.now();
  const hit = cache.get(organizationId);

  if (hit && hit.until > now) return hit.required;

  const remote = await cacheGet<{ required: boolean }>(
    redisKey(organizationId),
  );
  let required: boolean;

  if (remote !== null) {
    required = remote.required;
  } else {
    const [row] = await db
      .select({ required: organizations.requireTwoFactor })
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);

    required = row?.required ?? false;
    await cacheSet(redisKey(organizationId), { required }, redisTtlSeconds);
  }

  if (cache.size >= maxCacheSize) {
    for (const [k, entry] of cache) {
      if (entry.until <= now) cache.delete(k);
    }
    if (cache.size >= maxCacheSize) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
  }
  cache.set(organizationId, { required, until: now + ttlMs });

  return required;
}

export function forgetTwoFactorPolicy(organizationId: string) {
  cache.delete(organizationId);
  void cacheDel(redisKey(organizationId));
}
