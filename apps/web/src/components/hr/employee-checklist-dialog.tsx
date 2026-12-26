"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ListChecksIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { Button } from "@kyren/ui/shadcn/button";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@kyren/ui/shadcn/dialog";
import { Input } from "@kyren/ui/shadcn/input";
import { toastError, toastSuccess } from "@kyren/ui/index";

import { messageOf } from "../tickets/labels";

type ChecklistItem =
  inferRouterOutputs<AppRouter>["hr"]["checklistList"][number];

type Props = {
  employee: { id: string; name: string } | null;
  canManage: boolean;
  onClose: () => void;
};

export function EmployeeChecklistDialog({
  employee,
  canManage,
  onClose,
}: Props) {
  const trpc = useTrpcClient();
  const [kind, setKind] = useState<"onboarding" | "offboarding">("onboarding");
  const [items, setItems] = useState<ChecklistItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const requestIdRef = useRef(0);

  const employeeId = employee?.id ?? null;

  const load = useCallback(async () => {
    if (!employeeId) return;
    const reqId = ++requestIdRef.current;
    setFailed(false);
    try {
      const data = await trpc.hr.checklistList.query({ employeeId });
      if (reqId === requestIdRef.current) {
        setItems(data);
      }
    } catch {
      if (reqId === requestIdRef.current) {
        setFailed(true);
      }
    }
  }, [trpc, employeeId]);

  useEffect(() => {
    if (!employeeId) return;
    setItems(null);
    setTitle("");
    setKind("onboarding");
    void load();
  }, [employeeId, load]);

  async function addItem(event: React.FormEvent) {
    event.preventDefault();
    if (!employeeId || busy || !title.trim()) return;
    setBusy(true);
    try {
      await trpc.hr.checklistAdd.mutate({
        employeeId,
        kind,
        title: title.trim(),
      });
      setTitle("");
      toastSuccess("Checklist item added");
      await load();
    } catch (err) {
      toastError("Could not add item", messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleItem(item: ChecklistItem) {
    if (!canManage || busy) return;
    setBusy(true);
    try {
      await trpc.hr.checklistToggle.mutate({
        id: item.id,
        completed: item.completedAt === null,
      });
      await load();
    } catch (err) {
      toastError("Could not update item", messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(item: ChecklistItem) {
    if (!canManage || busy) return;
    setBusy(true);
    try {
      await trpc.hr.checklistRemove.mutate({ id: item.id });
      toastSuccess("Item removed");
      await load();
    } catch (err) {
      toastError("Could not remove item", messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const filtered = (items ?? []).filter((item) => item.kind === kind);
  const completedCount = filtered.filter(
    (item) => item.completedAt !== null,
  ).length;
  const pct =
    filtered.length > 0
      ? Math.round((completedCount / filtered.length) * 100)
      : 0;

  return (
    <Dialog
      open={employee !== null}
      onOpenChange={(next) => !next && !busy && onClose()}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ListChecksIcon className="size-4 text-ink-3" aria-hidden />
            <span>{employee?.name ?? "Checklists"}</span>
          </DialogTitle>
          <DialogDescription>
            Track onboarding and offboarding steps for this employee.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-1 border-b border-hairline">
          {(["onboarding", "offboarding"] as const).map((tab) => {
            const active = kind === tab;
            const count = (items ?? []).filter((i) => i.kind === tab).length;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setKind(tab)}
                className={`-mb-px border-b-2 px-3 py-2 text-sm capitalize transition-colors ${
                  active
                    ? "border-primary font-medium text-ink"
                    : "border-transparent text-ink-2 hover:text-ink"
                }`}
              >
                {tab}
                {items !== null ? (
                  <span className="ml-1.5 rounded-full bg-sunken px-1.5 py-0.5 font-mono text-[11px] text-ink-3">
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {failed ? (
          <div className="flex items-center justify-between rounded-xl border border-hairline p-4 text-sm text-danger-text">
            <span>Could not load checklist items.</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : items === null ? (
          <div role="status" className="space-y-2 py-2">
            <span className="sr-only">Loading checklist…</span>
            <div className="h-9 animate-pulse rounded-lg bg-sunken" />
            <div className="h-9 animate-pulse rounded-lg bg-sunken" />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.length > 0 ? (
              <div className="flex items-center gap-3 text-xs text-ink-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="font-mono tabular-nums text-ink-3">
                  {completedCount}/{filtered.length}
                </span>
              </div>
            ) : null}

            {filtered.length === 0 ? (
              <p className="rounded-xl border border-dashed border-hairline py-6 text-center text-xs text-ink-3">
                No {kind} items yet.
              </p>
            ) : (
              <ul className="divide-y divide-hairline overflow-hidden rounded-xl border border-hairline">
                {filtered.map((item) => {
                  const done = item.completedAt !== null;
                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 px-3 py-2.5 text-sm"
                    >
                      <Checkbox
                        aria-label={item.title}
                        checked={done}
                        disabled={!canManage || busy}
                        onCheckedChange={() => void toggleItem(item)}
                      />
                      <span
                        className={`min-w-0 flex-1 ${
                          done ? "text-ink-3 line-through" : "text-ink"
                        }`}
                      >
                        {item.title}
                      </span>
                      {canManage ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          aria-label={`Remove ${item.title}`}
                          onClick={() => void removeItem(item)}
                        >
                          <Trash2Icon
                            className="size-3.5 text-ink-3"
                            aria-hidden
                          />
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}

            {canManage ? (
              <form className="flex gap-2" onSubmit={(e) => void addItem(e)}>
                <Input
                  aria-label={`New ${kind} item`}
                  placeholder={`Add ${kind} step…`}
                  maxLength={200}
                  disabled={busy}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <Button
                  type="submit"
                  variant="outline"
                  disabled={busy || !title.trim()}
                >
                  <PlusIcon className="size-4" aria-hidden />
                  Add
                </Button>
              </form>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
