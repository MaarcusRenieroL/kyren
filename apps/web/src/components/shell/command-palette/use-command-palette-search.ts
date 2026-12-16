"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTrpcClient } from "@kyren/api/react";
import type { DocHit, SearchHit, TaskHit } from "./types";
import type { ShellModule } from "../app-sidebar";

type UseCommandPaletteSearchParams = {
  open: boolean;
  modules: ShellModule[];
};

export function useCommandPaletteSearch({
  open,
  modules,
}: UseCommandPaletteSearchParams) {
  const trpc = useTrpcClient();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const has = (id: string) => modules.some((item) => item.id === id);
  const trimmed = query.trim();

  useEffect(() => {
    if (!open) {
      setQuery("");
      setDebouncedQuery("");
      return;
    }

    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 150);

    return () => clearTimeout(timer);
  }, [open, trimmed]);

  const tasksQuery = useQuery({
    queryKey: ["command-palette", "tasks"],
    enabled: open && has("tasks"),
    staleTime: 30_000,
    queryFn: async (): Promise<TaskHit[]> => {
      const rows = await trpc.task.getTasksByOrgId.query({});

      return rows.map((row) => ({
        key: row.key,
        name: row.name,
        project: row.project,
        status: row.status,
        due: row.due ? new Date(row.due).toISOString() : null,
      }));
    },
  });

  const docsQuery = useQuery({
    queryKey: ["command-palette", "docs", debouncedQuery],
    enabled: open && has("docs") && debouncedQuery.length >= 2,
    staleTime: 15_000,
    queryFn: async (): Promise<DocHit[]> => {
      const rows = await trpc.docs.search.query({ query: debouncedQuery });

      return rows.slice(0, 5).map((row) => ({
        slug: row.slug,
        title: row.title,
        project: row.projectName,
      }));
    },
  });

  const searchQuery = useQuery({
    queryKey: ["command-palette", "search", debouncedQuery],
    enabled: open && debouncedQuery.length >= 2,
    staleTime: 15_000,
    queryFn: async (): Promise<SearchHit[]> =>
      trpc.search.query.query({ query: debouncedQuery }),
  });

  const taskHits = useMemo(() => {
    const tasks = tasksQuery.data;

    if (!trimmed || !tasks) return [];

    const needle = trimmed.toLowerCase();

    return tasks
      .filter(
        (task) =>
          task.name.toLowerCase().includes(needle) ||
          task.key.toLowerCase().includes(needle),
      )
      .slice(0, 5);
  }, [tasksQuery.data, trimmed]);

  return {
    query,
    setQuery,
    trimmed,
    has,
    taskHits,
    docs: debouncedQuery.length >= 2 ? (docsQuery.data ?? []) : [],
    searchResults:
      debouncedQuery.length >= 2 ? (searchQuery.data ?? null) : null,
  };
}
