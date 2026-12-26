"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarPlusIcon, CheckIcon, SearchIcon, XIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { PageHeader } from "@kyren/ui/components/page-header";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { toastError, toastSuccess } from "@kyren/ui/index";

import { messageOf } from "../tickets/labels";
import { HrTabs } from "./hr-tabs";
import { InitialsAvatar, LeaveStatusBadge } from "./hr-visuals";
import { LEAVE_TYPE_LABELS, range } from "./leave-helpers";
import { LeaveRequestDialog } from "./leave-request-dialog";

type LeaveList = inferRouterOutputs<AppRouter>["hr"]["leaveList"];

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export function LeaveBoard() {
  const trpc = useTrpcClient();
  const [data, setData] = useState<LeaveList | null>(null);
  const [failed, setFailed] = useState(false);
  const [statusTab, setStatusTab] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setFailed(false);
    try {
      const result = await trpc.hr.leaveList.query();
      if (requestIdRef.current !== requestId) return;
      setData(result);
    } catch {
      if (requestIdRef.current !== requestId) return;
      setFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(id: string, decision: "approved" | "rejected") {
    if (busyId) return;
    setBusyId(id);
    try {
      await trpc.hr.leaveDecide.mutate({ id, decision });
      toastSuccess(
        decision === "approved" ? "Request approved." : "Request rejected.",
      );
      await load();
    } catch (caught) {
      toastError(messageOf(caught) ?? "Couldn't update request.");
    } finally {
      setBusyId(null);
    }
  }

  async function cancel(id: string) {
    if (busyId) return;
    setBusyId(id);
    try {
      await trpc.hr.leaveCancel.mutate({ id });
      toastSuccess("Request cancelled.");
      await load();
    } catch (caught) {
      toastError(messageOf(caught) ?? "Couldn't cancel request.");
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = useMemo(
    () =>
      data?.requests.filter((request) => request.status === "pending").length ??
      0,
    [data],
  );

  const shown = useMemo(() => {
    if (!data) return [];
    const needle = search.trim().toLowerCase();
    return data.requests.filter((request) => {
      if (statusTab !== "all" && request.status !== statusTab) {
        return false;
      }
      if (!needle) return true;
      return [request.employeeName, request.note ?? "", request.type]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [data, statusTab, search]);

  const balance = data?.balance ?? null;
  const totalAvailable = balance ? balance.earned + balance.carried : 0;
  const usedPct =
    balance && totalAvailable > 0
      ? Math.min(100, Math.round((balance.used / totalAvailable) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Time off"
        description="Annual leave balances, requests and approvals."
        actions={
          data?.canRequest ? (
            <Button size="sm" onClick={() => setRequestOpen(true)}>
              <CalendarPlusIcon className="h-4 w-4" />
              Request time off
            </Button>
          ) : null
        }
      />

      <HrTabs />

      {balance ? (
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-ink-muted">
                Annual leave remaining ({balance.year})
              </p>
              <p className="mt-1 text-lg font-semibold text-ink">
                {balance.remaining} of {totalAvailable} days
                {balance.accrual === "monthly" ? (
                  <span className="ml-1.5 text-xs font-normal text-ink-muted">
                    (earned so far of {balance.allowance} this year)
                  </span>
                ) : null}
                {balance.carried > 0 ? (
                  <span className="ml-1.5 text-xs font-normal text-ink-muted">
                    ({balance.carried} carried over from {balance.year - 1})
                  </span>
                ) : null}
              </p>
            </div>
            <span className="text-xs text-ink-muted">
              {balance.used} days used
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-sunken">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${usedPct}%` }}
            />
          </div>
        </div>
      ) : null}

      {data && data.requests.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-surface p-3">
          <div
            role="tablist"
            aria-label="Filter requests by status"
            className="flex flex-wrap items-center gap-1"
          >
            {STATUS_TABS.map((tab) => {
              const active = statusTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusTab(tab.value)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-ink-muted hover:bg-sunken hover:text-ink"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.value === "pending" && pendingCount > 0 ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-sunken text-ink"
                      }`}
                    >
                      {pendingCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {data.canApproveAny ? (
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <Input
                aria-label="Filter requests by person"
                placeholder="Filter by person or note..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 pl-8 pr-7 text-xs"
              />
              {search ? (
                <button
                  type="button"
                  aria-label="Clear filter"
                  onClick={() => setSearch("")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-ink-muted hover:text-ink"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {failed ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-danger/30 bg-surface p-5">
          <p className="text-sm text-ink-muted">
            Couldn&apos;t load time off requests.
          </p>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl border border-hairline bg-surface"
            />
          ))}
        </div>
      ) : data.requests.length === 0 ? (
        <EmptyState
          title="No requests yet"
          description="Requests from you and your team will show up here."
          action={
            data.canRequest ? (
              <Button size="sm" onClick={() => setRequestOpen(true)}>
                <CalendarPlusIcon className="h-4 w-4" />
                Request time off
              </Button>
            ) : null
          }
        />
      ) : shown.length === 0 ? (
        <EmptyState
          title="Nothing matches"
          description="Try another status tab or clear your search."
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setStatusTab("all");
                setSearch("");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {shown.map((request) => {
            const isBusy = busyId === request.id;
            return (
              <li
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-surface px-4 py-3"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <InitialsAvatar name={request.employeeName} size="sm" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-ink">
                        {request.employeeName}
                      </span>
                      <span className="text-xs text-ink-muted">
                        {LEAVE_TYPE_LABELS[request.type] ?? request.type}
                      </span>
                      <LeaveStatusBadge status={request.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {range(request.startDate, request.endDate)} ·{" "}
                      {request.days} days
                    </p>
                    {request.note ? (
                      <p className="mt-1 text-xs text-ink-subtle">
                        {request.note}
                      </p>
                    ) : null}
                  </div>
                </div>

                {request.status === "pending" &&
                (request.canDecide || request.mine) ? (
                  <div className="flex items-center gap-2">
                    {request.canDecide ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => void decide(request.id, "rejected")}
                        >
                          Reject
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void decide(request.id, "approved")}
                        >
                          <CheckIcon className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                      </>
                    ) : null}
                    {request.mine ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isBusy}
                        onClick={() => void cancel(request.id)}
                      >
                        Cancel
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <LeaveRequestDialog
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        onCreated={() => {
          setRequestOpen(false);
          void load();
        }}
      />
    </div>
  );
}
