import { and, eq, isNotNull, lte } from "@kyren/db/drizzle";
import type { db as Database } from "@kyren/db";
import { files, organizations, platformAuditEvents } from "@kyren/db/schema";

import { reportError } from "./error-report";
import { SYSTEM_ACTOR_ID } from "./platform-audit";

/**
 * Deletes organizations whose grace period has ended. Everything they own goes
 * with them (the tables cascade from the organization). Each purge is logged
 * first, in the platform trail, which outlives the organization. Once the rows
 * are gone, `removeFiles` deletes the uploaded bytes; if that fails the purge
 * is still done and the error is reported so the leftovers can be cleared.
 */
export async function purgeScheduledOrganizations(
  db: typeof Database,
  options: {
    now?: Date;
    removeFiles?: (keys: string[]) => Promise<void>;
  } = {},
) {
  const now = options.now ?? new Date();
  const candidates = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(
      and(
        isNotNull(organizations.deletionScheduledFor),
        lte(organizations.deletionScheduledFor, now),
      ),
    )
    .limit(10);

  let purged = 0;

  for (const candidate of candidates) {
    const keys = await db.transaction(async (tx) => {
      const [organization] = await tx
        .select({ id: organizations.id, name: organizations.name })
        .from(organizations)
        .where(
          and(
            eq(organizations.id, candidate.id),
            isNotNull(organizations.deletionScheduledFor),
            lte(organizations.deletionScheduledFor, now),
          ),
        )
        .for("update", { skipLocked: true })
        .limit(1);

      if (!organization) return null;

      const fileKeys = (
        await tx
          .select({ key: files.storageKey })
          .from(files)
          .where(eq(files.organizationId, organization.id))
      ).map((row) => row.key);

      await tx
        .delete(organizations)
        .where(eq(organizations.id, organization.id));
      await tx.insert(platformAuditEvents).values({
        actorId: SYSTEM_ACTOR_ID,
        actorEmail: "system",
        action: "tenant.purged",
        organizationId: organization.id,
        targetType: "organization",
        targetId: organization.id,
        label: organization.name,
      });

      return fileKeys;
    });

    if (keys === null) continue;

    purged += 1;

    if (keys.length && options.removeFiles) {
      try {
        await options.removeFiles(keys);
      } catch (error) {
        await reportError("purge-files", error);
      }
    }
  }

  return purged;
}
