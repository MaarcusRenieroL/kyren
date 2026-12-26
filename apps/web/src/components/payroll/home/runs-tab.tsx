"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { Button } from "@kyren/ui/shadcn/button";
import { Dialog, DialogContent } from "@kyren/ui/shadcn/dialog";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { useAsyncData } from "~/src/lib/use-async-data";

import { formatMoney, formatPeriod, runTone } from "../money";
import { NewRunDialog } from "./new-run-dialog";
import { OffCycleForm } from "./off-cycle-form";
import type { Runs } from "./payroll-types";

const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "approved", label: "Approved" },
  { value: "paid", label: "Paid" },
] as const;

export function RunsTab() {
  const trpc = useTrpcClient();
  const router = useRouter();
  const {
    data: runs,
    status,
    reload,
  } = useAsyncData<Runs>(() => trpc.payroll.runs.query(), [trpc]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [creating, setCreating] = useState(false);
  const [offCycle, setOffCycle] = useState(false);

  const stats = useMemo(() => {
    if (!runs) return { total: 0, drafts: 0, paid: 0 };
    return {
      total: runs.runs.length,
      drafts: runs.runs.filter((r) => r.status === "draft").length,
      paid: runs.runs.filter((r) => r.status === "paid").length,
    };
  }, [runs]);

  const shown = useMemo(() => {
    if (!runs) return [];
    if (statusFilter === "all") return runs.runs;
    return runs.runs.filter((r) => r.status === statusFilter);
  }, [runs, statusFilter]);

  const button = runs?.canManage ? (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => setOffCycle(true)}>
        Off-cycle run
      </Button>
      <Button onClick={() => setCreating(true)}>
        <PlusIcon aria-hidden />
        New pay run
      </Button>
    </div>
  ) : null;

  if (status === "error") {
    return (
      <EmptyState
        title="Pay runs did not load"
        description="Check your connection and try again."
        action={<Button onClick={reload}>Retry</Button>}
      />
    );
  }

  if (!runs) {
    return (
      <div
        className="flex flex-col gap-3"
        role="status"
        aria-label="Loading pay runs"
      >
        <span className="sr-only">Loading pay runs…</span>
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
        <Skeleton className="h-44 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {runs.runs.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-hairline bg-surface px-4 py-3">
            <p className="text-xs font-medium text-ink-2">Total runs</p>
            <p className="mt-1 font-mono text-lg font-semibold text-ink">
              {stats.total}
            </p>
          </div>
          <div className="rounded-xl border border-hairline bg-surface px-4 py-3">
            <p className="text-xs font-medium text-ink-2">Drafts</p>
            <p className="mt-1 font-mono text-lg font-semibold text-ink">
              {stats.drafts}
            </p>
          </div>
          <div className="rounded-xl border border-hairline bg-surface px-4 py-3">
            <p className="text-xs font-medium text-ink-2">Paid</p>
            <p className="mt-1 font-mono text-lg font-semibold text-ink">
              {stats.paid}
            </p>
          </div>
        </div>
      ) : null}

      {runs.runs.length > 0 || button ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {runs.runs.length > 0 ? (
            <div
              role="tablist"
              aria-label="Filter pay runs by status"
              className="flex flex-wrap items-center gap-1 rounded-xl border border-hairline bg-surface p-1"
            >
              {STATUS_FILTERS.map((tab) => {
                const active = statusFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.value)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-ink-2 hover:bg-sunken hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div />
          )}
          {button}
        </div>
      ) : null}

      {runs.runs.length === 0 ? (
        <EmptyState
          title="No pay runs yet"
          description="Set salaries first, then start a run for a period."
        />
      ) : shown.length === 0 ? (
        <EmptyState
          title="Nothing matches"
          description="Try another status filter."
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => setStatusFilter("all")}
            >
              Show all
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
          {shown.map((run) => (
            <li key={run.id}>
              <Link
                href={`/payroll/${run.id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 outline-none hover:bg-sunken focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-[1_1_14rem]">
                  <span className="block truncate font-medium text-ink">
                    {run.label}
                  </span>
                  <span className="text-sm text-ink-2">
                    {formatPeriod(run.periodStart, run.periodEnd)} ·{" "}
                    {run.people} {run.people === 1 ? "person" : "people"}
                  </span>
                </span>
                <span className="font-mono text-sm text-ink">
                  {formatMoney(run.net, run.currency)}
                </span>
                {run.kind === "off_cycle" ? (
                  <span className="rounded-full border border-hairline px-2 py-0.5 text-xs text-ink-2">
                    Off-cycle
                  </span>
                ) : null}
                <span
                  className={`rounded-full px-2 py-0.5 text-xs capitalize ${runTone[run.status]}`}
                >
                  {run.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <NewRunDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => router.push(`/payroll/${id}`)}
      />
      <Dialog
        open={offCycle}
        onOpenChange={(next) => !next && setOffCycle(false)}
      >
        <DialogContent>
          {offCycle ? (
            <OffCycleForm
              onClose={() => setOffCycle(false)}
              onCreated={(id) => router.push(`/payroll/${id}`)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
