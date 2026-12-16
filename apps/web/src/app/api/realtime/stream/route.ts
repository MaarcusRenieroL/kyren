import { auth } from "@kyren/auth";
import { subscribeOrgEvents } from "@kyren/api/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const encoder = new TextEncoder();

/**
 * Organization-scoped Server-Sent Events stream backed by Redis Pub/Sub (with
 * in-process EventEmitter fallback when REDIS_URL is unset).
 */
export async function GET(request: Request) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  const organizationId = session?.session?.activeOrganizationId;

  if (!session?.user || !organizationId) {
    return new Response("Unauthorized", { status: 401 });
  }

  let cleanup: (() => void) | undefined;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sendRaw = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // Stream already closed.
        }
      };

      sendRaw(": connected\n\n");

      const unsubscribe = subscribeOrgEvents(organizationId, (event) => {
        sendRaw(`data: ${JSON.stringify(event)}\n\n`);
      });

      const heartbeat = setInterval(() => {
        sendRaw(": ping\n\n");
      }, 25_000);

      const close = () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      };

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
