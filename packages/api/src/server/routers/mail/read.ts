import { TRPCError } from "@trpc/server";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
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
import { procedure, visibleMessage, nameMap } from "./helpers";

export const mailReadProcedures = {
  unread: procedure("mail.view").query(async ({ ctx }) => {
    const memberId = await currentMemberId(ctx);
    const now = new Date();
    const [row] = await ctx.db
      .select({ count: sql<number>`count(*)::int` })
      .from(mailRecipients)
      .innerJoin(mailMessages, eq(mailMessages.id, mailRecipients.messageId))
      .where(
        and(
          eq(mailRecipients.memberId, memberId),
          eq(mailMessages.organizationId, ctx.activeOrganization.id),
          isNull(mailRecipients.readAt),
          isNull(mailRecipients.archivedAt),
          or(
            isNull(mailRecipients.snoozedUntil),
            lte(mailRecipients.snoozedUntil, now),
          ),
          isNull(mailRecipients.trashedAt),
          isNull(mailRecipients.purgedAt),
          isNotNull(mailMessages.sentAt),
        ),
      );

    return { count: row?.count ?? 0 };
  }),

  /** Folder counts for sidebar badges. */
  counts: procedure("mail.view").query(async ({ ctx }) => {
    const memberId = await currentMemberId(ctx);
    const now = new Date();
    const [inboxRow, draftsRow, scheduledRow, snoozedRow] = await Promise.all([
      ctx.db
        .select({ count: sql<number>`count(*)::int` })
        .from(mailRecipients)
        .innerJoin(mailMessages, eq(mailMessages.id, mailRecipients.messageId))
        .where(
          and(
            eq(mailRecipients.memberId, memberId),
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            isNull(mailRecipients.readAt),
            isNull(mailRecipients.archivedAt),
            or(
              isNull(mailRecipients.snoozedUntil),
              lte(mailRecipients.snoozedUntil, now),
            ),
            isNull(mailRecipients.trashedAt),
            isNull(mailRecipients.purgedAt),
            isNotNull(mailMessages.sentAt),
          ),
        ),
      ctx.db
        .select({ count: sql<number>`count(*)::int` })
        .from(mailMessages)
        .where(
          and(
            eq(mailMessages.senderMemberId, memberId),
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            isNull(mailMessages.sentAt),
            isNull(mailMessages.scheduledFor),
            isNull(mailMessages.senderTrashedAt),
            isNull(mailMessages.senderPurgedAt),
          ),
        ),
      ctx.db
        .select({ count: sql<number>`count(*)::int` })
        .from(mailMessages)
        .where(
          and(
            eq(mailMessages.senderMemberId, memberId),
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            isNull(mailMessages.sentAt),
            isNotNull(mailMessages.scheduledFor),
            isNull(mailMessages.senderTrashedAt),
            isNull(mailMessages.senderPurgedAt),
          ),
        ),
      ctx.db
        .select({ count: sql<number>`count(*)::int` })
        .from(mailRecipients)
        .innerJoin(mailMessages, eq(mailMessages.id, mailRecipients.messageId))
        .where(
          and(
            eq(mailRecipients.memberId, memberId),
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            isNotNull(mailRecipients.snoozedUntil),
            gt(mailRecipients.snoozedUntil, now),
            isNull(mailRecipients.trashedAt),
            isNull(mailRecipients.purgedAt),
            isNotNull(mailMessages.sentAt),
          ),
        ),
    ]);

    return {
      inboxUnread: inboxRow[0]?.count ?? 0,
      drafts: draftsRow[0]?.count ?? 0,
      scheduled: scheduledRow[0]?.count ?? 0,
      snoozed: snoozedRow[0]?.count ?? 0,
    };
  }),

  /** People who can be addressed. */
  people: procedure("mail.view").query(async ({ ctx }) => {
    const memberId = await currentMemberId(ctx);
    const rows = await ctx.db
      .select({ id: members.id, name: users.name, email: users.email })
      .from(members)
      .innerJoin(users, eq(users.id, members.userId))
      .where(eq(members.organizationId, ctx.activeOrganization.id))
      .orderBy(asc(users.name));

    return rows.map((row) => ({ ...row, isMe: row.id === memberId }));
  }),

  /** One conversation as the caller can see it; marks it read. */
  get: procedure("mail.view")
    .input(z.object({ id: uuid }))
    .query(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      const first = await visibleMessage(ctx, memberId, input.id);

      if (!first) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Message not found.",
        });
      }

      const isTrashed = (item: NonNullable<typeof first>) =>
        Boolean(item.asRecipient?.trashedAt) ||
        (item.mine && Boolean(item.message.senderTrashedAt));
      const viewingTrash = isTrashed(first);

      const thread = await ctx.db
        .select({ id: mailMessages.id })
        .from(mailMessages)
        .where(
          and(
            eq(mailMessages.threadId, first.message.threadId),
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
          ),
        );
      const messages = (
        await Promise.all(
          thread.map((row) => visibleMessage(ctx, memberId, row.id)),
        )
      )
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .filter((item) => item.message.sentAt || item.message.id === input.id)
        .filter((item) => viewingTrash || !isTrashed(item))
        .sort(
          (a, b) =>
            +(a.message.sentAt ?? a.message.updatedAt) -
            +(b.message.sentAt ?? b.message.updatedAt),
        );

      const unreadIds = messages
        .filter(
          (item) =>
            item.asRecipient && !item.asRecipient.readAt && !isTrashed(item),
        )
        .map((item) => item.asRecipient!.id);

      if (unreadIds.length) {
        await ctx.db
          .update(mailRecipients)
          .set({ readAt: new Date() })
          .where(inArray(mailRecipients.id, unreadIds));
      }

      const names = await nameMap(ctx, [
        ...new Set(
          messages.flatMap((item) => [
            ...(item.message.senderMemberId
              ? [item.message.senderMemberId]
              : []),
            ...item.recipients.map((row) => row.memberId),
          ]),
        ),
      ]);
      const msgIds = messages.map((item) => item.message.id);
      const [attached, labelRows] = msgIds.length
        ? await Promise.all([
            ctx.db
              .select({
                messageId: mailAttachments.messageId,
                id: files.id,
                name: files.name,
                size: files.size,
                mimeType: files.mimeType,
              })
              .from(mailAttachments)
              .innerJoin(files, eq(files.id, mailAttachments.fileId))
              .where(
                and(
                  inArray(mailAttachments.messageId, msgIds),
                  isNull(files.deletedAt),
                ),
              )
              .orderBy(asc(mailAttachments.position)),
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
                  inArray(mailMessageLabels.messageId, msgIds),
                  eq(mailMessageLabels.memberId, memberId),
                ),
              ),
          ])
        : [[], []];
      const person = (id: string) => ({
        id,
        name: names.get(id)?.name ?? "Someone",
        email: names.get(id)?.email ?? "",
      });

      return {
        subject: first.message.subject || "(no subject)",
        messages: messages.map((item) => ({
          id: item.message.id,
          from: item.message.externalFromEmail
            ? {
                id: "",
                name:
                  item.message.externalFromName ||
                  item.message.externalFromEmail,
                email: item.message.externalFromEmail,
              }
            : item.message.senderMemberId
              ? person(item.message.senderMemberId)
              : { id: "", name: "Someone", email: "" },
          to: item.recipients
            .filter((row) => row.kind === "to")
            .map((row) => person(row.memberId)),
          cc: item.recipients
            .filter((row) => row.kind === "cc")
            .map((row) => person(row.memberId)),
          // BCC privacy: only the sender ever sees BCC recipients.
          bcc: item.mine
            ? item.recipients
                .filter((row) => row.kind === "bcc")
                .map((row) => person(row.memberId))
            : [],
          externalTo: item.message.externalTo,
          externalCc: item.message.externalCc,
          externalBcc: item.mine ? item.message.externalBcc : [],
          subject: item.message.subject,
          body: item.message.body,
          at: (item.message.sentAt ?? item.message.updatedAt).toISOString(),
          draft: !item.message.sentAt,
          mine: item.mine,
          isAutoReply: item.message.isAutoReply,
          scheduledFor: item.message.scheduledFor
            ? item.message.scheduledFor.toISOString()
            : null,
          archived: Boolean(
            item.asRecipient?.archivedAt ??
            (item.mine ? item.message.senderArchivedAt : null),
          ),
          snoozedUntil: item.asRecipient?.snoozedUntil
            ? item.asRecipient.snoozedUntil.toISOString()
            : null,
          labels: labelRows
            .filter((lbl) => lbl.messageId === item.message.id)
            .map((lbl) => ({ id: lbl.id, name: lbl.name, color: lbl.color })),
          attachments: attached
            .filter((file) => file.messageId === item.message.id)
            .map((file) => ({
              id: file.id,
              name: file.name,
              size: file.size,
              mimeType: file.mimeType,
              url: `/api/files/${file.id}`,
            })),
        })),
      };
    }),
};
