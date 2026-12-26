"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError } from "@kyren/ui/index";

import type { NotificationItem } from "./notifications";
import { everyWhileVisible } from "~/src/lib/poll";
import { useRealtimeEvent } from "~/src/lib/use-realtime";

export type NotificationsState = "loading" | "ready" | "error";

type NotificationsValue = {
  items: NotificationItem[];
  unreadCount: number;
  state: NotificationsState;
  markingAll: boolean;
  reload: () => void;
  markAllRead: () => Promise<boolean>;
  markRead: (id: string) => Promise<boolean>;
  /** Approve or decline resolves the request, so it leaves the unread list. */
  resolve: (id: string) => void;
};

const NotificationsContext = createContext<NotificationsValue | null>(null);

// New work shows up within a minute without a reload.
const POLL_MS = 60_000;

/**
 * Notification state shared by the bell and the inbox. In the workspace the
 * items come from the server (assignments, comments, mentions) and read marks
 * are saved there. The dev gallery passes `initial` and stays local.
 */
export function NotificationsProvider({
  initial,
  children,
}: {
  initial?: NotificationItem[];
  children: ReactNode;
}) {
  const trpc = useTrpcClient();
  const live = initial === undefined;
  const [items, setItems] = useState<NotificationItem[]>(initial ?? []);
  const [state, setState] = useState<NotificationsState>(
    live ? "loading" : "ready",
  );
  const [markingAll, setMarkingAll] = useState(false);
  const [tick, setTick] = useState(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const reqIdRef = useRef(0);
  const mutationEpochRef = useRef(0);

  useRealtimeEvent(["notification.created"], () => {
    if (live) {
      setTick((value) => value + 1);
    }
  });

  useEffect(() => {
    if (!live) return;

    let active = true;

    const load = () => {
      const reqId = ++reqIdRef.current;
      const startEpoch = mutationEpochRef.current;
      return trpc.notification.list
        .query()
        .then((rows) => {
          if (!active || reqIdRef.current !== reqId) return;
          if (mutationEpochRef.current !== startEpoch) return;

          setItems(
            rows.map((row) => ({
              id: row.id,
              kind: row.kind,
              actor: row.actor,
              verb: row.verb,
              object: row.object,
              objectIsKey: row.objectIsKey,
              title: row.title ?? undefined,
              quote: row.quote ?? undefined,
              unread: row.unread,
              createdAt: new Date(row.createdAt).toISOString(),
              href: row.href,
            })),
          );
          setState("ready");
        })
        .catch(() => {
          // Keep what is on screen after a failed refresh.
          if (active && reqIdRef.current === reqId)
            setState((current) => (current === "ready" ? current : "error"));
        });
    };

    void load();

    const stop = everyWhileVisible(load, POLL_MS);

    return () => {
      active = false;
      stop();
    };
  }, [live, trpc, tick]);

  const markAllRead = useCallback(async () => {
    if (markingAll) return false;
    const snapshot = itemsRef.current;
    mutationEpochRef.current += 1;
    setMarkingAll(true);
    setItems((current) => current.map((n) => ({ ...n, unread: false })));
    if (!live) {
      setMarkingAll(false);
      return true;
    }
    try {
      await trpc.notification.markAllRead.mutate();
      return true;
    } catch {
      setItems(snapshot);
      toastError("Couldn’t mark all notifications read.");
      return false;
    } finally {
      setMarkingAll(false);
    }
  }, [live, trpc, markingAll]);

  const markRead = useCallback(
    async (id: string) => {
      const target = itemsRef.current.find((n) => n.id === id);
      if (!target?.unread) return true;
      const snapshot = itemsRef.current;
      mutationEpochRef.current += 1;
      setItems((current) =>
        current.map((n) => (n.id === id ? { ...n, unread: false } : n)),
      );
      if (!live) return true;
      try {
        await trpc.notification.markRead.mutate({ id });
        return true;
      } catch {
        setItems(snapshot);
        toastError("Couldn’t mark notification read.");
        return false;
      }
    },
    [live, trpc],
  );

  const resolve = useCallback(
    (id: string) => setItems((current) => current.filter((n) => n.id !== id)),
    [],
  );
  const reload = useCallback(() => {
    setState("loading");
    setTick((value) => value + 1);
  }, []);

  const value = useMemo(
    () => ({
      items,
      unreadCount: items.filter((n) => n.unread).length,
      state,
      markingAll,
      reload,
      markAllRead,
      markRead,
      resolve,
    }),
    [items, state, markingAll, reload, markAllRead, markRead, resolve],
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications(): NotificationsValue {
  const ctx = useContext(NotificationsContext);

  if (!ctx) {
    throw new Error(
      "useNotifications must be used inside NotificationsProvider",
    );
  }

  return ctx;
}
