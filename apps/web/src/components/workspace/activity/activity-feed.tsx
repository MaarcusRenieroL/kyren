"use client";

import { formatEventTime } from "@kyren/utils";
import { FC, useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIcon, SparklesIcon } from "lucide-react";

import { actorName, describeEvent, getChanges } from "@kyren/audit";
import { useTrpcClient } from "@kyren/api/react";
import { toastError } from "@kyren/ui/index";
import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { ActorAvatar } from "~/src/components/actor-avatar";
import { trpcResult } from "~/src/lib/trpc-result";
import { isRichTextChange, RichTextPreview } from "./rich-text-preview";

export type FeedSelector =
  | { targetType: string; targetId: string }
  | { projectId: string }
  | { teamId: string };

type FeedEvent = {
  id: string;
  action: string;
  targetType: string;
  targetLabel: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  actorUserId: string | null;
  actorName: string | null;
  actorEmail: string | null;
};

/** The sentence for an event, with deleted users and the system named. */
export function sentenceFor(event: FeedEvent) {
  const actor = actorName(
    event.actorName || event.actorEmail
      ? { name: event.actorName, email: event.actorEmail }
      : null,
    event.actorUserId,
  );

  return describeEvent(event, actor);
}

type Category = "Tasks" | "Docs" | "Project" | "Access" | "Other";

function categoryOf(action: string): Category {
  if (action.startsWith("task.")) return "Tasks";
  if (action.startsWith("doc.")) return "Docs";
  if (action.startsWith("project.")) return "Project";
  if (
    action.startsWith("member.") ||
    action.startsWith("role.") ||
    action.startsWith("team.")
  ) {
    return "Access";
  }
  return "Other";
}

function toneOf(action: string): "danger" | "success" | "signal" | "neutral" {
  if (/delete|archive|remove|revoke/i.test(action)) return "danger";
  if (/create|restore|complete|done/i.test(action)) return "success";
  if (/status|visibility|update|assign/i.test(action)) return "signal";
  return "neutral";
}

function dayGroupLabel(value: Date | string): string {
  const date = new Date(value);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const diffDays = Math.round(
    (startToday.getTime() - startDate.getTime()) / 86_400_000,
  );

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear()
      ? { year: "numeric" as const }
      : {}),
  });
}

/** A resource's activity from the unified feed, with "Load more". */
export const ActivityFeed: FC<{
  selector: FeedSelector;
  emptyText?: string;
}> = ({ selector, emptyText = "No activity yet." }) => {
  const trpc = useTrpcClient();
  const [events, setEvents] = useState<FeedEvent[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<Category | "All">("All");
  const [expandedPrevious, setExpandedPrevious] = useState<Set<string>>(
    new Set(),
  );
  const key = JSON.stringify(selector);

  const load = useCallback(
    async (next?: string) => {
      if (next) setLoadingMore(true);
      else setError(null);

      try {
        const { data, error: loadError } = await trpcResult(
          trpc.activity.list.query({
            ...(JSON.parse(key) as FeedSelector),
            cursor: next,
          }),
        );

        if (loadError) {
          if (next) {
            toastError(loadError.statusText, loadError.message);
          } else {
            setError(loadError.message || "Could not load activity.");
          }
          return;
        }

        setEvents((current) =>
          next
            ? [...(current ?? []), ...((data?.items ?? []) as FeedEvent[])]
            : ((data?.items ?? []) as FeedEvent[]),
        );
        setCursor(data?.nextCursor ?? null);
      } finally {
        if (next) setLoadingMore(false);
      }
    },
    [trpc, key],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const categories = useMemo(() => {
    if (!events) return [];
    const set = new Set<Category>();
    for (const event of events) {
      set.add(categoryOf(event.action));
    }
    return Array.from(set);
  }, [events]);

  const filteredEvents = useMemo(() => {
    if (!events) return [];
    if (categoryFilter === "All") return events;
    return events.filter((e) => categoryOf(e.action) === categoryFilter);
  }, [events, categoryFilter]);

  const groupedEvents = useMemo(() => {
    const groups: Array<{ label: string; items: FeedEvent[] }> = [];
    for (const event of filteredEvents) {
      const label = dayGroupLabel(event.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.items.push(event);
      } else {
        groups.push({ label, items: [event] });
      }
    }
    return groups;
  }, [filteredEvents]);

  if (error && !events) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger-subtle px-4 py-3 text-sm text-danger-text">
        <span>{error}</span>
        <Button variant="outline" size="sm" onClick={() => void load()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!events) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3 py-1">
            <Skeleton className="size-7 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!events.length) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <span className="flex size-10 items-center justify-center rounded-xl border border-hairline bg-sunken text-ink-3">
          <ActivityIcon className="size-4" aria-hidden="true" />
        </span>
        <p className="text-sm text-ink-2">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4" data-testid="activity-feed">
      {categories.length > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline/60 pb-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-hairline bg-sunken/40 p-0.5">
            {(["All", ...categories] as const).map((cat) => (
              <Button
                key={cat}
                type="button"
                variant="custom"
                aria-pressed={categoryFilter === cat}
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  "h-7 rounded-md px-2.5 text-xs font-medium transition-colors",
                  categoryFilter === cat
                    ? "bg-ink text-ink-inverse"
                    : "text-ink-2 hover:text-ink",
                )}
              >
                {cat}
              </Button>
            ))}
          </div>
          <span className="font-mono text-[11px] text-ink-3">
            {filteredEvents.length}{" "}
            {filteredEvents.length === 1 ? "event" : "events"}
          </span>
        </div>
      ) : null}

      <div className="flex flex-col gap-5">
        {groupedEvents.map((group) => (
          <div key={group.label} className="flex flex-col gap-2.5">
            <p className="font-mono text-[11px] font-medium tracking-[0.06em] text-ink-3 uppercase">
              {group.label}
            </p>
            <ul className="relative ml-2.5 flex flex-col gap-3 border-l border-hairline/80 pl-5">
              {group.items.map((event) => {
                const tone = toneOf(event.action);
                const category = categoryOf(event.action);
                const humanActor = event.actorName || event.actorEmail;
                const richChanges = getChanges(event).filter(isRichTextChange);

                return (
                  <li
                    key={event.id}
                    className="relative flex flex-col gap-2 rounded-xl border border-hairline/70 bg-surface px-3.5 py-2.5 transition-colors hover:border-hairline-strong"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-4 -left-[25px] size-2 rounded-full ring-4 ring-surface",
                        tone === "danger"
                          ? "bg-danger"
                          : tone === "success"
                            ? "bg-success"
                            : tone === "signal"
                              ? "bg-signal"
                              : "bg-ink-3",
                      )}
                    />
                    <div className="flex min-w-0 items-start gap-2.5">
                      {humanActor ? (
                        <ActorAvatar name={humanActor} size={26} />
                      ) : (
                        <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full border border-hairline bg-sunken text-ink-3">
                          <SparklesIcon className="size-3" aria-hidden="true" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] leading-5 break-words text-ink">
                          {sentenceFor(event)}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-hairline bg-sunken/60 px-1.5 py-px font-mono text-[10px] text-ink-3">
                            {category}
                          </span>
                          <span className="font-mono text-[11px] text-ink-3">
                            {formatEventTime(event.createdAt)}
                          </span>
                        </div>

                        {richChanges.length > 0 ? (
                          <div className="mt-2.5 flex flex-col gap-2">
                            {richChanges.map((change) => {
                              const prevKey = `${event.id}:${change.field}`;
                              const showPrev = expandedPrevious.has(prevKey);
                              return (
                                <div
                                  key={change.field}
                                  className="rounded-lg border border-hairline bg-sunken/35 px-3 py-2.5"
                                >
                                  <div className="mb-1.5 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono text-[11px] font-medium text-ink-2 capitalize">
                                        {change.field}
                                      </span>
                                      <span className="rounded-full border border-hairline bg-surface px-1.5 py-px font-mono text-[10px] text-ink-3">
                                        Preview
                                      </span>
                                    </div>
                                    {change.from ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedPrevious((prev) => {
                                            const next = new Set(prev);
                                            if (next.has(prevKey)) {
                                              next.delete(prevKey);
                                            } else {
                                              next.add(prevKey);
                                            }
                                            return next;
                                          })
                                        }
                                        className="font-mono text-[11px] text-ink-3 hover:text-ink hover:underline"
                                      >
                                        {showPrev
                                          ? "Hide previous"
                                          : "Show previous"}
                                      </button>
                                    ) : null}
                                  </div>
                                  <RichTextPreview value={change.to} />
                                  {showPrev && change.from ? (
                                    <div className="mt-2 border-t border-hairline/60 pt-2">
                                      <p className="mb-1 font-mono text-[10px] tracking-[0.04em] text-ink-3 uppercase">
                                        Previous
                                      </p>
                                      <RichTextPreview
                                        value={change.from}
                                        muted
                                      />
                                    </div>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {cursor ? (
        <div className="flex justify-center pt-1">
          <Button
            variant="outline"
            size="sm"
            loading={loadingMore}
            disabled={loadingMore}
            onClick={() => void load(cursor)}
          >
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
};

/** A team's recent activity as a compact timeline. */
export const TeamActivity: FC<{ teamId: string }> = ({ teamId }) => {
  const trpc = useTrpcClient();
  const [events, setEvents] = useState<FeedEvent[] | null>(null);

  useEffect(() => {
    let live = true;

    void trpcResult(trpc.activity.list.query({ teamId })).then(({ data }) => {
      if (live) setEvents(((data?.items ?? []) as FeedEvent[]).slice(0, 8));
    });

    return () => {
      live = false;
    };
  }, [trpc, teamId]);

  if (!events) return <Skeleton className="h-40 w-full" />;

  if (!events.length) {
    return (
      <p className="text-sm text-ink-2">
        Nothing yet. Work on this team&apos;s tasks and docs shows up here.
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-3.5" data-testid="activity-feed">
      {events.map((event) => {
        const sentence = sentenceFor(event);
        const finished = /done|complet|finish/i.test(
          `${event.action} ${JSON.stringify(event.metadata)}`,
        );
        const started = /progress|start/i.test(
          `${event.action} ${JSON.stringify(event.metadata)}`,
        );

        return (
          <li key={event.id} className="flex gap-2.5">
            <span
              aria-hidden="true"
              className={
                finished
                  ? "mt-1 size-2.5 shrink-0 rounded-full bg-success"
                  : started
                    ? "mt-1 size-2.5 shrink-0 rounded-full border-2 border-warning"
                    : "mt-1 size-2.5 shrink-0 rounded-full border border-ink-3"
              }
            />
            <span className="flex min-w-0 flex-col">
              <span className="text-sm break-words">{sentence}</span>
              <span className="font-mono text-[11px] text-ink-3">
                {formatEventTime(event.createdAt)}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
};
