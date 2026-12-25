"use client";

import {
  BookmarkIcon,
  CheckIcon,
  ChevronDownIcon,
  Trash2Icon,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@kyren/ui/shadcn/popover";

type SavedTaskView = inferRouterOutputs<AppRouter>["taskView"]["list"][number];
export type ViewConfig = SavedTaskView["config"];
export type NewViewConfig =
  inferRouterInputs<AppRouter>["taskView"]["create"]["config"];

/** Pick, save and remove named sets of filters for the task list. */
export function SavedViewsMenu({
  current,
  onApply,
}: {
  current: NewViewConfig;
  onApply: (config: ViewConfig) => void;
}) {
  const trpc = useTrpcClient();
  const [views, setViews] = useState<SavedTaskView[]>([]);
  const [selected, setSelected] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setViews(await trpc.taskView.list.query());
    } catch {
      // Saved views are a convenience; the list works without them.
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  const chosen = views.find((view) => view.id === selected);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);

    try {
      const created = await trpc.taskView.create.mutate({
        name,
        shared,
        config: current,
      });

      toastSuccess("View saved");
      setName("");
      setShared(false);
      setSaving(false);
      await load();
      setSelected(created.id);
    } catch (error) {
      toastError(error, "Could not save the view.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(viewId: string) {
    if (busy) return;
    setBusy(true);
    try {
      await trpc.taskView.remove.mutate({ id: viewId });
      if (selected === viewId) {
        setSelected("");
      }
      setConfirmRemoveId(null);
      await load();
    } catch (error) {
      toastError(error, "Could not remove the view.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) setConfirmRemoveId(null);
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Saved views"
            className="h-8 gap-1.5 border-dashed text-[13px] font-normal"
          >
            <BookmarkIcon className="size-3.5 text-ink-3" />
            <span className="max-w-36 truncate">
              {chosen ? chosen.name : "Saved views"}
            </span>
            <ChevronDownIcon className="size-3.5 text-ink-3" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-0" align="start">
          {views.length === 0 ? (
            <div className="px-3 py-4 text-center text-[13px] text-ink-3">
              No saved views yet.
            </div>
          ) : (
            <div
              role="listbox"
              aria-label="Saved views"
              className="max-h-64 overflow-y-auto p-1"
            >
              {views.map((view) => {
                const isSelected = view.id === selected;

                if (confirmRemoveId === view.id) {
                  return (
                    <div
                      key={view.id}
                      className="flex items-center justify-between gap-2 rounded-sm bg-hover px-2 py-1.5 text-[13px]"
                    >
                      <span className="truncate text-ink">{view.name}</span>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          className="h-6 px-2 text-[12px]"
                          disabled={busy}
                          onClick={() => void remove(view.id)}
                        >
                          Confirm
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[12px]"
                          disabled={busy}
                          onClick={() => setConfirmRemoveId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={view.id}
                    className="group flex items-center gap-1 rounded-sm hover:bg-hover"
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setSelected(view.id);
                        onApply(view.config);
                        setOpen(false);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-[13px] text-ink outline-none"
                    >
                      <CheckIcon
                        className={`size-3.5 shrink-0 text-ink ${
                          isSelected ? "opacity-100" : "opacity-0"
                        }`}
                      />
                      <span className="truncate">{view.name}</span>
                      {view.shared && !view.mine ? (
                        <span className="ml-auto shrink-0 rounded bg-hover px-1.5 py-0.5 text-[11px] text-ink-3">
                          Shared
                        </span>
                      ) : null}
                    </button>
                    {view.mine ? (
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Remove view ${view.name}`}
                        onClick={() => setConfirmRemoveId(view.id)}
                        className="mr-1 shrink-0 rounded p-1 text-ink-3 opacity-0 transition-opacity hover:text-ink group-hover:opacity-100 focus:opacity-100"
                      >
                        <Trash2Icon className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
          {selected ? (
            <div className="border-t border-hairline p-1">
              <button
                type="button"
                onClick={() => {
                  setSelected("");
                  setOpen(false);
                }}
                className="w-full rounded-sm px-2 py-1.5 text-center text-[13px] text-ink-2 hover:bg-hover hover:text-ink"
              >
                Clear selection
              </button>
            </div>
          ) : null}
        </PopoverContent>
      </Popover>

      {saving ? (
        <form onSubmit={save} className="flex flex-wrap items-center gap-2">
          <Input
            aria-label="View name"
            className="h-8 w-40"
            value={name}
            maxLength={60}
            autoFocus
            onChange={(event) => setName(event.target.value)}
          />
          <Label className="flex items-center gap-1.5 text-[13px] text-ink-2">
            <Checkbox
              checked={shared}
              onCheckedChange={(checked) => setShared(checked === true)}
            />
            Share with the team
          </Label>
          <Button type="submit" size="sm" disabled={busy || !name.trim()}>
            Save
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSaving(false)}
          >
            Cancel
          </Button>
        </form>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setSaving(true)}
        >
          Save view
        </Button>
      )}
    </div>
  );
}
