"use client";

import { useEffect, useState, type FC, type FormEvent } from "react";
import Link from "next/link";
import {
  ExternalLinkIcon,
  GlobeIcon,
  Link2Icon,
  SlidersHorizontalIcon,
} from "lucide-react";

import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { toastSuccess } from "@kyren/ui/index";
import { useModuleEnabled } from "~/src/components/permissions/permission-provider";
import { copyText } from "~/src/lib/clipboard";
import { paths } from "~/src/lib/paths";

import { awayLabel, priorityLabels, statusLabels } from "./../labels";
import type { People, Ticket } from "./types";

type TicketSidebarProps = {
  ticket: Ticket;
  people: People;
  portalLink: string | null;
  busy: boolean;
  onUpdate: (
    changes: Partial<{
      status: "open" | "pending" | "resolved" | "spam";
      priority: "low" | "normal" | "high" | "urgent";
      category: string | null;
      assigneeMemberId: string | null;
    }>,
  ) => void;
  onLinkTask: (taskKey: string | null) => Promise<boolean>;
};

export const TicketSidebar: FC<TicketSidebarProps> = ({
  ticket,
  people,
  portalLink,
  busy,
  onUpdate,
  onLinkTask,
}) => {
  const [taskKey, setTaskKey] = useState("");
  const tasksEnabled = useModuleEnabled("tasks");
  const [category, setCategory] = useState(ticket.category ?? "");

  useEffect(() => {
    setCategory(ticket.category ?? "");
  }, [ticket.id, ticket.category]);

  const handleLinkSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = taskKey.trim();
    if (busy || !trimmed) return;
    if (await onLinkTask(trimmed)) {
      setTaskKey("");
    }
  };

  const commitCategory = () => {
    const next = category.trim() || null;
    const current = ticket.category ?? null;
    if (busy || next === current) return;
    onUpdate({ category: next });
  };

  return (
    <aside className="flex flex-col gap-4 text-sm">
      {/* Details card */}
      <section className="flex flex-col gap-3.5 rounded-xl border border-hairline bg-surface p-4">
        <div className="flex items-center gap-2 border-b border-hairline pb-3">
          <SlidersHorizontalIcon className="size-3.5 text-ink-3" aria-hidden />
          <h2 className="text-[11px] font-medium uppercase tracking-wider text-ink-3">
            Details
          </h2>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-ink-2">Status</span>
          <Select
            aria-label="Status"
            disabled={!ticket.canUpdate || busy}
            value={ticket.status}
            onValueChange={(value) => onUpdate({ status: value as "open" })}
          >
            <SelectTrigger aria-label="Status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(statusLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-ink-2">Priority</span>
          <Select
            aria-label="Priority"
            disabled={!ticket.canUpdate || busy}
            value={ticket.priority}
            onValueChange={(value) => onUpdate({ priority: value as "normal" })}
          >
            <SelectTrigger aria-label="Priority" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(priorityLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-ink-2">Assignee</span>
          <Select
            aria-label="Assignee"
            disabled={!ticket.canUpdate || busy}
            value={ticket.assigneeMemberId ?? "__unassigned__"}
            onValueChange={(value) =>
              onUpdate({
                assigneeMemberId: value === "__unassigned__" ? null : value,
              })
            }
          >
            <SelectTrigger aria-label="Assignee" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__unassigned__">Unassigned</SelectItem>
              {people.map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  {person.name}
                  {awayLabel(person.awayUntil)
                    ? ` (${awayLabel(person.awayUntil)})`
                    : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {awayLabel(ticket.assigneeAwayUntil) ? (
            <span
              role="status"
              className="rounded-lg border border-hairline bg-tint-sun px-2.5 py-1.5 text-xs text-warning-text"
            >
              The assignee is {awayLabel(ticket.assigneeAwayUntil)}. Consider
              reassigning this ticket.
            </span>
          ) : null}
        </div>

        <Label className="flex flex-col items-stretch gap-1.5">
          <span className="text-xs font-medium text-ink-2">Category</span>
          {ticket.canUpdate ? (
            <Input
              aria-label="Category"
              placeholder="e.g. Billing"
              maxLength={80}
              disabled={busy}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              onBlur={commitCategory}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitCategory();
                }
              }}
            />
          ) : (
            <span className="text-ink">{ticket.category ?? "None"}</span>
          )}
        </Label>
      </section>

      {/* Linked engineering task card */}
      {tasksEnabled ? (
        <section className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface p-4">
          <div className="flex items-center gap-2 border-b border-hairline pb-3">
            <Link2Icon className="size-3.5 text-ink-3" aria-hidden />
            <h2 className="text-[11px] font-medium uppercase tracking-wider text-ink-3">
              Linked task
            </h2>
          </div>

          {ticket.linkedTask ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-sunken/50 px-3 py-2">
              <Link
                href={paths.task(ticket.linkedTask.key)}
                className="inline-flex min-w-0 items-center gap-2 truncate text-ink hover:underline"
              >
                <span className="rounded border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-2">
                  {ticket.linkedTask.key}
                </span>
                <span className="truncate font-medium">
                  {ticket.linkedTask.name}
                </span>
              </Link>
              {ticket.canUpdate ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => onLinkTask(null)}
                >
                  Unlink
                </Button>
              ) : null}
            </div>
          ) : ticket.canUpdate ? (
            <form className="flex gap-2" onSubmit={handleLinkSubmit}>
              <Input
                aria-label="Task key"
                placeholder="KYR-61"
                maxLength={40}
                value={taskKey}
                onChange={(e) => setTaskKey(e.target.value)}
              />
              <Button
                type="submit"
                variant="outline"
                disabled={busy || !taskKey.trim()}
              >
                Link
              </Button>
            </form>
          ) : (
            <span className="text-xs text-ink-3">None</span>
          )}
        </section>
      ) : null}

      {/* Customer portal card */}
      {portalLink ? (
        <section className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface p-4">
          <div className="flex items-center gap-2 border-b border-hairline pb-3">
            <GlobeIcon className="size-3.5 text-ink-3" aria-hidden />
            <h2 className="text-[11px] font-medium uppercase tracking-wider text-ink-3">
              Customer portal
            </h2>
          </div>
          <p className="text-xs text-ink-2">
            The customer can follow this ticket without signing in:
          </p>
          <div className="flex items-center gap-1.5">
            <Input
              readOnly
              aria-label="Customer link"
              className="h-8 font-mono text-xs"
              value={portalLink}
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                void copyText(portalLink).then((done) => {
                  if (done) toastSuccess("Customer link copied");
                })
              }
            >
              Copy
            </Button>
            <Button asChild variant="ghost" size="sm" aria-label="Open portal">
              <a href={portalLink} target="_blank" rel="noreferrer">
                <ExternalLinkIcon className="size-3.5" aria-hidden />
              </a>
            </Button>
          </div>
        </section>
      ) : null}
    </aside>
  );
};
