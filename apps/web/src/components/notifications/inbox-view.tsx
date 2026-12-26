"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckIcon, RefreshCwIcon, SearchIcon, XIcon } from "lucide-react";

import { cn } from "@kyren/ui/lib/utils";
import { toastSuccess } from "@kyren/ui/lib/toast";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { ErrorState } from "@kyren/ui/components/error-state";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import { Switch } from "@kyren/ui/shadcn/switch";

import { paths } from "~/src/lib/paths";

import {
  ActorAvatar,
  ApprovalActions,
  KindChip,
  NotificationQuote,
  NotificationSentence,
  UnreadDot,
} from "./notification-row";
import {
  clockTime,
  countByKind,
  groupByDay,
  kindGroups,
  type NotificationKind,
} from "./notifications";
import { useNotifications } from "./notifications-provider";

type Tab = "all" | NotificationKind;
export type InboxState = "ready" | "loading" | "error";

const tabs: Array<{ id: Tab; label: string }> = [
  { id: "all", label: "All" },
  ...kindGroups.map(({ kind, label }) => ({ id: kind as Tab, label })),
];

export function InboxView({
  state: forced,
  onRetry,
}: {
  /** The dev gallery forces a state; the workspace uses the live one. */
  state?: InboxState;
  onRetry?: () => void;
}) {
  const {
    items,
    unreadCount,
    markingAll,
    markAllRead,
    markRead,
    resolve,
    state: live,
    reload,
  } = useNotifications();
  const state = forced ?? live;
  const [tab, setTab] = useState<Tab>("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState("");

  const counts = useMemo(() => countByKind(items), [items]);
  const visibleTabs = useMemo(
    () =>
      tabs.filter(({ id }) => !(id === "approval" && counts.approval === 0)),
    [counts.approval],
  );

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((item) => {
      if (tab !== "all" && item.kind !== tab) return false;
      if (unreadOnly && !item.unread) return false;
      if (!needle) return true;
      return [item.actor, item.object, item.title ?? "", item.quote ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [items, tab, unreadOnly, search]);

  const days = useMemo(() => groupByDay(visible), [visible]);
  const hasFilters = tab !== "all" || unreadOnly || search.trim() !== "";

  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[length:var(--title-size)] leading-[1.1]">
          Notifications
        </h1>
        <span className="rounded-full border border-hairline px-2 py-px font-mono text-xs text-ink-2">
          {unreadCount > 0 ? `${unreadCount} unread` : "All read"}
        </span>
        <div className="flex-1" />
        <Link
          href={paths.accountNotifications()}
          className="rounded-sm text-xs text-ink-2 underline-offset-4 hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Notification settings
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Refresh notifications"
          disabled={state === "loading"}
          onClick={() => (onRetry ?? reload)()}
        >
          <RefreshCwIcon
            className={cn("h-4 w-4", state === "loading" && "animate-spin")}
            aria-hidden
          />
        </Button>
        <Button
          variant="outline"
          disabled={unreadCount === 0 || markingAll}
          onClick={() => {
            void markAllRead().then((ok) => {
              if (ok) toastSuccess("All notifications marked read");
            });
          }}
        >
          <CheckIcon aria-hidden />
          Mark all read
        </Button>
      </div>

      {state === "ready" && items.length > 0 ? (
        <div className="mt-4 grid max-w-[960px] gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-hairline bg-surface px-4 py-3">
            <p className="text-xs font-medium text-ink-2">Last 30 days</p>
            <p className="mt-1 font-mono text-lg font-semibold text-ink">
              {items.length}
            </p>
          </div>
          <div className="rounded-xl border border-hairline bg-surface px-4 py-3">
            <p className="text-xs font-medium text-ink-2">Unread</p>
            <p className="mt-1 font-mono text-lg font-semibold text-ink">
              {unreadCount}
            </p>
          </div>
          <div className="rounded-xl border border-hairline bg-surface px-4 py-3">
            <p className="text-xs font-medium text-ink-2">Mentions</p>
            <p className="mt-1 font-mono text-lg font-semibold text-ink">
              {counts.mention}
            </p>
          </div>
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Notification type"
        className="mt-4 flex gap-5 overflow-x-auto border-b border-hairline text-sm hide-scrollbar"
      >
        {visibleTabs.map(({ id, label }, index) => {
          const count = id === "all" ? items.length : counts[id];
          const active = tab === id;

          return (
            <Button
              variant="custom"
              key={id}
              id={`inbox-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={active ? `inbox-panel-${id}` : undefined}
              tabIndex={active ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(event) => {
                let nextIndex: number | null = null;
                if (event.key === "ArrowRight") {
                  nextIndex = (index + 1) % visibleTabs.length;
                } else if (event.key === "ArrowLeft") {
                  nextIndex =
                    (index - 1 + visibleTabs.length) % visibleTabs.length;
                } else if (event.key === "Home") {
                  nextIndex = 0;
                } else if (event.key === "End") {
                  nextIndex = visibleTabs.length - 1;
                }
                if (nextIndex === null) return;
                const next = visibleTabs[nextIndex];
                if (!next) return;
                event.preventDefault();
                setTab(next.id);
                document.getElementById(`inbox-tab-${next.id}`)?.focus();
              }}
              className={cn(
                "-mb-px border-b-2 py-2.5 whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-ink font-medium text-ink"
                  : "border-transparent text-ink-2 hover:text-ink",
              )}
            >
              {label}
              <span className="ml-1.5 font-mono text-xs text-ink-3">
                {count}
              </span>
            </Button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`inbox-panel-${tab}`}
        aria-labelledby={`inbox-tab-${tab}`}
      >
        <div className="mt-3.5 mb-2 flex max-w-[960px] flex-wrap items-center gap-2">
          <Label
            htmlFor="inbox-unread-only"
            className="flex h-8 cursor-pointer items-center gap-2 rounded-md border border-hairline bg-surface px-2.5 text-xs hover:bg-hover"
          >
            <Switch
              id="inbox-unread-only"
              checked={unreadOnly}
              onCheckedChange={setUnreadOnly}
            />
            Unread only
          </Label>

          <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-2" />
            <Input
              aria-label="Search notifications"
              placeholder="Search people or items..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 pr-7 text-xs"
            />
            {search ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-ink-2 hover:text-ink"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <span className="ml-auto font-mono text-xs text-ink-3">
            {state === "ready" ? `${visible.length} shown` : ""}
          </span>
        </div>

        {state === "loading" ? (
          <div
            aria-busy="true"
            aria-label="Loading notifications"
            className="mt-2 flex max-w-[960px] flex-col gap-1"
          >
            {[52, 40, 60, 34, 48, 38, 56].map((width, index) => (
              <div key={index} className="flex h-16 items-center gap-3 px-3">
                <Skeleton className="size-7 rounded-full" />
                <span className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-2.5" style={{ width: `${width}%` }} />
                  <Skeleton className="h-2 w-[22%]" />
                </span>
                <Skeleton className="h-2.5 w-12" />
              </div>
            ))}
          </div>
        ) : null}

        {state === "error" ? (
          <ErrorState
            className="mt-3"
            title="We couldn’t load your notifications."
            message="The server didn’t answer in time. New notifications still arrive in the bell. Try again in a moment."
            onRetry={onRetry ?? reload}
          />
        ) : null}

        {state === "ready" && items.length === 0 ? (
          <EmptyState
            className="mt-3"
            title="You’re all caught up."
            description="When someone mentions you, assigns you a task, comments on your work or asks for approval, it shows up here."
          />
        ) : null}

        {state === "ready" && items.length > 0 && visible.length === 0 ? (
          <EmptyState
            className="mt-3"
            title="Nothing here."
            description="No notifications match this view."
            action={
              hasFilters ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTab("all");
                    setUnreadOnly(false);
                    setSearch("");
                  }}
                >
                  Clear filters
                </Button>
              ) : null
            }
          />
        ) : null}

        {state === "ready" && days.length > 0 ? (
          <div className="flex max-w-[960px] flex-col gap-4">
            {days.map((day) => (
              <section key={day.label} className="flex flex-col gap-1.5">
                <h2 className="eyebrow px-1 pt-2">{day.label}</h2>
                <div className="divide-y divide-hairline/60 overflow-hidden rounded-xl border border-hairline bg-surface">
                  {day.items.map((item) => (
                    <div
                      key={item.id}
                      className={cn(
                        "relative flex flex-wrap items-start gap-3 p-3 transition-colors hover:bg-hover sm:flex-nowrap",
                        item.unread && "bg-signal/[0.03]",
                      )}
                    >
                      <UnreadDot unread={item.unread} />
                      <ActorAvatar name={item.actor} />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <NotificationSentence item={item} />
                        {item.quote ? (
                          <NotificationQuote>{item.quote}</NotificationQuote>
                        ) : null}
                        {item.kind === "approval" ? (
                          <ApprovalActions
                            onApprove={() => {
                              resolve(item.id);
                              toastSuccess("Approved");
                            }}
                            onDecline={() => {
                              resolve(item.id);
                              toastSuccess("Declined");
                            }}
                          />
                        ) : null}
                      </div>
                      <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                        {item.unread ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Mark ${item.object} as read`}
                            onClick={() => void markRead(item.id)}
                            className="relative z-10 h-6 px-2 text-xs text-ink-2 hover:text-ink"
                          >
                            Mark read
                          </Button>
                        ) : null}
                        <KindChip item={item} />
                        <span className="w-14 text-right font-mono text-xs whitespace-nowrap text-ink-3">
                          {clockTime(item.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
