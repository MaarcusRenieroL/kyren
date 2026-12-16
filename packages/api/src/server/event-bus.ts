import { EventEmitter } from "node:events";

import { getRedis, getRedisSubscriber } from "./redis";

export type RealtimeEvent =
  | {
      type: "chat.message";
      channelId: string;
      messageId: string;
      parentId?: string | null;
    }
  | { type: "chat.typing"; channelId: string; memberId: string }
  | { type: "notification.created"; userId?: string }
  | { type: "task.updated"; projectId: string; taskKey: string }
  | { type: "whiteboard.updated"; boardId: string };

type EventListener = (event: RealtimeEvent) => void;

type BusGlobals = typeof globalThis & {
  __kyrenEventBus?: EventEmitter;
  __kyrenRedisWired?: boolean;
};

const g = globalThis as BusGlobals;

function localBus(): EventEmitter {
  if (!g.__kyrenEventBus) {
    const emitter = new EventEmitter();

    emitter.setMaxListeners(500);
    g.__kyrenEventBus = emitter;
  }

  return g.__kyrenEventBus;
}

function channelName(organizationId: string): string {
  return `kyren:org:${organizationId}`;
}

function ensureRedisBridge(): void {
  if (g.__kyrenRedisWired) {
    return;
  }

  const sub = getRedisSubscriber();

  if (!sub) {
    return;
  }

  g.__kyrenRedisWired = true;
  sub.on("message", (channel, raw) => {
    try {
      const event = JSON.parse(raw) as RealtimeEvent;

      localBus().emit(channel, event);
    } catch {
      // Ignore malformed payloads.
    }
  });
}

/** Publishes an organization-scoped real-time event via Redis Pub/Sub or local EventEmitter. */
export async function publishOrgEvent(
  organizationId: string,
  event: RealtimeEvent,
): Promise<void> {
  const channel = channelName(organizationId);
  const redis = getRedis();

  if (redis) {
    try {
      await redis.publish(channel, JSON.stringify(event));

      return;
    } catch {
      // Fall back to local process delivery when Redis publish fails.
    }
  }

  localBus().emit(channel, event);
}

/** Subscribes to organization-scoped real-time events and returns an unsubscribe handle. */
export function subscribeOrgEvents(
  organizationId: string,
  listener: EventListener,
): () => void {
  const channel = channelName(organizationId);
  const bus = localBus();
  const sub = getRedisSubscriber();

  if (sub) {
    ensureRedisBridge();
    if (bus.listenerCount(channel) === 0) {
      void sub.subscribe(channel).catch(() => {});
    }
  }

  bus.on(channel, listener);

  return () => {
    bus.off(channel, listener);

    if (sub && bus.listenerCount(channel) === 0) {
      void sub.unsubscribe(channel).catch(() => {});
    }
  };
}
