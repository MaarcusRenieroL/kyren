import { eq } from "@kyren/db/drizzle";
import type { db as Database } from "@kyren/db";
import { organizations } from "@kyren/db/schema";

const ttlMs = 5_000;
const maxCacheSize = 2_000;
const cache = new Map<string, { required: boolean; until: number }>();

/**
 * Whether an organization requires two-factor. Remembered briefly
 * per server so the check adds no query to most calls; changing the setting
 * clears it on the server that made the change.
 */
export async function requiresTwoFactor(
  db: typeof Database,
  organizationId: string,
) {
  const now = Date.now();
  const hit = cache.get(organizationId);

  if (hit && hit.until > now) return hit.required;

  const [row] = await db
    .select({ required: organizations.requireTwoFactor })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);
  const required = row?.required ?? false;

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
}
