import { auth } from "@kyren/auth";
import { db } from "@kyren/db";
import { and, eq } from "@kyren/db/drizzle";
import { members } from "@kyren/db/schema";
import {
  createPermissionContext,
  loadEnabledModules,
  requiresTwoFactor,
  subscribeOrgEvents,
  workspaceAccessBlock,
  type RealtimeEvent,
} from "@kyren/api/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const encoder = new TextEncoder();
const MAX_PENDING_EVENTS = 50;

type StreamAccess = {
  allowWhiteboardEvents: boolean;
  allowMailEvents: boolean;
  allowTaskEvents: boolean;
  viewableTaskProjects: Set<string>;
};

/**
 * Organization-scoped Server-Sent Events stream backed by Redis Pub/Sub (with
 * in-process fanout fallback when REDIS_URL is unset).
 */
export async function GET(request: Request) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  const organizationId = session?.session?.activeOrganizationId;

  if (!session?.user?.id || !organizationId) {
    return new Response("Unauthorized", { status: 401 });
  }

  if (session.user.emailVerified === false) {
    return new Response("Forbidden", { status: 403 });
  }

  const userId = session.user.id;
  const twoFactorEnabled = Boolean(session.user.twoFactorEnabled);

  const loadStreamAccess = async (): Promise<StreamAccess | null> => {
    const [member] = await db
      .select({ id: members.id })
      .from(members)
      .where(
        and(
          eq(members.organizationId, organizationId),
          eq(members.userId, userId),
        ),
      )
      .limit(1);

    if (!member) {
      return null;
    }

    const perms = createPermissionContext(db, organizationId, userId);
    const [
      twoFactorNeeded,
      block,
      enabledModules,
      canViewWhiteboards,
      canViewMail,
      viewableTaskProjectIds,
    ] = await Promise.all([
      twoFactorEnabled
        ? Promise.resolve(false)
        : requiresTwoFactor(db, organizationId),
      workspaceAccessBlock(db, organizationId, request.headers),
      loadEnabledModules(db, organizationId),
      perms.can("whiteboards.view"),
      perms.can("mail.view"),
      perms.viewableProjectIds("tasks.view"),
    ]);

    if (twoFactorNeeded || block) {
      return null;
    }

    const allowTaskEvents = enabledModules.has("tasks");

    return {
      allowWhiteboardEvents:
        enabledModules.has("whiteboards") && canViewWhiteboards,
      allowMailEvents: enabledModules.has("mail") && canViewMail,
      allowTaskEvents,
      viewableTaskProjects: allowTaskEvents
        ? new Set(viewableTaskProjectIds)
        : new Set<string>(),
    };
  };

  const initialAccess = await loadStreamAccess();

  if (!initialAccess) {
    return new Response("Forbidden", { status: 403 });
  }

  let cleanup: (() => void) | undefined;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let seq = 0;
      let access: StreamAccess = initialAccess;
      let refreshing = false;
      let needsRefreshAgain = false;
      const pendingEvents: RealtimeEvent[] = [];
      let unsubscribe: () => void = () => {};

      const close = () => {
        if (closed) {
          return;
        }
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      };

      const heartbeat = setInterval(() => {
        sendRaw(": ping\n\n", false);
      }, 25_000);

      const sendRaw = (chunk: string, critical = true) => {
        if (closed) {
          return;
        }
        if (
          !critical &&
          controller.desiredSize !== null &&
          controller.desiredSize <= 0
        ) {
          return;
        }
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          close();
        }
      };

      const deliverEvent = (event: RealtimeEvent) => {
        if (closed || event.type === "access.changed") {
          return;
        }
        // Never leak user-targeted notifications or audience-restricted events.
        if (
          event.type === "notification.created" &&
          event.userId &&
          event.userId !== userId
        ) {
          return;
        }
        if (event.allowedUserIds && !event.allowedUserIds.includes(userId)) {
          return;
        }
        if (
          event.type === "whiteboard.updated" &&
          !access.allowWhiteboardEvents
        ) {
          return;
        }
        if (event.type === "mail.received" && !access.allowMailEvents) {
          return;
        }
        if (
          event.type === "task.updated" &&
          (!access.allowTaskEvents ||
            (event.projectId &&
              !access.viewableTaskProjects.has(event.projectId)))
        ) {
          return;
        }

        seq += 1;
        sendRaw(`id: ${seq}\ndata: ${JSON.stringify(event)}\n\n`);
      };

      const triggerAccessRefresh = async () => {
        if (closed) {
          return;
        }
        if (refreshing) {
          needsRefreshAgain = true;
          return;
        }

        refreshing = true;
        try {
          do {
            needsRefreshAgain = false;
            const nextAccess = await loadStreamAccess();

            if (!nextAccess || closed) {
              close();
              return;
            }
            access = nextAccess;
          } while (needsRefreshAgain && !closed);
        } catch {
          close();
          return;
        } finally {
          refreshing = false;
        }

        const queued = pendingEvents.splice(0, pendingEvents.length);

        for (const queuedEvent of queued) {
          deliverEvent(queuedEvent);
        }
      };

      sendRaw(": connected\n\n");

      unsubscribe = subscribeOrgEvents(organizationId, (event) => {
        if (event.type === "access.changed") {
          if (!event.userId || event.userId === userId) {
            void triggerAccessRefresh();
          }
          return;
        }

        if (refreshing) {
          if (pendingEvents.length < MAX_PENDING_EVENTS) {
            pendingEvents.push(event);
          }
          return;
        }

        deliverEvent(event);
      });

      cleanup = close;
      request.signal.addEventListener("abort", close, { once: true });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
