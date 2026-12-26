import { clientIpFrom } from "@kyren/audit/server";
import { hit, portalReply, portalView } from "@kyren/api/server";
import { maintenanceResponse } from "~/src/lib/maintenance";
import { BodyTooLargeError, readLimited } from "~/src/lib/read-limited";
import { db } from "@kyren/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

const TOKEN = /^[0-9a-f]{64}$/;

async function limited(
  request: Request,
  token: string,
  scope: string,
  max: number,
) {
  const ip = clientIpFrom(request.headers) ?? "unknown";
  const ipResult = await hit(db, `portal-${scope}-ip:${ip}`, {
    max: max * 2,
    windowMs: 60_000,
  });

  if (!ipResult.allowed) {
    return Response.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: {
          ...noStore,
          "retry-after": String(ipResult.retryAfterSeconds),
        },
      },
    );
  }

  const result = await hit(db, `portal-${scope}:${token.slice(0, 16)}:${ip}`, {
    max,
    windowMs: 60_000,
  });

  return result.allowed
    ? null
    : Response.json(
        { error: "Too many requests" },
        {
          status: 429,
          headers: {
            ...noStore,
            "retry-after": String(result.retryAfterSeconds),
          },
        },
      );
}

/** The requester's view of their ticket. Unknown links look the same as missing ones. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  if (!TOKEN.test(token)) {
    return Response.json(
      { error: "Not found" },
      { status: 404, headers: noStore },
    );
  }
  const blocked = await limited(request, token, "read", 60);

  if (blocked) return blocked;

  const view = await portalView(db, token);

  return view
    ? Response.json(view, { headers: noStore })
    : Response.json({ error: "Not found" }, { status: 404, headers: noStore });
}

/** The requester's answer. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const paused = await maintenanceResponse();

  if (paused) return paused;
  if (!TOKEN.test(token)) {
    return Response.json(
      { error: "Not found" },
      { status: 404, headers: noStore },
    );
  }
  const blocked = await limited(request, token, "write", 10);

  if (blocked) return blocked;

  let raw: string;
  try {
    raw = new TextDecoder().decode(await readLimited(request, 64 * 1024));
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return Response.json(
        { error: "Too large" },
        { status: 413, headers: noStore },
      );
    }
    throw error;
  }

  let body = "";

  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed === null ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
      return Response.json(
        { error: "Expected JSON" },
        { status: 400, headers: noStore },
      );
    }
    const obj = parsed as { body?: unknown };
    body = typeof obj.body === "string" ? obj.body : "";
  } catch {
    return Response.json(
      { error: "Expected JSON" },
      { status: 400, headers: noStore },
    );
  }

  const result = await portalReply(
    db as unknown as Parameters<typeof portalReply>[0],
    token,
    body,
  );

  return result.ok
    ? Response.json({ ok: true }, { headers: noStore })
    : Response.json({ error: "Not found" }, { status: 404, headers: noStore });
}
