import {
  and,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  notInArray,
  or,
  sql,
} from "@kyren/db/drizzle";
import {
  chatAttachments,
  chatChannels,
  chatEmojis,
  chatMessages,
  files,
  legalHolds,
  mailAttachments,
  retentionPolicies,
  runningTimers,
  tasks,
  tickets,
  workLinks,
} from "@kyren/db/schema";

import type { db as database } from "@kyren/db";

type Db = typeof database;

export const retentionTypes = ["chat_messages", "closed_tickets"] as const;
export type RetentionType = (typeof retentionTypes)[number];

const DAY = 86_400_000;

/** Organizations under a legal hold: nothing of theirs is purged. */
export async function heldOrganizationIds(db: Db) {
  return (
    await db.select({ id: legalHolds.organizationId }).from(legalHolds)
  ).map((row) => row.id);
}

export async function isUnderHold(db: Db, organizationId: string) {
  const [row] = await db
    .select({ id: legalHolds.organizationId })
    .from(legalHolds)
    .where(eq(legalHolds.organizationId, organizationId))
    .limit(1);

  return Boolean(row);
}

async function retireAttachmentsForMessages(
  db: Db,
  messageIds: string[],
  now: Date,
) {
  if (!messageIds.length) return;

  const attached = await db
    .select({ fileId: chatAttachments.fileId })
    .from(chatAttachments)
    .where(inArray(chatAttachments.messageId, messageIds));
  const fileIds = Array.from(new Set(attached.map((row) => row.fileId)));

  if (!fileIds.length) return;

  await db
    .update(files)
    .set({ deletedAt: now })
    .where(
      and(
        inArray(files.id, fileIds),
        eq(files.source, "chat"),
        isNull(files.deletedAt),
        sql`not exists (select 1 from ${chatEmojis} where ${chatEmojis.fileId} = ${files.id})`,
        sql`not exists (select 1 from ${mailAttachments} where ${mailAttachments.fileId} = ${files.id})`,
        sql`not exists (
          select 1 from ${chatAttachments}
          where ${chatAttachments.fileId} = ${files.id}
            and ${chatAttachments.messageId} not in (${sql.join(
              messageIds.map((id) => sql`${id}`),
              sql`, `,
            )})
        )`,
      ),
    );
}

const PURGE_BATCH_SIZE = 1000;

async function purgeMessagesWhere(
  db: Db,
  scope: ReturnType<typeof eq>,
  cutoff: Date,
  now: Date,
) {
  let total = 0;

  // Pass 1: purge expired unpinned thread replies first so parent deletion
  // never cascade-deletes pinned/unexpired replies or orphans attachments.
  for (;;) {
    const deleted = await db.transaction(async (tx) => {
      const expired = await tx
        .select({ id: chatMessages.id })
        .from(chatMessages)
        .where(
          and(
            scope,
            isNotNull(chatMessages.parentId),
            isNull(chatMessages.pinnedAt),
            lt(chatMessages.createdAt, cutoff),
          ),
        )
        .limit(PURGE_BATCH_SIZE)
        .for("update");

      if (!expired.length) return 0;

      const ids = expired.map((row) => row.id);
      await retireAttachmentsForMessages(tx as unknown as Db, ids, now);

      const rows = await tx
        .delete(chatMessages)
        .where(
          and(inArray(chatMessages.id, ids), isNull(chatMessages.pinnedAt)),
        )
        .returning({ id: chatMessages.id });

      return rows.length;
    });

    total += deleted;
    if (deleted < PURGE_BATCH_SIZE) break;
  }

  // Pass 2: purge expired unpinned root messages that have no remaining replies.
  for (;;) {
    const deleted = await db.transaction(async (tx) => {
      const expired = await tx
        .select({ id: chatMessages.id })
        .from(chatMessages)
        .where(
          and(
            scope,
            isNull(chatMessages.parentId),
            isNull(chatMessages.pinnedAt),
            lt(chatMessages.createdAt, cutoff),
            sql`not exists (select 1 from ${chatMessages} reply where reply."parentId" = ${chatMessages.id})`,
          ),
        )
        .limit(PURGE_BATCH_SIZE)
        .for("update");

      if (!expired.length) return 0;

      const ids = expired.map((row) => row.id);
      await retireAttachmentsForMessages(tx as unknown as Db, ids, now);

      const rows = await tx
        .delete(chatMessages)
        .where(
          and(
            inArray(chatMessages.id, ids),
            isNull(chatMessages.pinnedAt),
            sql`not exists (select 1 from ${chatMessages} reply where reply."parentId" = ${chatMessages.id})`,
          ),
        )
        .returning({ id: chatMessages.id });

      return rows.length;
    });

    total += deleted;
    if (deleted < PURGE_BATCH_SIZE) break;
  }

  return total;
}

/** Deletes messages past a channel's retention window (pins are kept). */
export async function purgeExpired(db: Db, now = new Date()) {
  const held = await heldOrganizationIds(db);
  const channels = await db
    .select({ id: chatChannels.id, days: chatChannels.retentionDays })
    .from(chatChannels)
    .where(
      and(
        sql`${chatChannels.retentionDays} is not null`,
        held.length ? notInArray(chatChannels.organizationId, held) : undefined,
      ),
    );
  let removed = 0;

  for (const channel of channels) {
    const cutoff = new Date(now.getTime() - (channel.days ?? 0) * DAY);
    removed += await purgeMessagesWhere(
      db,
      eq(chatMessages.channelId, channel.id),
      cutoff,
      now,
    );
  }

  return removed;
}

/**
 * Applies every organization's retention policies, then the channel-level
 * windows. Organizations under a legal hold are skipped entirely.
 */
export async function applyRetention(db: Db, now = new Date()) {
  const held = await heldOrganizationIds(db);
  const policies = await db
    .select()
    .from(retentionPolicies)
    .where(
      held.length
        ? notInArray(retentionPolicies.organizationId, held)
        : undefined,
    );
  let chat = 0;
  let closedTickets = 0;

  for (const policy of policies) {
    const cutoff = new Date(now.getTime() - policy.days * DAY);

    if (policy.dataType === "chat_messages") {
      chat += await purgeMessagesWhere(
        db,
        eq(chatMessages.organizationId, policy.organizationId),
        cutoff,
        now,
      );
    }

    if (policy.dataType === "closed_tickets") {
      const rows = await db
        .delete(tickets)
        .where(
          and(
            eq(tickets.organizationId, policy.organizationId),
            inArray(tickets.status, ["resolved", "spam"]),
            or(
              lt(tickets.resolvedAt, cutoff),
              and(isNull(tickets.resolvedAt), lt(tickets.updatedAt, cutoff)),
            ),
          ),
        )
        .returning({ id: tickets.id });

      closedTickets += rows.length;
    }
  }

  const channelWindows = await purgeExpired(db, now);
  const deletedTasks = await purgeExpiredDeletedTasks(db, held, now);

  return {
    chatMessages: chat + channelWindows,
    closedTickets,
    deletedTasks,
  };
}

const TASK_TRASH_RETENTION_DAYS = 30;

async function purgeExpiredDeletedTasks(db: Db, held: string[], now: Date) {
  const cutoff = new Date(now.getTime() - TASK_TRASH_RETENTION_DAYS * DAY);
  let total = 0;

  for (;;) {
    const expired = await db
      .select({ id: tasks.id, organizationId: tasks.organizationId })
      .from(tasks)
      .where(
        and(
          isNotNull(tasks.deletedAt),
          lt(tasks.deletedAt, cutoff),
          held.length ? notInArray(tasks.organizationId, held) : undefined,
        ),
      )
      .limit(PURGE_BATCH_SIZE);

    if (!expired.length) break;

    const ids = expired.map((row) => row.id);
    await db.transaction(async (tx) => {
      await tx.delete(runningTimers).where(inArray(runningTimers.taskId, ids));
      await tx
        .delete(workLinks)
        .where(
          or(
            and(
              eq(workLinks.sourceType, "task"),
              inArray(workLinks.sourceId, ids),
            ),
            and(
              eq(workLinks.targetType, "task"),
              inArray(workLinks.targetId, ids),
            ),
          ),
        );
      await tx.delete(tasks).where(inArray(tasks.id, ids));
    });

    total += ids.length;
    if (ids.length < PURGE_BATCH_SIZE) break;
  }

  return total;
}
