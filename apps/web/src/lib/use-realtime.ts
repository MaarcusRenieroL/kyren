"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import type { RealtimeEvent } from "@kyren/api/server";

import { apiPath } from "./paths";

/**
 * Connects to `/api/realtime/stream` via EventSource while the tab is visible
 * and dispatches incoming organization events (plus invalidates matching React
 * Query caches). Falls back gracefully if EventSource is unavailable.
 */
export function useRealtime(onEvent?: (event: RealtimeEvent) => void) {
  const queryClient = useQueryClient();
  const handlerRef = useRef(onEvent);

  useEffect(() => {
    handlerRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    let source: EventSource | null = null;
    let closed = false;

    const connect = () => {
      if (closed || source || document.visibilityState === "hidden") {
        return;
      }

      source = new EventSource(apiPath("/api/realtime/stream"));
      source.onmessage = (message) => {
        try {
          const event = JSON.parse(message.data) as RealtimeEvent;

          handlerRef.current?.(event);

          if (event.type === "task.updated") {
            void queryClient.invalidateQueries({ queryKey: [["task"]] });
          } else if (event.type === "notification.created") {
            void queryClient.invalidateQueries({
              queryKey: [["notification"]],
            });
          } else if (event.type === "chat.message") {
            void queryClient.invalidateQueries({ queryKey: [["chat"]] });
          } else if (event.type === "whiteboard.updated") {
            void queryClient.invalidateQueries({
              queryKey: [["whiteboard"]],
            });
          }
        } catch {
          // Ignore malformed event payloads.
        }
      };
    };

    const disconnect = () => {
      if (source) {
        source.close();
        source = null;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        disconnect();
      } else {
        connect();
      }
    };

    connect();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      disconnect();
    };
  }, [queryClient]);
}
