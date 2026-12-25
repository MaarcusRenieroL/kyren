import { eq } from "@kyren/db/drizzle";
import { organizationModules } from "@kyren/db/schema";
import type { db as database } from "@kyren/db";
import { resolveEnabled, type ModuleId } from "@kyren/modules";

import { publishOrgEvent } from "./event-bus";
import { cacheDel, cacheGet, cacheSet } from "./redis";

type Database = typeof database;

const MODULES_TTL_SECONDS = 30;

function modulesCacheKey(organizationId: string): string {
  return `policy:modules:${organizationId}`;
}

export async function invalidateEnabledModulesCache(
  organizationId: string,
): Promise<void> {
  await cacheDel(modulesCacheKey(organizationId));
  void publishOrgEvent(organizationId, { type: "access.changed" });
}

export async function loadEnabledModules(
  db: Database,
  organizationId: string,
): Promise<Set<ModuleId>> {
  const cached = await cacheGet<ModuleId[]>(modulesCacheKey(organizationId));

  if (cached !== null) {
    return new Set(cached);
  }

  const rows = await db
    .select({
      moduleId: organizationModules.moduleId,
      enabled: organizationModules.enabled,
    })
    .from(organizationModules)
    .where(eq(organizationModules.organizationId, organizationId));

  const enabled = resolveEnabled(rows);

  await cacheSet(
    modulesCacheKey(organizationId),
    [...enabled],
    MODULES_TTL_SECONDS,
  );

  return enabled;
}

/** Memoizes the lookup so a request queries the table at most once. */
export function createEnabledModulesLoader(
  db: Database,
  organizationId: string | null,
) {
  let pending: Promise<ReadonlySet<ModuleId>> | undefined;

  return () => {
    if (!organizationId) {
      return Promise.resolve<ReadonlySet<ModuleId>>(new Set());
    }

    pending ??= loadEnabledModules(db, organizationId);

    return pending;
  };
}
