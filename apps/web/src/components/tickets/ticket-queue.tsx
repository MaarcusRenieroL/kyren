"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusIcon, SearchIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { SlaBadge } from "./sla-badge";
import { SlaTargets } from "./sla-targets";
import { IntakeForms } from "./intake-forms";
import { KnowledgeBase } from "./knowledge-base";
import { SavedRepliesPanel } from "./saved-replies";
import { SupportInbox } from "./support-inbox";
import { TicketAssignment } from "./ticket-assignment";
import { PageHeader } from "@kyren/ui/components/page-header";
import { usePermission } from "~/src/components/permissions/permission-provider";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";

import {
  awayLabel,
  priorityLabels,
  priorityTone,
  statusLabels,
  statusTone,
} from "./labels";
import { useAsyncData } from "~/src/lib/use-async-data";
import { useDebounced } from "~/src/lib/use-debounced";

import { NewTicketDialog } from "./new-ticket-dialog";

type Queue = inferRouterOutputs<AppRouter>["tickets"]["list"];
type View = "mine" | "unassigned" | "open" | "pending" | "resolved" | "spam";

const views: { id: View; label: string }[] = [
  { id: "mine", label: "My tickets" },
  { id: "unassigned", label: "Unassigned" },
  { id: "open", label: "All open" },
  { id: "pending", label: "Pending" },
  { id: "resolved", label: "Resolved" },
  { id: "spam", label: "Spam" },
];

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

  const newButton = canCreate ? (
    <Button onClick={() => setCreating(true)}>
      <PlusIcon aria-hidden />
      New ticket
    </Button>
  ) : null;

  // An empty "mine" view offers the action itself; the header drops its copy
  // so the screen keeps one primary button.
  const emptyMine = view === "mine" && !q && queue?.tickets.length === 0;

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

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Tickets"
        description="Support requests, from first message to the task that fixes them."
        actions={emptyMine ? null : newButton}
      />

      {canManageSla ? <SlaTargets /> : null}
      {canManageInbox ? <SupportInbox /> : null}
      {canManageInbox ? <TicketAssignment /> : null}
      {canManageInbox ? <SavedRepliesPanel /> : null}
      {canManageArticles ? <KnowledgeBase /> : null}
      {canManageForms ? <IntakeForms /> : null}

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label="Ticket views"
          className="flex flex-wrap gap-1"
        >
          {views.map((item, index) => (
            <Button
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              variant="custom"
              key={item.id}
              id={`ticket-tab-${item.id}`}
              role="tab"
              aria-selected={view === item.id}
              aria-controls={`ticket-panel-${item.id}`}
              tabIndex={view === item.id ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              onClick={() => setView(item.id)}
              className={`rounded-lg px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                view === item.id
                  ? "bg-sunken font-medium text-ink"
                  : "text-ink-2 hover:bg-sunken"
              }`}
            >
              {item.label}
              {queue ? (
                <span className="ml-1.5 font-mono text-xs text-ink-3">
                  {queue.counts[item.id]}
                </span>
              ) : null}
            </Button>
          ))}
        </div>
        <div className="relative ml-auto w-full max-w-xs">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-ink-3"
          />
          <Input
            aria-label="Search tickets"
            placeholder="Search tickets"
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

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
          <p role="status" className="text-sm text-ink-2">
            Loading tickets…
          </p>
        ) : queue.tickets.length === 0 ? (
          <EmptyState
            title={q ? "Nothing matches" : "All caught up"}
            description={
              q
                ? "Try a different search."
                : "No tickets in this view right now."
            }
            action={emptyMine ? newButton : undefined}
          />
        ) : (
          <ul className="divide-y divide-hairline rounded-xl border border-hairline">
            {queue.tickets.map((ticket) => (
              <li key={ticket.id}>
                <Link
                  href={`/tickets/${ticket.id}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 outline-none hover:bg-sunken focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="w-16 shrink-0 font-mono text-xs text-ink-3">
                    {ticket.ref}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">
                    {ticket.subject}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${statusTone[ticket.status]}`}
                  >
                    {statusLabels[ticket.status]}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${priorityTone[ticket.priority]}`}
                  >
                    {priorityLabels[ticket.priority]}
                  </span>
                  <SlaBadge label="Answer" clock={ticket.sla.response} />
                  <SlaBadge label="Resolve" clock={ticket.sla.resolution} />
                  <span className="w-32 truncate text-sm text-ink-2">
                    {ticket.requesterName}
                  </span>
                  <span className="w-28 truncate text-sm text-ink-3">
                    {ticket.assignee ?? "Unassigned"}
                    {awayLabel(ticket.assigneeAwayUntil) ? (
                      <span className="block text-xs text-warning-text">
                        {awayLabel(ticket.assigneeAwayUntil)}
                      </span>
                    ) : null}
                  </span>
                  <span className="w-32 text-right text-xs text-ink-3">
                    {dateFormat.format(new Date(ticket.updatedAt))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <NewTicketDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => router.push(`/tickets/${id}`)}
      />
    </div>
  );
}
