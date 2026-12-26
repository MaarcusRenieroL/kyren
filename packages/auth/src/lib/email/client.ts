import { Resend } from "resend";
import { authEnv } from "../env";
import { db } from "@kyren/db";
import { inArray } from "@kyren/db/drizzle";
import { emailSuppressions } from "@kyren/db/schema";

export const resend = new Resend(authEnv.RESEND_API_KEY);

export type Message = Parameters<typeof resend.emails.send>[0];

/**
 * Sends through Resend, except to addresses that bounced or reported spam
 * (see the email events webhook): mailing them again harms deliverability.
 */
export async function send(message: Message) {
  const recipients = [
    ...new Set(
      (Array.isArray(message.to) ? message.to : [message.to])
        .map((address) => address.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];

  if (recipients.length === 0) {
    return;
  }

  const blocked = await db
    .select({ email: emailSuppressions.email })
    .from(emailSuppressions)
    .where(inArray(emailSuppressions.email, recipients));

  const blockedSet = new Set(blocked.map((row) => row.email.toLowerCase()));
  const allowed = recipients.filter((address) => !blockedSet.has(address));

  if (allowed.length === 0) {
    console.warn(
      JSON.stringify({ level: "warn", scope: "email", skipped: "suppressed" }),
    );
    return;
  }

  const { error } = await resend.emails.send({
    ...message,
    to: allowed,
  } as Message);

  if (error) {
    console.error(
      JSON.stringify({
        level: "error",
        scope: "email",
        message: error.message ?? "Resend delivery failed",
      }),
    );
    throw new Error(
      `Resend delivery failed: ${error.message ?? JSON.stringify(error)}`,
    );
  }
}

export function getAppUrl() {
  return (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}
