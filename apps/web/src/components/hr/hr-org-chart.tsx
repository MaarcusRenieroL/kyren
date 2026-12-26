"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NetworkIcon, SearchIcon, XIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { PageHeader } from "@kyren/ui/components/page-header";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";

import { HrTabs } from "./hr-tabs";
import { EmployeeStatusBadge, InitialsAvatar } from "./hr-visuals";

type OrgNode = inferRouterOutputs<AppRouter>["hr"]["orgChart"][number];

function OrgTreeBranch({
  node,
  childrenOf,
  needle,
  depth = 0,
}: {
  node: OrgNode;
  childrenOf: Map<string, OrgNode[]>;
  needle: string;
  depth?: number;
}) {
  const reports = childrenOf.get(node.id) ?? [];
  const matches =
    needle !== "" &&
    [node.name, node.title, node.department ?? ""]
      .join(" ")
      .toLowerCase()
      .includes(needle);

  return (
    <li className="flex flex-col gap-2">
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-surface px-4 py-3 transition-colors ${
          matches
            ? "border-primary/50 bg-sunken/70 ring-1 ring-primary/15"
            : "border-hairline"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <InitialsAvatar
            name={node.name}
            size="md"
            tone={depth === 0 ? "accent" : "neutral"}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-medium text-ink">{node.name}</span>
              {node.status !== "active" ? (
                <EmployeeStatusBadge status={node.status} />
              ) : null}
            </div>
            <p className="truncate text-xs text-ink-2">
              {node.title || "No title"}
              {node.department ? ` · ${node.department}` : ""}
            </p>
          </div>
        </div>

        {reports.length > 0 ? (
          <span className="rounded-full border border-hairline bg-sunken px-2.5 py-0.5 font-mono text-xs tabular-nums text-ink-2">
            {reports.length} {reports.length === 1 ? "report" : "reports"}
          </span>
        ) : null}
      </div>

      {reports.length > 0 ? (
        <ul className="ml-5 flex flex-col gap-2 border-l border-hairline pl-4 sm:ml-7 sm:pl-5">
          {reports.map((child) => (
            <OrgTreeBranch
              key={child.id}
              node={child}
              childrenOf={childrenOf}
              needle={needle}
              depth={depth + 1}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function HrOrgChart() {
  const trpc = useTrpcClient();
  const [nodes, setNodes] = useState<OrgNode[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setFailed(false);
    try {
      const data = await trpc.hr.orgChart.query();
      if (reqId === requestIdRef.current) {
        setNodes(data);
      }
    } catch {
      if (reqId === requestIdRef.current) {
        setFailed(true);
      }
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  const { roots, childrenOf } = useMemo(() => {
    const list = nodes ?? [];
    const map = new Map<string, OrgNode[]>();
    const rootNodes: OrgNode[] = [];

    for (const node of list) {
      if (!node.managerId) {
        rootNodes.push(node);
      } else {
        const arr = map.get(node.managerId) ?? [];
        arr.push(node);
        map.set(node.managerId, arr);
      }
    }

    return { roots: rootNodes, childrenOf: map };
  }, [nodes]);

  const needle = q.trim().toLowerCase();

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Org chart"
        description="Reporting lines across the organization."
      />
      <HrTabs />

      {!failed && nodes !== null && nodes.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <SearchIcon
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
            />
            <Input
              aria-label="Highlight in org chart"
              placeholder="Find person or team"
              className="pr-8 pl-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQ("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-ink-3 hover:bg-sunken hover:text-ink"
              >
                <XIcon className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-3">
            <NetworkIcon className="size-3.5" aria-hidden />
            {nodes.length} {nodes.length === 1 ? "person" : "people"}
          </span>
        </div>
      ) : null}

      {failed ? (
        <EmptyState
          title="Org chart did not load"
          description="Check your connection and try again."
          action={
            <Button variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          }
        />
      ) : nodes === null ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Loading org chart…</span>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-xl border border-hairline bg-surface"
            />
          ))}
        </div>
      ) : nodes.length === 0 ? (
        <EmptyState
          title="No reporting lines yet"
          description="Add employees in the directory to build your org chart."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {roots.map((root) => (
            <OrgTreeBranch
              key={root.id}
              node={root}
              childrenOf={childrenOf}
              needle={needle}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
