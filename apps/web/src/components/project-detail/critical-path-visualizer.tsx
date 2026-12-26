"use client";

import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import { Fragment, useEffect, useMemo, useState, type FC } from "react";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  FlameIcon,
  LayersIcon,
  NetworkIcon,
  SearchIcon,
} from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { ErrorState } from "@kyren/ui/components/error-state";
import { cn } from "@kyren/ui/lib/utils";
import type { GraphData, Node } from "./critical-path/types";
import { MetricsCards } from "./critical-path/metrics-cards";
import { DagStageNode } from "./critical-path/dag-stage-node";
import { SelectedNodeInspector } from "./critical-path/selected-node-inspector";

type Props = {
  projectSlug: string;
};

export const CriticalPathVisualizer: FC<Props> = ({ projectSlug }) => {
  const trpc = useTrpcClient();
  const [data, setData] = useState<GraphData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filterMode, setFilterMode] = useState<
    "all" | "critical" | "bottlenecks"
  >("all");
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    setSelectedKey(null);
    trpc.project.getDependencyGraph
      .query({ slug: projectSlug })
      .then((res) => {
        if (active) {
          setData(res as unknown as GraphData);
          setFailed(false);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setFailed(true);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [projectSlug, trpc, attempt]);

  const nodes = useMemo(() => data?.nodes ?? [], [data]);
  const edges = useMemo(() => data?.edges ?? [], [data]);
  const metrics = data?.metrics ?? {
    totalTasks: 0,
    totalDependencies: 0,
    criticalPathLength: 0,
    blockedTasksCount: 0,
    bottlenecksCount: 0,
    riskLevel: "low" as const,
  };

  const filteredNodes = useMemo(() => {
    let result = nodes;
    if (filterMode === "critical") {
      result = result.filter((n) => n.isCritical);
    } else if (filterMode === "bottlenecks") {
      result = result.filter((n) => n.isBottleneck);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (n) =>
          n.key.toLowerCase().includes(q) || n.title.toLowerCase().includes(q),
      );
    }

    return result;
  }, [nodes, filterMode, search]);

  const nodeTitleByKey = useMemo(() => {
    return new Map(nodes.map((n) => [n.key, n.title] as const));
  }, [nodes]);

  const stages = useMemo(() => {
    const map = new Map<number, Node[]>();
    for (const node of filteredNodes) {
      const stageList = map.get(node.stage) ?? [];
      stageList.push(node);
      map.set(node.stage, stageList);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a - b);
  }, [filteredNodes]);

  const relatedEdges = useMemo(() => {
    if (!selectedKey) return [];
    return edges.filter(
      (e) => e.sourceKey === selectedKey || e.targetKey === selectedKey,
    );
  }, [selectedKey, edges]);

  if (loading) {
    return (
      <div
        className="flex flex-col gap-5"
        aria-label="Loading project dependencies"
      >
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-12 w-full rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-52 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (failed) {
    return (
      <ErrorState
        title="Could not load dependencies"
        message="We couldn't load task dependencies right now. Try again."
        onRetry={() => {
          setLoading(true);
          setFailed(false);
          setAttempt((value) => value + 1);
        }}
      />
    );
  }

  if (nodes.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-hairline-strong bg-surface/60 px-6 py-14 text-center">
        <span className="flex size-11 items-center justify-center rounded-xl border border-hairline bg-sunken text-ink-2">
          <NetworkIcon className="size-5" aria-hidden="true" />
        </span>
        <h3 className="text-base font-semibold text-ink">
          No tasks found in this project
        </h3>
        <p className="max-w-md text-sm text-ink-3">
          Create tasks and link them as blockers to map dependencies and spot
          bottlenecks.
        </p>
      </div>
    );
  }

  if (edges.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-hairline-strong bg-surface/60 px-6 py-14 text-center">
        <span className="flex size-11 items-center justify-center rounded-xl border border-hairline bg-sunken text-ink-2">
          <NetworkIcon className="size-5" aria-hidden="true" />
        </span>
        <h3 className="text-base font-semibold text-ink">
          No task dependencies linked yet
        </h3>
        <p className="max-w-md text-sm text-ink-2">
          This project has {nodes.length}{" "}
          {nodes.length === 1 ? "task" : "tasks"}, none linked as blockers yet.
          Open any task and add a &ldquo;Blocks&rdquo; or &ldquo;Blocked
          by&rdquo; link to map dependency chains and spot bottlenecks.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <MetricsCards metrics={metrics} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-surface px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-hairline bg-sunken/40 p-0.5">
          <Button
            variant="custom"
            type="button"
            aria-pressed={filterMode === "all"}
            onClick={() => setFilterMode("all")}
            className={cn(
              "h-7 rounded-md px-2.5 text-xs font-medium transition-colors",
              filterMode === "all"
                ? "bg-ink text-ink-inverse"
                : "text-ink-2 hover:text-ink",
            )}
          >
            All ({nodes.length})
          </Button>
          <Button
            variant="custom"
            type="button"
            aria-pressed={filterMode === "critical"}
            onClick={() => setFilterMode("critical")}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors",
              filterMode === "critical"
                ? "bg-signal text-on-signal font-semibold"
                : "text-ink-2 hover:text-ink",
            )}
          >
            <FlameIcon className="size-3" aria-hidden="true" />
            Critical chain ({metrics.criticalPathLength})
          </Button>
          <Button
            variant="custom"
            type="button"
            aria-pressed={filterMode === "bottlenecks"}
            onClick={() => setFilterMode("bottlenecks")}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors",
              filterMode === "bottlenecks"
                ? "bg-warning text-on-warning font-semibold"
                : "text-ink-2 hover:text-ink",
            )}
          >
            <AlertTriangleIcon className="size-3" aria-hidden="true" />
            Bottlenecks ({metrics.bottlenecksCount})
          </Button>
        </div>

        <div className="relative h-8 w-full sm:w-56">
          <SearchIcon
            aria-hidden="true"
            className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3"
          />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Filter tasks by key or title"
            placeholder="Filter by key or title..."
            className="h-full w-full rounded-lg border border-hairline bg-sunken/40 pr-3 pl-8 text-xs outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      {stages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-hairline-strong px-6 py-10 text-center text-sm text-ink-3">
          No tasks match this filter.
        </div>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-[680px] items-start gap-2.5">
            {stages.map(([stageIdx, stageNodes], idx) => (
              <Fragment key={stageIdx}>
                <div className="flex min-w-[220px] flex-1 flex-col gap-3 rounded-2xl border border-hairline bg-surface p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <div className="flex items-center justify-between border-b border-hairline/60 pb-2.5">
                    <div className="flex items-center gap-1.5">
                      <LayersIcon
                        className="size-3.5 text-ink-3"
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-ink">
                        {stageIdx === 0
                          ? "Stage 1 · Ready"
                          : `Stage ${stageIdx + 1} · Dependent`}
                      </span>
                    </div>
                    <span className="rounded-full border border-hairline bg-sunken/60 px-2 py-0.5 font-mono text-[10px] text-ink-2">
                      {stageNodes.length}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {stageNodes.map((node) => (
                      <DagStageNode
                        key={node.id}
                        node={node}
                        isSelected={selectedKey === node.key}
                        onSelect={() =>
                          setSelectedKey((prev) =>
                            prev === node.key ? null : node.key,
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
                {idx < stages.length - 1 ? (
                  <div
                    aria-hidden="true"
                    className="hidden shrink-0 items-center pt-10 text-ink-3 md:flex"
                  >
                    <ArrowRightIcon className="size-4" />
                  </div>
                ) : null}
              </Fragment>
            ))}
          </div>
        </div>
      )}

      {selectedKey ? (
        <SelectedNodeInspector
          selectedKey={selectedKey}
          relatedEdges={relatedEdges}
          nodeTitleByKey={nodeTitleByKey}
          onClear={() => setSelectedKey(null)}
        />
      ) : null}
    </div>
  );
};
