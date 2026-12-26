"use client";

import { useEffect, useRef } from "react";

import type { RealtimeEvent } from "@kyren/api/server";

import { apiPath } from "./paths";

const REALTIME_DOM_EVENT = "kyren:realtime";
const CHANNEL_NAME = "kyren:realtime";
const INITIAL_RETRY_MS = 1_000;
const MAX_RETRY_MS = 30_000;

function nextBackoffMs(attempt: number): number {
  const base = Math.min(INITIAL_RETRY_MS * 2 ** attempt, MAX_RETRY_MS);

  return Math.round(base * (0.75 + Math.random() * 0.5));
}

function dispatchRealtimeEvent(
  event: RealtimeEvent,
  onEvent?: (event: RealtimeEvent) => void,
) {
  onEvent?.(event);

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<RealtimeEvent>(REALTIME_DOM_EVENT, { detail: event }),
    );
  }
}

/**
 * Connects to `/api/realtime/stream` via EventSource while the tab is visible,
 * coordinates a single connection across tabs via BroadcastChannel + Web Locks
 * when available, and uses exponential backoff with jitter on disconnects.
 */
export function useRealtime(onEvent?: (event: RealtimeEvent) => void) {
  const handlerRef = useRef(onEvent);

  useEffect(() => {
    handlerRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let lockAbort: AbortController | null = null;
    let attempt = 0;
    let closed = false;
    let stoppedAuth = false;

    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(CHANNEL_NAME)
        : null;

    const clearRetry = () => {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
    };

    const disconnect = () => {
      clearRetry();
      if (source) {
        source.close();
        source = null;
      }
    };

    const openStream = () => {
      if (
        closed ||
        stoppedAuth ||
        source ||
        document.visibilityState === "hidden"
      ) {
        return;
      }

      const streamUrl = apiPath("/api/realtime/stream");
      const es = new EventSource(streamUrl);

      source = es;

      es.onopen = () => {
        attempt = 0;
      };

      es.onmessage = (message) => {
        try {
          const event = JSON.parse(message.data) as RealtimeEvent;

          dispatchRealtimeEvent(event, handlerRef.current);
          channel?.postMessage(event);
        } catch {
          // Ignore malformed event payloads.
        }
      };

      es.onerror = () => {
        es.close();
        if (source === es) {
          source = null;
        }
        if (closed || document.visibilityState === "hidden") {
          return;
        }

        const delay = nextBackoffMs(attempt);

        attempt = Math.min(attempt + 1, 6);
        clearRetry();
        retryTimer = setTimeout(async () => {
          retryTimer = null;
          if (closed || document.visibilityState === "hidden") {
            return;
          }
          // Probe auth status before reconnecting so 401/403 sessions stop hammering.
          try {
            const probe = await fetch(streamUrl, {
              method: "HEAD",
              cache: "no-store",
            });

            if (probe.status === 401 || probe.status === 403) {
              stoppedAuth = true;

              return;
            }
          } catch {
            // Network still down; allow EventSource retry below.
          }

          openStream();
        }, delay);
      };
    };

    const acquireLeaderAndConnect = () => {
      if (closed || document.visibilityState === "hidden") {
        return;
      }

      if (typeof navigator !== "undefined" && navigator.locks?.request) {
        if (lockAbort) {
          return;
        }

        const controller = new AbortController();

        lockAbort = controller;
        void navigator.locks
          .request(
            "kyren:realtime:leader",
            { signal: controller.signal },
            async () => {
              if (closed) {
                return;
              }
              openStream();
              await new Promise<void>((resolve) => {
                controller.signal.addEventListener("abort", () => resolve(), {
                  once: true,
                });
              });
            },
          )
          .catch(() => {
            // Lock aborted on hide/unmount or unsupported environment.
          });

        return;
      }

      openStream();
    };

    const releaseLeader = () => {
      disconnect();
      if (lockAbort) {
        lockAbort.abort();
        lockAbort = null;
      }
    };

    if (channel) {
      channel.onmessage = (message: MessageEvent<RealtimeEvent>) => {
        if (!closed && message.data) {
          dispatchRealtimeEvent(message.data, handlerRef.current);
        }
      };
    }

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        releaseLeader();
      } else {
        acquireLeaderAndConnect();
      }
    };

    acquireLeaderAndConnect();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      releaseLeader();
      channel?.close();
    };
  }, []);
}

/**
 * Subscribes any component (including `useAsyncData`-based views) to live
 * `RealtimeEvent` broadcasts without opening additional SSE connections.
 */
export function useRealtimeEvent(
  types: readonly RealtimeEvent["type"][],
  handler: (event: RealtimeEvent) => void,
) {
  const handlerRef = useRef(handler);
  const typesKey = types.join(",");

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const allowed = new Set(typesKey.split(",").filter(Boolean));
    const onMessage = (event: Event) => {
      const detail = (event as CustomEvent<RealtimeEvent>).detail;

      if (detail && allowed.has(detail.type)) {
        handlerRef.current(detail);
      }
    };

    window.addEventListener(REALTIME_DOM_EVENT, onMessage);

    return () => {
      window.removeEventListener(REALTIME_DOM_EVENT, onMessage);
    };
  }, [typesKey]);
}
