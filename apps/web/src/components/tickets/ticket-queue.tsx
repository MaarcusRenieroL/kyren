"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRightIcon,
  CircleDashedIcon,
  ClockIcon,
  InboxIcon,
  LayersIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  UserCheckIcon,
  XIcon,
} from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { PageHeader } from "@kyren/ui/components/page-header";
import { usePermission } from "~/src/components/permissions/permission-provider";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";

import { SlaBadge } from "./sla-badge";
import { awayLabel } from "./labels";
import { InitialsAvatar, PriorityBadge, StatusBadge } from "./ticket-visuals";
import { useAsyncData } from "~/src/lib/use-async-data";
import { useDebounced } from "~/src/lib/use-debounced";

import { NewTicketDialog } from "./new-ticket-dialog";

type Queue = inferRouterOutputs<AppRouter>["tickets"]["list"];
type View = "mine" | "unassigned" | "open" | "pending" | "resolved" | "spam";
type PriorityFilter = "all" | "urgent" | "high" | "normal" | "low";
type SortOrder = "updated_desc" | "priority_desc" | "updated_asc";

const views: { id: View; label: string }[] = [
  { id: "mine", label: "My tickets" },
  { id: "unassigned", label: "Unassigned" },
  { id: "open", label: "All open" },
  { id: "pending", label: "Pending" },
  { id: "resolved", label: "Resolved" },
  { id: "spam", label: "Spam" },
];

const priorityRank: Record<string, number> = {
  urgent: 4,
  high: 3,
  normal: 2,
  low: 1,
};

const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function TicketQueue({ canCreate }: { canCreate: boolean }) {
  const canManageSla = usePermission("tickets.manage_sla");
  const canManageInbox = usePermission("tickets.manage_inbox");
  const canManageArticles = usePermission("tickets.manage_articles");
  const canManageForms = usePermission("tickets.manage_forms");
  const trpc = useTrpcClient();
  const router = useRouter();
  const [view, setView] = useState<View>("mine");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [sortBy, setSortBy] = useState<SortOrder>("updated_desc");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  // Typing waits a moment before it asks the server; tabs ask at once.
  const q = useDebounced(search, 250);
  const {
    data: queue,
    status,
    reload,
  } = useAsyncData<Queue>(
    () => trpc.tickets.list.query({ view, q: q || undefined }),
    [trpc, view, q],
  );
  const failed = status === "error";

  const visibleTickets = useMemo(() => {
    const items = queue?.tickets ?? [];
    const filtered =
      priorityFilter === "all"
        ? items
        : items.filter((item) => item.priority === priorityFilter);

    if (sortBy === "updated_desc") return filtered;

    return [...filtered].sort((a, b) => {
      if (sortBy === "priority_desc") {
        const diff =
          (priorityRank[b.priority] ?? 0) - (priorityRank[a.priority] ?? 0);
        if (diff !== 0) return diff;
      }
      const timeA = new Date(a.updatedAt).getTime();
      const timeB = new Date(b.updatedAt).getTime();
      return sortBy === "updated_asc" ? timeA - timeB : timeB - timeA;
    });
  }, [queue, priorityFilter, sortBy]);

  const newButton = canCreate ? (
    <Button onClick={() => setCreating(true)}>
      <PlusIcon aria-hidden />
      New ticket
    </Button>
  ) : null;

  // An empty "mine" view offers the action itself; the header drops its copy
  // so the screen keeps one primary button.
  const emptyMine = view === "mine" && !q && queue?.tickets.length === 0;
  const hasAdminTools =
    canManageSla || canManageInbox || canManageArticles || canManageForms;

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % views.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + views.length) % views.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = views.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    setView(views[nextIndex]!.id);
    tabRefs.current[nextIndex]?.focus();
  };

  const kpiCards: {
    id: View;
    label: string;
    subtitle: string;
    icon: typeof UserCheckIcon;
  }[] = [
    {
      id: "mine",
      label: "My tickets",
      subtitle: "Assigned to you",
      icon: UserCheckIcon,
    },
    {
      id: "unassigned",
      label: "Unassigned",
      subtitle: "Waiting for an owner",
      icon: InboxIcon,
    },
    {
      id: "open",
      label: "All open",
      subtitle: "Active across workspace",
      icon: LayersIcon,
    },
    {
      id: "pending",
      label: "Pending",
      subtitle: "Waiting on customer",
      icon: ClockIcon,
    },
  ];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Tickets"
        description="Support requests, from first message to the task that fixes them."
        actions={
          hasAdminTools || !emptyMine ? (
            <div className="flex flex-wrap items-center gap-2">
              {hasAdminTools ? (
                <Button asChild variant="outline">
                  <Link href="/tickets/settings">
                    <SettingsIcon aria-hidden />
                    Settings
                  </Link>
                </Button>
              ) : null}
              {emptyMine ? null : newButton}
            </div>
          ) : null
        }
      />

      {/* KPI summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpiCards.map(({ id, label, subtitle, icon: Icon }) => {
          const active = view === id;
          const count = queue ? queue.counts[id] : null;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-all outline-none hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? "border-primary/40 bg-sunken/70 ring-1 ring-primary/15"
                  : "border-hairline bg-surface hover:border-hairline-strong hover:bg-sunken/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 truncate text-[11px] font-medium uppercase tracking-wider text-ink-3">
                  {id === "unassigned" && count && count > 0 ? (
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-warning-text"
                    />
                  ) : id === "mine" && count && count > 0 ? (
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-primary"
                    />
                  ) : null}
                  {label}
                </span>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-sunken text-ink-3 transition-colors group-hover:text-ink">
                  <Icon className="size-3.5" aria-hidden />
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">
                {count ?? "—"}
              </p>
              <p className="mt-1 truncate text-xs text-ink-3">{subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Underline tabs + filter controls */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline">
          <div
            role="tablist"
            aria-label="Ticket views"
            className="flex flex-wrap gap-1"
          >
            {views.map((item, index) => {
              const active = view === item.id;
              return (
                <Button
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  variant="custom"
                  key={item.id}
                  id={`ticket-tab-${item.id}`}
                  role="tab"
                  aria-selected={active}
                  aria-controls={active ? `ticket-panel-${item.id}` : undefined}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  onClick={() => setView(item.id)}
                  className={`-mb-px rounded-none border-b-2 px-3 py-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "border-primary font-medium text-ink"
                      : "border-transparent text-ink-2 hover:border-hairline-strong hover:text-ink"
                  }`}
                >
                  {item.label}
                  {queue ? (
                    <span
                      className={`ml-1.5 rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                        active
                          ? "bg-sunken text-ink"
                          : "bg-sunken/60 text-ink-3"
                      }`}
                    >
                      {queue.counts[item.id]}
                    </span>
                  ) : null}
                </Button>
              );
            })}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 pb-2 sm:w-auto">
            <Select
              aria-label="Filter queue"
              value={priorityFilter}
              onValueChange={(value) =>
                setPriorityFilter(value as PriorityFilter)
              }
            >
              <SelectTrigger
                aria-label="Filter queue"
                size="sm"
                className="w-36"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Select
              aria-label="Sort tickets"
              value={sortBy}
              onValueChange={(value) => setSortBy(value as SortOrder)}
            >
              <SelectTrigger
                aria-label="Sort tickets"
                size="sm"
                className="w-40"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="updated_desc">Recently updated</SelectItem>
                <SelectItem value="priority_desc">Highest priority</SelectItem>
                <SelectItem value="updated_asc">Oldest updated</SelectItem>
              </SelectContent>
            </Select>
            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-initial">
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-ink-3"
              />
              <Input
                aria-label="Search tickets"
                placeholder="Search tickets"
                maxLength={100}
                className="pr-8 pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="absolute top-2 right-2 rounded p-0.5 text-ink-3 hover:bg-sunken hover:text-ink"
                >
                  <XIcon className="size-3.5" aria-hidden />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Queue list */}
        <div
          id={`ticket-panel-${view}`}
          role="tabpanel"
          aria-labelledby={`ticket-tab-${view}`}
        >
          {failed ? (
            <EmptyState
              title="Tickets did not load"
              description="Check your connection and try again."
              action={
                <Button variant="outline" onClick={() => reload()}>
                  Retry
                </Button>
              }
            />
          ) : !queue ? (
            <div
              role="status"
              aria-label="Loading tickets"
              className="divide-y divide-hairline overflow-hidden rounded-xl border border-hairline bg-surface"
            >
              <span className="sr-only">Loading tickets…</span>
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="flex items-center gap-4 px-4 py-3.5">
                  <div className="h-5 w-14 animate-pulse rounded-md bg-sunken" />
                  <div className="h-4 flex-1 animate-pulse rounded bg-sunken" />
                  <div className="hidden h-5 w-16 animate-pulse rounded-full bg-sunken sm:block" />
                  <div className="hidden h-5 w-16 animate-pulse rounded-full bg-sunken sm:block" />
                  <div className="hidden h-4 w-24 animate-pulse rounded bg-sunken md:block" />
                </div>
              ))}
            </div>
          ) : visibleTickets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-hairline bg-surface/50 py-6">
              <EmptyState
                title={
                  q || priorityFilter !== "all"
                    ? "Nothing matches"
                    : "All caught up"
                }
                description={
                  q || priorityFilter !== "all"
                    ? "Try a different search or priority filter."
                    : "No tickets in this view right now."
                }
                action={
                  emptyMine && priorityFilter === "all" ? newButton : undefined
                }
              />
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-hairline bg-surface">
              <div className="hidden grid-cols-[5rem_minmax(0,1fr)_6.5rem_6rem_9rem_8.5rem_8.5rem_1.25rem] items-center gap-3 border-b border-hairline bg-sunken/50 px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-3 md:grid">
                <span>Ref</span>
                <span>Subject</span>
                <span>Status</span>
                <span>Priority</span>
                <span>Requester</span>
                <span>Assignee</span>
                <span className="text-right">Updated</span>
                <span />
              </div>
              <ul className="divide-y divide-hairline">
                {visibleTickets.map((ticket) => (
                  <li key={ticket.id}>
                    <Link
                      href={`/tickets/${ticket.id}`}
                      className="group grid grid-cols-1 items-center gap-x-3 gap-y-2 px-4 py-3 outline-none transition-colors hover:bg-sunken/70 focus-visible:ring-2 focus-visible:ring-ring md:grid-cols-[5rem_minmax(0,1fr)_6.5rem_6rem_9rem_8.5rem_8.5rem_1.25rem]"
                    >
                      <span>
                        <span className="inline-block rounded-md border border-hairline bg-sunken/70 px-1.5 py-0.5 font-mono text-xs text-ink-2">
                          {ticket.ref}
                        </span>
                      </span>
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="min-w-0 truncate font-medium text-ink">
                          {ticket.subject}
                        </span>
                        <SlaBadge label="Answer" clock={ticket.sla.response} />
                        <SlaBadge
                          label="Resolve"
                          clock={ticket.sla.resolution}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 md:contents">
                        <span>
                          <StatusBadge status={ticket.status} />
                        </span>
                        <span>
                          <PriorityBadge priority={ticket.priority} />
                        </span>
                        <span className="flex min-w-0 items-center gap-2 text-sm text-ink-2">
                          <InitialsAvatar
                            name={ticket.requesterName}
                            size="sm"
                          />
                          <span className="truncate">
                            {ticket.requesterName}
                          </span>
                        </span>
                        <span className="flex min-w-0 items-center gap-2 text-sm text-ink-3">
                          {ticket.assignee ? (
                            <InitialsAvatar
                              name={ticket.assignee}
                              size="sm"
                              tone="accent"
                            />
                          ) : (
                            <CircleDashedIcon
                              className="size-4 shrink-0 text-ink-3"
                              aria-hidden
                            />
                          )}
                          <span className="min-w-0 truncate">
                            {ticket.assignee ?? "Unassigned"}
                            {awayLabel(ticket.assigneeAwayUntil) ? (
                              <span className="block text-xs text-warning-text">
                                {awayLabel(ticket.assigneeAwayUntil)}
                              </span>
                            ) : null}
                          </span>
                        </span>
                        <span className="ml-auto text-right font-mono text-xs tabular-nums text-ink-3 md:ml-0">
                          {dateFormat.format(new Date(ticket.updatedAt))}
                        </span>
                        <span className="hidden justify-end md:flex">
                          <ChevronRightIcon
                            className="size-4 text-ink-3 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
                            aria-hidden
                          />
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <NewTicketDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => router.push(`/tickets/${id}`)}
      />
    </div>
  );
}
