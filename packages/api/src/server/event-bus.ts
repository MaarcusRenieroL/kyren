import { getRedis, getRedisSubscriber } from "./redis";

export type RealtimeEvent = (
  | {
      type: "chat.message";
      channelId: string;
      messageId: string;
      parentId?: string | null;
    }
  | { type: "chat.typing"; channelId: string; memberId: string }
  | { type: "notification.created"; userId?: string }
  | { type: "task.updated"; projectId: string; taskKey?: string }
  | { type: "whiteboard.updated"; boardId: string }
  | { type: "mail.received"; messageId: string; threadId: string }
  | { type: "access.changed"; userId?: string }
) & {
  /** Optional explicit user audience; when set, SSE only delivers to listed users. */
  allowedUserIds?: readonly string[];
};

type EventListener = (event: RealtimeEvent) => void;

type BusGlobals = typeof globalThis & {
  __kyrenEventListeners?: Map<string, Set<EventListener>>;
  __kyrenEventChannels?: Set<string>;
  __kyrenRedisWired?: boolean;
};

const g = globalThis as BusGlobals;

function listenerMap(): Map<string, Set<EventListener>> {
  if (!g.__kyrenEventListeners) {
    g.__kyrenEventListeners = new Map();
  }

  return g.__kyrenEventListeners;
}

function desiredChannels(): Set<string> {
  if (!g.__kyrenEventChannels) {
    g.__kyrenEventChannels = new Set();
  }

  return g.__kyrenEventChannels;
}

function channelName(organizationId: string): string {
  return `kyren:org:${organizationId}`;
}

function dispatchLocal(channel: string, event: RealtimeEvent): void {
  const listeners = listenerMap().get(channel);

  if (!listeners || listeners.size === 0) {
    return;
  }

  for (const listener of [...listeners]) {
    try {
      listener(event);
    } catch {
      // Isolate individual listener failures so one bad subscriber cannot block others.
    }
  }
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

      dispatchLocal(channel, event);
    } catch {
      // Ignore malformed payloads.
    }
  });

  // Re-subscribe all active channels if the Redis connection drops and reconnects.
  sub.on("ready", () => {
    const channels = [...desiredChannels()];

    if (channels.length > 0) {
      void sub.subscribe(...channels).catch(() => {});
    }
  });
}

/** Publishes an organization-scoped real-time event via Redis Pub/Sub or local fanout. */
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

  dispatchLocal(channel, event);
}

/** Subscribes to organization-scoped real-time events and returns an unsubscribe handle. */
export function subscribeOrgEvents(
  organizationId: string,
  listener: EventListener,
): () => void {
  const channel = channelName(organizationId);
  const map = listenerMap();
  const channels = desiredChannels();
  const sub = getRedisSubscriber();

  let set = map.get(channel);

  if (!set) {
    set = new Set();
    map.set(channel, set);
  }

  const wasEmpty = set.size === 0;

  set.add(listener);

  if (sub) {
    ensureRedisBridge();
    if (wasEmpty) {
      channels.add(channel);
      void sub.subscribe(channel).catch(() => {});
    }
  }

  return () => {
    const current = map.get(channel);

    if (!current) {
      return;
    }

    current.delete(listener);

    if (current.size === 0) {
      map.delete(channel);
      channels.delete(channel);

      if (sub) {
        void sub.unsubscribe(channel).catch(() => {});
      }
    }
  };
}
