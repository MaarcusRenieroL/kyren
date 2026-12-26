import { db } from "@kyren/db";
import { emailSuppressions } from "@kyren/db/schema";

import { BodyTooLargeError, readLimited } from "../../../../lib/read-limited";
import { verifySignature } from "../../../../lib/webhook-signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 1_048_576;

type EmailEvent = {
  type?: string;
  data?: { to?: string[] | string; bounce?: { type?: string } };
};

/**
 * Bounces and spam complaints from the email provider. A hard bounce or a
 * complaint puts the address on the suppression list; Kyren stops mailing it.
 */
export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  let body: string;

  try {
    body = new TextDecoder().decode(await readLimited(request, MAX_BODY_BYTES));
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return new Response(null, { status: 413 });
    }
    throw error;
  }

  if (!secret || !verifySignature(secret, request.headers, body)) {
    return new Response(null, { status: 401 });
  }

  let event: EmailEvent;

  try {
    event = JSON.parse(body) as EmailEvent;
  } catch {
    return new Response(null, { status: 400 });
  }

  const hardBounce =
    event.type === "email.bounced" &&
    (event.data?.bounce?.type ?? "Permanent").toLowerCase() !== "transient";
  const reason =
    event.type === "email.complained"
      ? "complained"
      : hardBounce
        ? "bounced"
        : null;

  if (reason) {
    const to = event.data?.to ?? [];
    const addresses = Array.from(
      new Set(
        (Array.isArray(to) ? to : [to])
          .filter((address): address is string => typeof address === "string")
          .map((address) => {
            const angled = /<([^>]+)>/.exec(address);
            return (angled ? angled[1]! : address).trim().toLowerCase();
          })
          .filter((address) => address.includes("@")),
      ),
    );

    if (addresses.length) {
      await db
        .insert(emailSuppressions)
        .values(addresses.map((email) => ({ email, reason })))
        .onConflictDoUpdate({
          target: emailSuppressions.email,
          set: { reason },
        });
    }
  }

  return new Response(null, { status: 204 });
}
