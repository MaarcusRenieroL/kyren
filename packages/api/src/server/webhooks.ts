import { createHmac, randomBytes } from "node:crypto";

import { and, asc, eq, inArray, lte, sql } from "@kyren/db/drizzle";
import type { db as Database } from "@kyren/db";
import {
  webhookDeliveries,
  webhookEndpoints,
  type ActivityEvent,
} from "@kyren/db/schema";

import { postSafely } from "./chat-unfurl";
import { runWithConcurrency } from "./resilience";

type Handle = Pick<typeof Database, "select" | "insert"> &
  Partial<Pick<typeof Database, "transaction">>;

/** Waits between attempts: 1 minute, then growing, six tries in all. */
const backoffMinutes = [1, 5, 30, 120, 360];
const maxAttempts = backoffMinutes.length + 1;

export function generateWebhookSecret() {
  return `whsec_${randomBytes(24).toString("base64url")}`;
}

/** The signature a receiver recomputes: HMAC-SHA256 of "<time>.<body>". */
export function signWebhook(secret: string, timestamp: number, body: string) {
  return `v1=${createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex")}`;
}

/**
 * What a receiver is told. It names what happened and to what, never the
 * content, so a webhook cannot expose a private project's titles; receivers
 * read details through the API with a key.
 */
export function webhookPayload(event: ActivityEvent) {
  return {
    id: event.id,
    type: event.action,
    createdAt: event.createdAt.toISOString(),
    organizationId: event.organizationId,
    actorUserId: event.actorUserId,
    target: { type: event.targetType, id: event.targetId },
  };
}

/**
 * Queues the event for every endpoint that wants it. It runs in the same
 * transaction as the change, so an event is queued if and only if it happened,
 * and a failure here cannot undo the change (it runs in a savepoint).
 */
export async function enqueueWebhooks(handle: Handle, event: ActivityEvent) {
  const work = async (tx: Handle) => {
    const endpoints = await tx
      .select({ id: webhookEndpoints.id })
      .from(webhookEndpoints)
      .where(
        and(
          eq(webhookEndpoints.organizationId, event.organizationId),
          eq(webhookEndpoints.enabled, true),
          sql`(jsonb_exists(${webhookEndpoints.events}, ${event.action}) or jsonb_exists(${webhookEndpoints.events}, '*'))`,
        ),
      );

    if (!endpoints.length) return;

    await tx.insert(webhookDeliveries).values(
      endpoints.map((endpoint) => ({
        endpointId: endpoint.id,
        organizationId: event.organizationId,
        event: event.action,
        payload: webhookPayload(event),
      })),
    );
  };

  try {
    if (handle.transaction) {
      await handle.transaction((tx) => work(tx as unknown as Handle));
    } else {
      await work(handle);
    }
  } catch (error) {
    console.error("[webhooks] could not queue an event", error);
  }
}

type Send = (
  url: string,
  body: string,
  headers: Record<string, string>,
) => Promise<number>;

/**
 * Sends what is due. Each row is leased for a few minutes before it is sent,
 * so two workers never send the same delivery, and a crash just retries it.
 */
export async function deliverDueWebhooks(
  db: typeof Database,
  options: {
    send?: Send;
    limit?: number;
    now?: Date;
    /** Only this organization's deliveries. */
    organizationId?: string;
  } = {},
) {
  const send =
    options.send ?? ((url, body, headers) => postSafely(url, body, headers));
  const now = options.now ?? new Date();
  const due = await db
    .select({ id: webhookDeliveries.id })
    .from(webhookDeliveries)
    .where(
      and(
        eq(webhookDeliveries.status, "pending"),
        lte(webhookDeliveries.nextAttemptAt, now),
        options.organizationId
          ? eq(webhookDeliveries.organizationId, options.organizationId)
          : undefined,
      ),
    )
    .orderBy(asc(webhookDeliveries.nextAttemptAt))
    .limit(options.limit ?? 25);

  let delivered = 0;
  let failed = 0;

  if (due.length === 0) {
    return { delivered, failed };
  }

  const attemptNow = options.now ?? new Date();
  const leaseUntil = new Date(attemptNow.getTime() + 5 * 60_000);
  const claimed = await db
    .update(webhookDeliveries)
    .set({ nextAttemptAt: leaseUntil })
    .where(
      and(
        inArray(
          webhookDeliveries.id,
          due.map((row) => row.id),
        ),
        eq(webhookDeliveries.status, "pending"),
        lte(webhookDeliveries.nextAttemptAt, attemptNow),
      ),
    )
    .returning();

  if (claimed.length === 0) {
    return { delivered, failed };
  }

  const endpointIds = [...new Set(claimed.map((c) => c.endpointId))];
  const endpointRows = await db
    .select()
    .from(webhookEndpoints)
    .where(inArray(webhookEndpoints.id, endpointIds));
  const endpointsById = new Map(endpointRows.map((ep) => [ep.id, ep]));

  await runWithConcurrency(claimed, 5, async (item) => {
    const endpoint = endpointsById.get(item.endpointId);

    if (!endpoint || !endpoint.enabled) {
      await db
        .update(webhookDeliveries)
        .set({ status: "failed", lastError: "Endpoint removed or turned off." })
        .where(eq(webhookDeliveries.id, item.id));
      return;
    }

    const body = JSON.stringify(item.payload);
    const timestamp = Math.floor(attemptNow.getTime() / 1000);
    const attempts = item.attempts + 1;
    let status: number | null = null;
    let error: string | null = null;

    try {
      status = await send(endpoint.url, body, {
        "content-type": "application/json",
        "user-agent": "Kyren-Webhooks/1.0",
        "x-kyren-event": item.event,
        "x-kyren-delivery": item.id,
        "x-kyren-signature": `t=${timestamp},${signWebhook(endpoint.secret, timestamp, body)}`,
      });
    } catch (caught) {
      error = caught instanceof Error ? caught.message.slice(0, 300) : "Failed";
    }

    if (status !== null && status >= 200 && status < 300) {
      await db
        .update(webhookDeliveries)
        .set({
          status: "delivered",
          attempts,
          responseStatus: status,
          lastError: null,
          deliveredAt: new Date(),
        })
        .where(eq(webhookDeliveries.id, item.id));
      delivered += 1;
      return;
    }

    const exhausted = attempts >= maxAttempts;

    await db
      .update(webhookDeliveries)
      .set({
        status: exhausted ? "failed" : "pending",
        attempts,
        responseStatus: status,
        lastError: error ?? `The receiver answered ${status}.`,
        nextAttemptAt: new Date(
          attemptNow.getTime() + (backoffMinutes[attempts - 1] ?? 360) * 60_000,
        ),
      })
      .where(eq(webhookDeliveries.id, item.id));
    failed += 1;
  });

  return { delivered, failed };
}
