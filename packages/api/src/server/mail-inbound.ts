import { randomUUID } from "node:crypto";

import type { db as database } from "@kyren/db";
import { and, eq, inArray, sql } from "@kyren/db/drizzle";
import {
  mailInboxes,
  mailMessages,
  mailRecipients,
  members,
  users,
} from "@kyren/db/schema";

import type { DbHandle } from "./access";
import { publishOrgEvent } from "./event-bus";
import { sendAutoRepliesForMessage } from "./mail-autoresponder";
import { loadEnabledModules } from "./modules";

export type InboundOrgMail = {
  from: string;
  fromName?: string | null;
  to?: string[] | string | null;
  subject: string;
  text: string;
  messageId?: string | null;
  inReplyTo?: string | null;
  references?: string | null;
  autoSubmitted?: string | null;
};

export type InboundOrgMailResult = {
  status: "delivered" | "duplicate" | "ignored" | "unknown";
  messageId?: string;
};

type Tx = DbHandle & {
  execute: (query: ReturnType<typeof sql>) => Promise<unknown>;
};

type Db = DbHandle & {
  transaction: <T>(run: (tx: Tx) => Promise<T>) => Promise<T>;
};

function addressOf(raw: string) {
  const match =
    /<([^<>\s]+@[^<>\s]+)>/.exec(raw) ??
    /^([^\s<>]+@[^\s<>]+)$/.exec(raw.trim());
  const address = match?.[1]?.trim().toLowerCase();
  return address && address.length <= 254 ? address : null;
}

/**
 * Receives an external email posted to an organization's inbound Mail webhook
 * and delivers it into the Kyren Mail inbox of matching org members (or the
 * configured default member).
 */
export async function receiveOrgMail(
  db: Db,
  token: string,
  mail: InboundOrgMail,
): Promise<InboundOrgMailResult> {
  const [inbox] = await db
    .select()
    .from(mailInboxes)
    .where(eq(mailInboxes.token, token))
    .limit(1);

  if (!inbox?.enabled) return { status: "unknown" };

  const enabled = await loadEnabledModules(
    db as unknown as typeof database,
    inbox.organizationId,
  );
  if (!enabled.has("mail")) return { status: "unknown" };

  if (mail.autoSubmitted && mail.autoSubmitted.toLowerCase() !== "no") {
    return { status: "ignored" };
  }

  const fromEmail = addressOf(mail.from);
  if (!fromEmail) return { status: "ignored" };

  const body = mail.text.trim().slice(0, 50_000);
  if (!body) return { status: "ignored" };

  const subject = mail.subject.trim().slice(0, 300) || "(no subject)";
  const fromName =
    mail.fromName?.trim().slice(0, 120) ||
    fromEmail.split("@")[0]!.slice(0, 120);
  const extMsgId = mail.messageId?.trim().slice(0, 500) || null;

  const rawTos = Array.isArray(mail.to) ? mail.to : mail.to ? [mail.to] : [];
  const toEmails = [
    ...new Set(rawTos.map(addressOf).filter((v): v is string => Boolean(v))),
  ];

  const refIds = [
    ...(mail.inReplyTo ? [mail.inReplyTo.trim()] : []),
    ...(mail.references ? mail.references.trim().split(/\s+/) : []),
  ]
    .filter(Boolean)
    .slice(0, 20);

  let deliveredInfo: {
    messageId: string;
    threadId: string;
    userIds: string[];
    memberIds: string[];
  } | null = null;

  const result = await db.transaction(
    async (tx): Promise<InboundOrgMailResult> => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${inbox.organizationId}, 1))`,
      );

      if (extMsgId) {
        const [seen] = await tx
          .select({ id: mailMessages.id })
          .from(mailMessages)
          .where(
            and(
              eq(mailMessages.organizationId, inbox.organizationId),
              eq(mailMessages.externalMessageId, extMsgId),
            ),
          )
          .limit(1);

        if (seen) return { status: "duplicate" };
      }

      let threadId: string | null = null;
      if (refIds.length) {
        const [parent] = await tx
          .select({ threadId: mailMessages.threadId })
          .from(mailMessages)
          .where(
            and(
              eq(mailMessages.organizationId, inbox.organizationId),
              inArray(mailMessages.externalMessageId, refIds),
            ),
          )
          .limit(1);
        if (parent) threadId = parent.threadId;
      }

      let targetMembers: { memberId: string; userId: string }[] = [];
      if (toEmails.length) {
        targetMembers = await tx
          .select({ memberId: members.id, userId: members.userId })
          .from(members)
          .innerJoin(users, eq(users.id, members.userId))
          .where(
            and(
              eq(members.organizationId, inbox.organizationId),
              inArray(sql`lower(${users.email})`, toEmails),
            ),
          );
      }

      if (!targetMembers.length && inbox.defaultMemberId) {
        const [fallback] = await tx
          .select({ memberId: members.id, userId: members.userId })
          .from(members)
          .where(
            and(
              eq(members.id, inbox.defaultMemberId),
              eq(members.organizationId, inbox.organizationId),
            ),
          )
          .limit(1);
        if (fallback) targetMembers = [fallback];
      }

      if (!targetMembers.length) {
        const [owner] = await tx
          .select({ memberId: members.id, userId: members.userId })
          .from(members)
          .where(eq(members.organizationId, inbox.organizationId))
          .limit(1);
        if (owner) targetMembers = [owner];
      }

      if (!targetMembers.length) return { status: "ignored" };

      const messageId = randomUUID();
      const finalThreadId = threadId ?? messageId;
      const now = new Date();

      await tx.insert(mailMessages).values({
        id: messageId,
        organizationId: inbox.organizationId,
        senderMemberId: null,
        threadId: finalThreadId,
        subject,
        body,
        externalFromEmail: fromEmail,
        externalFromName: fromName,
        externalMessageId: extMsgId,
        externalTo: toEmails,
        sentAt: now,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(mailRecipients).values(
        targetMembers.map((m) => ({
          messageId,
          memberId: m.memberId,
          kind: "to",
        })),
      );

      deliveredInfo = {
        messageId,
        threadId: finalThreadId,
        userIds: targetMembers.map((m) => m.userId),
        memberIds: targetMembers.map((m) => m.memberId),
      };

      return { status: "delivered", messageId };
    },
  );

  if (deliveredInfo) {
    const info = deliveredInfo as {
      messageId: string;
      threadId: string;
      userIds: string[];
      memberIds: string[];
    };
    void publishOrgEvent(inbox.organizationId, {
      type: "mail.received",
      messageId: info.messageId,
      threadId: info.threadId,
      allowedUserIds: info.userIds,
    });
    await sendAutoRepliesForMessage(db, {
      organizationId: inbox.organizationId,
      threadId: info.threadId,
      senderMemberId: null,
      externalFromEmail: fromEmail,
      externalMessageId: extMsgId,
      subject,
      recipientMemberIds: info.memberIds,
    }).catch(() => undefined);
  }

  return result;
}
