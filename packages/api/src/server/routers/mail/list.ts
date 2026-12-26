import { TRPCError } from "@trpc/server";
import {
  and,
  asc,
  desc,
  eq,
  exists,
  gt,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
  type SQL,
} from "@kyren/db/drizzle";
import {
  files,
  mailAttachments,
  mailLabels,
  mailMessageLabels,
  mailMessages,
  mailRecipients,
  members,
  users,
} from "@kyren/db/schema";
import { z } from "zod";
import { currentMemberId } from "../../chat";
import { likePattern } from "../../like";
import { uuid } from "../../zod-common";
import {
  PAGE,
  procedure,
  draftInput,
  type DraftInput,
  folders,
  snippet,
  nameMap,
} from "./helpers";

export const mailListProcedures = {
  list: procedure("mail.view")
    .input(
      z.object({
        folder: z.enum(folders),
        search: z.string().trim().max(120).optional(),
        labelId: uuid.optional(),
        unreadOnly: z.boolean().optional(),
        hasAttachments: z.boolean().optional(),
        grouped: z.boolean().optional(),
        /** The `nextCursor` of the previous page, for older messages. */
        cursor: z
          .string()
          .regex(
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
          )
          .optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      const now = new Date();
      // Newest first, by time then id, so messages sent in the same
      // millisecond are never skipped or repeated between pages.
      const [cursorAt, cursorId] = input.cursor?.split("|") ?? [];
      const olderThan = (at: SQL) =>
        cursorAt
          ? sql`(date_trunc('milliseconds', ${at}) < ${cursorAt}::timestamptz or (date_trunc('milliseconds', ${at}) = ${cursorAt}::timestamptz and ${mailMessages.id} < ${cursorId}::uuid))`
          : undefined;
      const sentAt = sql`${mailMessages.sentAt}`;
      const shownAt = sql`coalesce(${mailMessages.sentAt}, ${mailMessages.updatedAt})`;
      const escaped = input.search ? likePattern(input.search) : undefined;
      const match = escaped
        ? or(
            ilike(mailMessages.subject, escaped),
            ilike(mailMessages.body, escaped),
            ilike(mailMessages.externalFromEmail, escaped),
            ilike(mailMessages.externalFromName, escaped),
            exists(
              ctx.db
                .select({ one: sql`1` })
                .from(members)
                .innerJoin(users, eq(users.id, members.userId))
                .where(
                  and(
                    eq(members.id, mailMessages.senderMemberId),
                    or(ilike(users.name, escaped), ilike(users.email, escaped)),
                  ),
                ),
            ),
          )
        : undefined;
      const org = eq(mailMessages.organizationId, ctx.activeOrganization.id);
      const labelFilter = input.labelId
        ? exists(
            ctx.db
              .select({ one: sql`1` })
              .from(mailMessageLabels)
              .where(
                and(
                  eq(mailMessageLabels.messageId, mailMessages.id),
                  eq(mailMessageLabels.labelId, input.labelId),
                  eq(mailMessageLabels.memberId, memberId),
                ),
              ),
          )
        : undefined;
      const attachmentFilter = input.hasAttachments
        ? exists(
            ctx.db
              .select({ one: sql`1` })
              .from(mailAttachments)
              .innerJoin(files, eq(files.id, mailAttachments.fileId))
              .where(
                and(
                  eq(mailAttachments.messageId, mailMessages.id),
                  isNull(files.deletedAt),
                ),
              ),
          )
        : undefined;

      type Item = {
        id: string;
        threadId: string;
        subject: string;
        snippet: string;
        senderId: string | null;
        externalFrom: string | null;
        externalTo: string[];
        toIds: string[];
        at: Date;
        unread: boolean;
        starred: boolean;
        archived: boolean;
        snoozedUntil: Date | null;
        scheduledFor: Date | null;
        draft: boolean;
      };
      const items = new Map<string, Item>();
      const wantsReceived = [
        "inbox",
        "starred",
        "snoozed",
        "archive",
        "trash",
      ].includes(input.folder);
      const wantsSent = [
        "sent",
        "drafts",
        "scheduled",
        "starred",
        "archive",
        "trash",
      ].includes(input.folder);

      if (wantsReceived) {
        const rows = await ctx.db
          .select({ message: mailMessages, rec: mailRecipients })
          .from(mailRecipients)
          .innerJoin(
            mailMessages,
            eq(mailMessages.id, mailRecipients.messageId),
          )
          .where(
            and(
              org,
              match,
              labelFilter,
              attachmentFilter,
              eq(mailRecipients.memberId, memberId),
              isNotNull(mailMessages.sentAt),
              isNull(mailRecipients.purgedAt),
              input.folder === "trash"
                ? isNotNull(mailRecipients.trashedAt)
                : isNull(mailRecipients.trashedAt),
              input.folder === "archive"
                ? isNotNull(mailRecipients.archivedAt)
                : input.folder === "inbox"
                  ? isNull(mailRecipients.archivedAt)
                  : undefined,
              input.folder === "inbox"
                ? or(
                    isNull(mailRecipients.snoozedUntil),
                    lte(mailRecipients.snoozedUntil, now),
                  )
                : input.folder === "snoozed"
                  ? and(
                      isNotNull(mailRecipients.snoozedUntil),
                      gt(mailRecipients.snoozedUntil, now),
                    )
                  : undefined,
              input.folder === "starred"
                ? eq(mailRecipients.starred, true)
                : undefined,
              input.unreadOnly ? isNull(mailRecipients.readAt) : undefined,
              olderThan(sentAt),
            ),
          )
          .orderBy(
            desc(sql`date_trunc('milliseconds', ${sentAt})`),
            desc(mailMessages.id),
          )
          .limit(PAGE + 1);

        for (const { message, rec } of rows) {
          items.set(message.id, {
            id: message.id,
            threadId: message.threadId,
            subject: message.subject,
            snippet: snippet(message.body),
            senderId: message.senderMemberId,
            externalFrom: message.externalFromName
              ? `${message.externalFromName} <${message.externalFromEmail}>`
              : message.externalFromEmail,
            externalTo: message.externalTo,
            toIds: [],
            at: message.sentAt!,
            unread: !rec.readAt,
            starred: rec.starred,
            archived: Boolean(rec.archivedAt),
            snoozedUntil: rec.snoozedUntil,
            scheduledFor: null,
            draft: false,
          });
        }
      }

      if (wantsSent && !input.unreadOnly) {
        const rows = await ctx.db
          .select()
          .from(mailMessages)
          .where(
            and(
              org,
              match,
              labelFilter,
              attachmentFilter,
              eq(mailMessages.senderMemberId, memberId),
              isNull(mailMessages.senderPurgedAt),
              input.folder === "drafts"
                ? and(
                    isNull(mailMessages.sentAt),
                    isNull(mailMessages.scheduledFor),
                  )
                : input.folder === "scheduled"
                  ? and(
                      isNull(mailMessages.sentAt),
                      isNotNull(mailMessages.scheduledFor),
                    )
                  : input.folder === "trash"
                    ? undefined
                    : isNotNull(mailMessages.sentAt),
              input.folder === "trash"
                ? isNotNull(mailMessages.senderTrashedAt)
                : isNull(mailMessages.senderTrashedAt),
              input.folder === "archive"
                ? isNotNull(mailMessages.senderArchivedAt)
                : input.folder === "sent"
                  ? isNull(mailMessages.senderArchivedAt)
                  : undefined,
              input.folder === "starred"
                ? eq(mailMessages.senderStarred, true)
                : undefined,
              olderThan(shownAt),
            ),
          )
          .orderBy(
            desc(sql`date_trunc('milliseconds', ${shownAt})`),
            desc(mailMessages.id),
          )
          .limit(PAGE + 1);

        for (const message of rows) {
          if (items.has(message.id)) continue;
          items.set(message.id, {
            id: message.id,
            threadId: message.threadId,
            subject: message.subject,
            snippet: snippet(message.body),
            senderId: message.senderMemberId,
            externalFrom: null,
            externalTo: message.externalTo,
            toIds: [],
            at: message.sentAt ?? message.updatedAt,
            unread: false,
            starred: message.senderStarred,
            archived: Boolean(message.senderArchivedAt),
            snoozedUntil: null,
            scheduledFor: message.scheduledFor,
            draft: !message.sentAt,
          });
        }
      }

      let sorted = [...items.values()].sort(
        (a, b) => +b.at - +a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
      );
      const threadCounts = new Map<string, number>();

      if (input.grouped) {
        const groupedMap = new Map<string, Item>();
        for (const item of sorted) {
          threadCounts.set(
            item.threadId,
            (threadCounts.get(item.threadId) ?? 0) + 1,
          );
          const existing = groupedMap.get(item.threadId);
          if (!existing) {
            groupedMap.set(item.threadId, { ...item });
          } else {
            if (item.unread) existing.unread = true;
            if (item.starred) existing.starred = true;
          }
        }
        sorted = [...groupedMap.values()];
      }

      const list = sorted.slice(0, PAGE);
      const last = list[list.length - 1];
      const nextCursor =
        sorted.length > PAGE && last
          ? `${last.at.toISOString()}|${last.id}`
          : null;
      const listIds = list.map((item) => item.id);
      const [recipients, attCounts, labelRows] = listIds.length
        ? await Promise.all([
            ctx.db
              .select({
                messageId: mailRecipients.messageId,
                memberId: mailRecipients.memberId,
                kind: mailRecipients.kind,
              })
              .from(mailRecipients)
              .where(inArray(mailRecipients.messageId, listIds)),
            ctx.db
              .select({ messageId: mailAttachments.messageId })
              .from(mailAttachments)
              .innerJoin(files, eq(files.id, mailAttachments.fileId))
              .where(
                and(
                  inArray(mailAttachments.messageId, listIds),
                  isNull(files.deletedAt),
                ),
              ),
            ctx.db
              .select({
                messageId: mailMessageLabels.messageId,
                id: mailLabels.id,
                name: mailLabels.name,
                color: mailLabels.color,
              })
              .from(mailMessageLabels)
              .innerJoin(
                mailLabels,
                eq(mailLabels.id, mailMessageLabels.labelId),
              )
              .where(
                and(
                  inArray(mailMessageLabels.messageId, listIds),
                  eq(mailMessageLabels.memberId, memberId),
                ),
              ),
          ])
        : [[], [], []];

      const hasAttSet = new Set(attCounts.map((r) => r.messageId));
      const labelsByMsg = new Map<
        string,
        { id: string; name: string; color: string }[]
      >();
      for (const row of labelRows) {
        const arr = labelsByMsg.get(row.messageId) ?? [];
        arr.push({ id: row.id, name: row.name, color: row.color });
        labelsByMsg.set(row.messageId, arr);
      }

      for (const row of recipients) {
        if (row.kind === "to")
          items.get(row.messageId)?.toIds.push(row.memberId);
      }

      const names = await nameMap(ctx, [
        ...new Set(
          list.flatMap((item) => [
            ...(item.senderId ? [item.senderId] : []),
            ...item.toIds,
          ]),
        ),
      ]);
      const label = (id: string | null) =>
        (id && names.get(id)?.name) || "Someone";

      return {
        items: list.map((item) => ({
          id: item.id,
          threadId: item.threadId,
          subject: item.subject || "(no subject)",
          snippet: item.snippet,
          from: item.externalFrom
            ? item.externalFrom
            : item.senderId === memberId
              ? "Me"
              : label(item.senderId),
          to: [...item.toIds.map(label), ...item.externalTo],
          at: item.at.toISOString(),
          unread: item.unread,
          starred: item.starred,
          archived: item.archived,
          snoozedUntil: item.snoozedUntil
            ? item.snoozedUntil.toISOString()
            : null,
          scheduledFor: item.scheduledFor
            ? item.scheduledFor.toISOString()
            : null,
          draft: item.draft,
          hasAttachments: hasAttSet.has(item.id),
          labels: labelsByMsg.get(item.id) ?? [],
          threadCount: threadCounts.get(item.threadId) ?? 1,
        })),
        nextCursor,
      };
    }),

  /** How many unread messages are waiting in the inbox. */
};
