import type { db as database } from "@kyren/db";
import { eq } from "@kyren/db/drizzle";
import { mailInboxes } from "@kyren/db/schema";

import type { DbHandle } from "./access";
import { enqueueJob, registerJobHandler } from "./jobs";

export type ExternalMailPayload = {
  to: string[];
  cc?: string[];
  bcc?: string[];
  replyTo?: string;
  senderName: string;
  subject: string;
  body: string;
  messageIdHeader?: string;
  inReplyTo?: string;
};

type OrgMailer = (mail: ExternalMailPayload) => Promise<void>;

let override: OrgMailer | null = null;

/** Replaces external org-mail delivery (tests); null restores Resend. */
export function setOrgMailer(mailer: OrgMailer | null) {
  override = mailer;
}

async function realMailer(mail: ExternalMailPayload) {
  const filterTest = (list?: string[]) =>
    (list ?? []).filter((addr) => !addr.toLowerCase().endsWith(".test"));

  const to = filterTest(mail.to);
  const cc = filterTest(mail.cc);
  const bcc = filterTest(mail.bcc);

  if (!to.length && !cc.length && !bcc.length) return;

  const { sendOrgMailEmail } = await import("@kyren/auth");

  await sendOrgMailEmail({
    ...mail,
    to: to.length ? to : cc.length ? cc : bcc,
    cc: to.length ? cc : cc.length ? undefined : undefined,
    bcc: to.length || cc.length ? bcc : undefined,
  });
}

registerJobHandler("org_mail", async (payload) => {
  await (override ?? realMailer)(payload as unknown as ExternalMailPayload);
});

/**
 * Delivers an internal Mail message to external email recipients via Resend.
 * Failures are logged and queued for retry so sending never blocks.
 */
export async function deliverExternalMail(
  db: DbHandle,
  organizationId: string,
  payload: Omit<ExternalMailPayload, "replyTo"> & { fallbackReplyTo?: string },
) {
  if (!payload.to.length && !payload.cc?.length && !payload.bcc?.length) {
    return;
  }

  const [inbox] = await db
    .select({ replyToAddress: mailInboxes.replyToAddress })
    .from(mailInboxes)
    .where(eq(mailInboxes.organizationId, organizationId))
    .limit(1);

  const mail: ExternalMailPayload = {
    to: payload.to,
    cc: payload.cc,
    bcc: payload.bcc,
    replyTo: inbox?.replyToAddress || payload.fallbackReplyTo,
    senderName: payload.senderName,
    subject: payload.subject,
    body: payload.body,
    messageIdHeader: payload.messageIdHeader,
    inReplyTo: payload.inReplyTo,
  };

  const send = override ?? realMailer;

  try {
    await send(mail);
  } catch (error) {
    console.error("[mail] could not send external email", error);
    await enqueueJob(db as unknown as typeof database, "org_mail", mail).catch(
      () => undefined,
    );
  }
}
