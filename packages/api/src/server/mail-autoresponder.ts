import { randomUUID } from "node:crypto";

import {
  and,
  eq,
  inArray,
  isNull,
  lte,
  gte,
  ne,
  or,
  sql,
} from "@kyren/db/drizzle";
import {
  mailAutoResponders,
  mailMessages,
  mailRecipients,
  members,
  users,
} from "@kyren/db/schema";

import type { DbHandle } from "./access";
import { publishOrgEvent } from "./event-bus";
import { deliverExternalMail } from "./mail-external";

/**
 * Sends at most one vacation / out-of-office auto-reply per thread for any
 * recipient with an active `mailAutoResponders` rule. Never triggers on
 * messages already flagged `isAutoReply = true`.
 */
export async function sendAutoRepliesForMessage(
  db: DbHandle,
  params: {
    organizationId: string;
    threadId: string;
    senderMemberId: string | null;
    externalFromEmail?: string | null;
    externalMessageId?: string | null;
    subject: string;
    recipientMemberIds: string[];
    isAutoReply?: boolean;
  },
) {
  if (params.isAutoReply || !params.recipientMemberIds.length) return;
  if (!params.senderMemberId && !params.externalFromEmail) return;

  const now = new Date();
  const candidates = await db
    .select({
      memberId: mailAutoResponders.memberId,
      subject: mailAutoResponders.subject,
      body: mailAutoResponders.body,
      userId: members.userId,
      name: users.name,
      email: users.email,
    })
    .from(mailAutoResponders)
    .innerJoin(members, eq(members.id, mailAutoResponders.memberId))
    .innerJoin(users, eq(users.id, members.userId))
    .where(
      and(
        eq(mailAutoResponders.organizationId, params.organizationId),
        eq(mailAutoResponders.enabled, true),
        inArray(mailAutoResponders.memberId, params.recipientMemberIds),
        params.senderMemberId
          ? ne(mailAutoResponders.memberId, params.senderMemberId)
          : undefined,
        ne(mailAutoResponders.body, ""),
        or(
          isNull(mailAutoResponders.startsAt),
          lte(mailAutoResponders.startsAt, now),
        ),
        or(
          isNull(mailAutoResponders.endsAt),
          gte(mailAutoResponders.endsAt, now),
        ),
      ),
    );

  if (!candidates.length) return;

  const alreadyReplied = await db
    .select({ senderMemberId: mailMessages.senderMemberId })
    .from(mailMessages)
    .where(
      and(
        eq(mailMessages.organizationId, params.organizationId),
        eq(mailMessages.threadId, params.threadId),
        eq(mailMessages.isAutoReply, true),
        inArray(
          mailMessages.senderMemberId,
          candidates.map((c) => c.memberId),
        ),
      ),
    );
  const repliedSet = new Set(alreadyReplied.map((r) => r.senderMemberId));

  let senderUserId: string | null = null;
  if (params.senderMemberId) {
    const [senderRow] = await db
      .select({ userId: members.userId })
      .from(members)
      .where(eq(members.id, params.senderMemberId))
      .limit(1);
    senderUserId = senderRow?.userId ?? null;
  }

  for (const responder of candidates) {
    if (repliedSet.has(responder.memberId)) continue;

    const replyId = randomUUID();
    const replySubject = responder.subject.trim()
      ? `${responder.subject.trim()}: ${params.subject || "(no subject)"}`.slice(
          0,
          300,
        )
      : `Re: ${params.subject || "(no subject)"}`.slice(0, 300);

    await db.insert(mailMessages).values({
      id: replyId,
      organizationId: params.organizationId,
      senderMemberId: responder.memberId,
      threadId: params.threadId,
      subject: replySubject,
      body: responder.body,
      externalTo: params.externalFromEmail ? [params.externalFromEmail] : [],
      externalMessageId: params.externalFromEmail
        ? `<${replyId}@kyren.mail>`
        : null,
      isAutoReply: true,
      sentAt: now,
      createdAt: now,
      updatedAt: now,
    });

    if (params.senderMemberId) {
      await db.insert(mailRecipients).values({
        messageId: replyId,
        memberId: params.senderMemberId,
        kind: "to",
      });
      if (senderUserId) {
        void publishOrgEvent(params.organizationId, {
          type: "mail.received",
          messageId: replyId,
          threadId: params.threadId,
          allowedUserIds: [senderUserId],
        });
      }
    } else if (params.externalFromEmail) {
      await deliverExternalMail(db, params.organizationId, {
        to: [params.externalFromEmail],
        fallbackReplyTo: responder.email,
        senderName: responder.name || responder.email,
        subject: replySubject,
        body: responder.body,
        messageIdHeader: `<${replyId}@kyren.mail>`,
        inReplyTo: params.externalMessageId ?? undefined,
      });
    }
  }
}
