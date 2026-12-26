"use client";

import { Button } from "@kyren/ui/shadcn/button";
import type { FC } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  ClockIcon,
  GitBranchIcon,
} from "lucide-react";
import { paths } from "~/src/lib/paths";
import type { Edge } from "./types";

type SelectedNodeInspectorProps = {
  selectedKey: string;
  relatedEdges: Edge[];
  nodeTitleByKey?: Map<string, string>;
  onClear: () => void;
};

export const SelectedNodeInspector: FC<SelectedNodeInspectorProps> = ({
  selectedKey,
  relatedEdges,
  nodeTitleByKey,
  onClear,
}) => {
  const blockers = relatedEdges.filter((e) => e.targetKey === selectedKey);
  const dependents = relatedEdges.filter((e) => e.sourceKey === selectedKey);

  return (
    <section className="overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)] motion-safe:animate-fade-up">
      <div className="flex items-center justify-between gap-3 border-b border-hairline/60 bg-sunken/35 px-5 py-3">
        <div className="flex items-center gap-2">
          <GitBranchIcon className="size-4 text-ink-3" aria-hidden="true" />
          <h4 className="text-xs font-semibold text-ink">
            Dependencies for{" "}
            <span className="font-mono text-signal">{selectedKey}</span>
          </h4>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onClear}>
          Clear
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border border-hairline bg-sunken/35 p-3.5">
          <span className="font-mono text-[11px] font-medium tracking-[0.04em] text-ink-3 uppercase">
            Blocked by ({blockers.length})
          </span>
          {blockers.length === 0 ? (
            <p className="text-xs text-ink-3">
              No blockers — ready to proceed.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-hairline/60">
              {blockers.map((e) => (
                <div
                  key={e.sourceKey}
                  className="flex items-center justify-between gap-2 py-1.5 text-xs first:pt-0 last:pb-0"
                >
                  <Link
                    href={paths.task(e.sourceKey)}
                    className="flex min-w-0 items-center gap-2 text-ink hover:underline"
                  >
                    <span className="shrink-0 font-mono text-signal">
                      {e.sourceKey}
                    </span>
                    {nodeTitleByKey?.get(e.sourceKey) ? (
                      <span className="truncate text-ink-2">
                        {nodeTitleByKey.get(e.sourceKey)}
                      </span>
                    ) : null}
                  </Link>
                  <span className="shrink-0 text-[11px]">
                    {e.isBlockerDone ? (
                      <span className="inline-flex items-center gap-1 font-mono font-medium text-success-text">
                        <CheckCircle2Icon className="size-3" /> Resolved
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono font-medium text-warning-text">
                        <ClockIcon className="size-3" /> Open
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-hairline bg-sunken/35 p-3.5">
          <span className="font-mono text-[11px] font-medium tracking-[0.04em] text-ink-3 uppercase">
            Blocks ({dependents.length})
          </span>
          {dependents.length === 0 ? (
            <p className="text-xs text-ink-3">
              Does not block any downstream tasks.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-hairline/60">
              {dependents.map((e) => (
                <div
                  key={e.targetKey}
                  className="flex items-center justify-between gap-2 py-1.5 text-xs first:pt-0 last:pb-0"
                >
                  <Link
                    href={paths.task(e.targetKey)}
                    className="flex min-w-0 items-center gap-2 text-ink hover:underline"
                  >
                    <span className="shrink-0 font-mono text-signal">
                      {e.targetKey}
                    </span>
                    {nodeTitleByKey?.get(e.targetKey) ? (
                      <span className="truncate text-ink-2">
                        {nodeTitleByKey.get(e.targetKey)}
                      </span>
                    ) : null}
                  </Link>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-ink-3">
                    <ArrowRightIcon className="size-3 text-ink-3" />
                    {e.isBlockedDone ? "Done" : "Waiting"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
