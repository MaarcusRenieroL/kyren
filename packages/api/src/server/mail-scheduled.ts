import { and, eq, isNotNull, isNull, lte } from "@kyren/db/drizzle";
import { mailMessages, mailRecipients, members, users } from "@kyren/db/schema";

import type { DbHandle } from "./access";
import { publishOrgEvent } from "./event-bus";
import { deliverExternalMail } from "./mail-external";
import { loadEnabledModules } from "./modules";
import { organizationStatus } from "./platform-policy";

/**
 * Delivers scheduled Mail messages whose `scheduledFor` timestamp has arrived.
 * Atomically claims each row so concurrent cron runs never double-deliver.
 */
export async function deliverDueScheduledMail(
  db: DbHandle,
  organizationId?: string,
) {
  const now = new Date();
  const due = await db
    .select({
      id: mailMessages.id,
      organizationId: mailMessages.organizationId,
    })
    .from(mailMessages)
    .where(
      and(
        isNull(mailMessages.sentAt),
        isNotNull(mailMessages.scheduledFor),
        lte(mailMessages.scheduledFor, now),
        isNull(mailMessages.senderTrashedAt),
        isNull(mailMessages.senderPurgedAt),
        organizationId
          ? eq(mailMessages.organizationId, organizationId)
          : undefined,
      ),
    )
    .limit(50);

  let sent = 0;

  for (const item of due) {
    try {
      const [claimed] = await db
        .update(mailMessages)
        .set({ sentAt: now, scheduledFor: null, updatedAt: now })
        .where(
          and(
            eq(mailMessages.id, item.id),
            isNull(mailMessages.sentAt),
            isNotNull(mailMessages.scheduledFor),
          ),
        )
        .returning();

      if (!claimed) continue;

      const orgState = await organizationStatus(
        db as never,
        claimed.organizationId,
      );
      const enabled = await loadEnabledModules(
        db as never,
        claimed.organizationId,
      );
      if (orgState.suspended || !enabled.has("mail")) {
        continue;
      }

      const recipientUsers = await db
        .select({ userId: members.userId })
        .from(mailRecipients)
        .innerJoin(members, eq(members.id, mailRecipients.memberId))
        .where(eq(mailRecipients.messageId, claimed.id));

      const allowedUserIds = recipientUsers.map((r) => r.userId);
      if (allowedUserIds.length) {
        void publishOrgEvent(claimed.organizationId, {
          type: "mail.received",
          messageId: claimed.id,
          threadId: claimed.threadId,
          allowedUserIds,
        });
      }

      if (
        claimed.externalTo.length ||
        claimed.externalCc.length ||
        claimed.externalBcc.length
      ) {
        const [sender] = claimed.senderMemberId
          ? await db
              .select({ name: users.name, email: users.email })
              .from(members)
              .innerJoin(users, eq(users.id, members.userId))
              .where(eq(members.id, claimed.senderMemberId))
              .limit(1)
          : [];

        await deliverExternalMail(db, claimed.organizationId, {
          to: claimed.externalTo,
          cc: claimed.externalCc,
          bcc: claimed.externalBcc,
          fallbackReplyTo: sender?.email,
          senderName: sender?.name || sender?.email || "Kyren Mail",
          subject: claimed.subject,
          body: claimed.body,
          messageIdHeader:
            claimed.externalMessageId ?? `<${claimed.id}@kyren.mail>`,
        });
      }

      sent += 1;
    } catch (error) {
      console.error("[mail] scheduled delivery failed", error);
    }
  }

  return sent;
}
