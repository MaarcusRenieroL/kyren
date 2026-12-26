import { clientIpFrom } from "@kyren/audit/server";
import { hit, receiveOrgMail } from "@kyren/api/server";
import { eq } from "@kyren/db/drizzle";
import { mailInboxes } from "@kyren/db/schema";
import { db } from "@kyren/db";
import { maintenanceResponse } from "~/src/lib/maintenance";
import { BodyTooLargeError, readLimited } from "~/src/lib/read-limited";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 256 * 1024;

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.slice(0, max) : "";

const stripHtml = (html: string) =>
  html
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Inbound email webhook for an organization's Kyren Mail inbox.
 * Accepts JSON: { from, fromName?, to?, subject, text | html, messageId?, inReplyTo?, references?, autoSubmitted? }.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const paused = await maintenanceResponse();
  if (paused) return paused;

  if (!/^[0-9a-f]{48}$/.test(token)) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) {
    return Response.json({ error: "Too large" }, { status: 413 });
  }

  const ip = clientIpFrom(request.headers) ?? "unknown";
  const ipLimit = await hit(db, `inbound-mail-ip:${ip}`, {
    max: 120,
    windowMs: 60_000,
  });
  if (!ipLimit.allowed) {
    return Response.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "retry-after": String(ipLimit.retryAfterSeconds) },
      },
    );
  }

  const [inbox] = await db
    .select({ organizationId: mailInboxes.organizationId })
    .from(mailInboxes)
    .where(eq(mailInboxes.token, token))
    .limit(1);

  if (!inbox) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const limit = await hit(db, `inbound-mail:${token}`, {
    max: 120,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return Response.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "retry-after": String(limit.retryAfterSeconds) },
      },
    );
  }

  let raw: string;
  try {
    raw = new TextDecoder().decode(await readLimited(request, MAX_BODY_BYTES));
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return Response.json({ error: "Too large" }, { status: 413 });
    }
    throw error;
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Expected JSON" }, { status: 400 });
  }

  const html = text(body.html, 200_000);
  const plainText = text(body.text, 100_000);
  const to = Array.isArray(body.to)
    ? body.to.filter((v): v is string => typeof v === "string").slice(0, 50)
    : typeof body.to === "string"
      ? body.to.slice(0, 500)
      : null;

  const result = await receiveOrgMail(
    db as unknown as Parameters<typeof receiveOrgMail>[0],
    token,
    {
      from: text(body.from, 500),
      fromName: text(body.fromName, 200) || null,
      to,
      subject: text(body.subject, 1000),
      text: plainText.trim() ? plainText : html ? stripHtml(html) : "",
      messageId: text(body.messageId, 500) || null,
      inReplyTo: text(body.inReplyTo, 500) || null,
      references: text(body.references, 2000) || null,
      autoSubmitted: text(body.autoSubmitted, 100) || null,
    },
  );

  if (result.status === "unknown") {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return Response.json({
    status: result.status,
    messageId: result.messageId ?? null,
  });
}
