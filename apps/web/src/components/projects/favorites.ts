"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError } from "@kyren/ui/index";

export type FavoriteType = "project" | "doc" | "task";

export type FavoriteItem = {
  type: FavoriteType;
  id: string;
  title: string;
  key: string | null;
  href: string;
};

type CacheStore = {
  cache: FavoriteItem[] | null;
  inflight: Promise<FavoriteItem[] | null> | null;
  listeners: Set<(items: FavoriteItem[] | null) => void>;
};

// Scoped per tRPC client instance and cleared on organization switches.
let stores = new WeakMap<object, CacheStore>();

function getStore(key: object): CacheStore {
  let store = stores.get(key);
  if (!store) {
    store = {
      cache: null,
      inflight: null,
      listeners: new Set(),
    };
    stores.set(key, store);
  }
  return store;
}

export function invalidateFavoritesCache() {
  stores = new WeakMap<object, CacheStore>();
}

function publish(store: CacheStore, items: FavoriteItem[]) {
  store.cache = items;
  store.listeners.forEach((listener) => listener(items));
}

/** The caller's stars, saved on the server and filtered by access. */
export function useFavorites() {
  const trpc = useTrpcClient();
  const store = getStore(trpc);
  const [items, setItems] = useState<FavoriteItem[] | null>(store.cache);

  useEffect(() => {
    const activeStore = getStore(trpc);
    setItems(activeStore.cache);
    activeStore.listeners.add(setItems);

    if (!activeStore.cache) {
      activeStore.inflight ??= trpc.favorite.list
        .query()
        .then((rows) => rows as FavoriteItem[])
        .catch(() => null);
      void activeStore.inflight.then((rows) => {
        activeStore.inflight = null;

        // A failed load is not "no favorites": leave the cache empty so the
        // next mount tries again, and a toggle never starts from a false list.
        if (rows) publish(activeStore, rows);
      });
    }

    return () => {
      activeStore.listeners.delete(setItems);
    };
  }, [trpc]);

  const toggle = useCallback(
    async (target: Omit<FavoriteItem, "key"> & { key?: string | null }) => {
      const activeStore = getStore(trpc);
      // The server flips the star, so toggling from a list that never loaded
      // could undo the wrong thing.
      if (!activeStore.cache) {
        toastError(
          new Error("Stars haven't loaded yet."),
          "Try again in a moment.",
        );
        return;
      }

      const current = activeStore.cache;
      const starred = current.some(
        (item) => item.type === target.type && item.id === target.id,
      );

      // Show the change at once; undo it if the server says no.
      publish(
        activeStore,
        starred
          ? current.filter(
              (item) => !(item.type === target.type && item.id === target.id),
            )
          : [...current, { ...target, key: target.key ?? null }],
      );

      try {
        await trpc.favorite.toggle.mutate({ type: target.type, id: target.id });
      } catch (error) {
        const latest = activeStore.cache ?? [];
        const reverted = starred
          ? latest.some((i) => i.type === target.type && i.id === target.id)
            ? latest
            : [...latest, { ...target, key: target.key ?? null }]
          : latest.filter(
              (item) => !(item.type === target.type && item.id === target.id),
            );
        publish(activeStore, reverted);
        toastError(error, "Could not update the star");
      }
    },
    [trpc],
  );

  const isFavorite = useCallback(
    (type: FavoriteType, id: string) =>
      Boolean(items?.some((item) => item.type === type && item.id === id)),
    [items],
  );

  return { items, isFavorite, toggle };
}

/** Starred projects, as the projects list and header use them. */
export function useFavoriteProjects() {
  const { items, toggle } = useFavorites();
  const ids = useMemo(
    () =>
      (items ?? [])
        .filter((item) => item.type === "project")
        .map((item) => item.id),
    [items],
  );

  return {
    ids,
    isFavorite: (id: string) => ids.includes(id),
    toggle: (id: string, title = "", href = "") =>
      void toggle({ type: "project", id, title, href }),
  };
}
