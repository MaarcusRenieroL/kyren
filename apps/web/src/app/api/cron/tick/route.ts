import { timingSafeEqual } from "node:crypto";

import { reportError, runChatJobs } from "@kyren/api/server";
import { db } from "@kyren/db";

import { maintenanceResponse } from "../../../../lib/maintenance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sameSecret(given: string | null, secret: string) {
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(given ?? "");

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Unified background tick for due scheduled chat messages, meeting reminders,
 * recurring tasks, webhook deliveries, and queued jobs. Protected by `CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;

  if (!secret || !sameSecret(request.headers.get("authorization"), secret)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const paused = await maintenanceResponse();

  if (paused) return paused;

  try {
    const result = await runChatJobs(
      db as unknown as Parameters<typeof runChatJobs>[0],
      {},
    );

    return Response.json(result);
  } catch (error) {
    await reportError("cron", error);

    return Response.json({ error: "Failed" }, { status: 500 });
  }
}
