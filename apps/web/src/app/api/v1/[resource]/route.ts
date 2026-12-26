import {
  apiKeyCaller,
  authenticateApiKey,
  bearerToken,
} from "@kyren/api/server";
import { db } from "@kyren/db";
import { hit } from "@kyren/db/rate-limit";
import { TRPCError } from "@trpc/server";

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 200;

function parseLimit(url: string): number {
  const raw = new URL(url).searchParams.get("limit");
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_LIMIT;
  }

  return Math.min(parsed, MAX_LIMIT);
}

function trpcCodeToHttpStatus(code: TRPCError["code"]): number {
  switch (code) {
    case "UNAUTHORIZED":
      return 401;
    case "FORBIDDEN":
      return 403;
    case "NOT_FOUND":
      return 404;
    case "BAD_REQUEST":
    case "PARSE_ERROR":
      return 400;
    case "CONFLICT":
      return 409;
    case "PRECONDITION_FAILED":
      return 412;
    case "PAYLOAD_TOO_LARGE":
      return 413;
    case "TOO_MANY_REQUESTS":
      return 429;
    case "SERVICE_UNAVAILABLE":
      return 503;
    default:
      return 500;
  }
}

// Read-only public API. Each key acts as the person who made it.
const readers = {
  tasks: (caller: NonNullable<Awaited<ReturnType<typeof apiKeyCaller>>>) =>
    caller.task.getTasksByOrgId({}),
  projects: (caller: NonNullable<Awaited<ReturnType<typeof apiKeyCaller>>>) =>
    caller.project.getProjectsByOrgId(),
} as const;

const json = (body: unknown, status: number, headers?: HeadersInit) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });

export async function GET(
  request: Request,
  { params }: { params: Promise<{ resource: string }> },
) {
  const { resource } = await params;
  const token = bearerToken(request.headers);
  const owner = token ? await authenticateApiKey(db, token) : null;

  if (!owner) {
    return json({ error: "Invalid or missing API key." }, 401, {
      "WWW-Authenticate": "Bearer",
    });
  }

  const limit = await hit(db, `api-key:${owner.keyId}`, {
    max: 120,
    windowMs: 60_000,
  });

  if (!limit.allowed) {
    return json({ error: "Too many requests." }, 429, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  if (!Object.hasOwn(readers, resource)) {
    return json({ error: "Unknown resource." }, 404);
  }

  const caller = await apiKeyCaller(owner, request.headers);

  if (!caller) return json({ error: "Invalid or missing API key." }, 401);

  try {
    const limitParam = parseLimit(request.url);
    const rawData = await readers[resource as keyof typeof readers](caller);
    const data = Array.isArray(rawData)
      ? rawData.slice(0, limitParam)
      : rawData;

    return json({ data }, 200);
  } catch (error) {
    if (error instanceof TRPCError) {
      return json({ error: error.message }, trpcCodeToHttpStatus(error.code));
    }

    console.error("API request failed", error);

    return json({ error: "Something went wrong." }, 500);
  }
}
