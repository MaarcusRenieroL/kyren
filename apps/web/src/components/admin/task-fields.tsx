"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { toastError, toastSuccess } from "@kyren/ui/index";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@kyren/ui/shadcn/alert-dialog";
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
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { Shell } from "./admin-console";

type Field = inferRouterOutputs<AppRouter>["customField"]["list"][number];

const types = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "select", label: "Select" },
] as const;

type FieldType = (typeof types)[number]["value"];

export function TaskFields() {
  const trpc = useTrpcClient();
  const [fields, setFields] = useState<Field[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<FieldType>("text");
  const [choices, setChoices] = useState("");
  const [busy, setBusy] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [confirmField, setConfirmField] = useState<Field | null>(null);
  const reqIdRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    setFailed(false);
    try {
      const rows = await trpc.customField.list.query();
      if (reqIdRef.current !== reqId) return;
      setFields(rows);
    } catch {
      if (reqIdRef.current !== reqId) return;
      setFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  const parsedOptions = choices
    .split(",")
    .map((choice) => choice.trim())
    .filter(Boolean);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const trimmedName = name.trim();
    if (!trimmedName) return;
    if (type === "select") {
      if (parsedOptions.length === 0) {
        toastError("Add at least one choice", "Separate choices with commas.");
        return;
      }
      if (parsedOptions.length > 30) {
        toastError(
          "Too many choices",
          "Keep select fields to 30 choices or fewer.",
        );
        return;
      }
      if (parsedOptions.some((opt) => opt.length > 60)) {
        toastError(
          "Choice is too long",
          "Keep each choice to 60 characters or fewer.",
        );
        return;
      }
    }

    setBusy(true);
    try {
      await trpc.customField.create.mutate({
        name: trimmedName,
        type,
        options: type === "select" ? parsedOptions : [],
      });
      toastSuccess("Field added");
      setName("");
      setChoices("");
      await load();
    } catch (error) {
      toastError(error, "Could not add the field.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    if (!confirmField || actingId) return;
    const target = confirmField;
    setActingId(target.id);
    try {
      await trpc.customField.remove.mutate({ id: target.id });
      setConfirmField(null);
      toastSuccess("Field removed");
      await load();
    } catch (error) {
      toastError(error, "Could not remove the field.");
    } finally {
      setActingId(null);
    }
  }

  return (
    <Shell>
      <section
        aria-labelledby="fields"
        className="flex max-w-2xl flex-col gap-4"
      >
        <div>
          <h2 id="fields" className="text-sm font-semibold text-ink">
            Task fields
          </h2>
          <p className="text-sm text-ink-2">
            Add fields every task carries, such as a client, a budget or a
            review date.
          </p>
        </div>

        <form
          noValidate
          onSubmit={create}
          className="flex flex-wrap items-end gap-2"
        >
          <Label className="flex min-w-40 flex-1 flex-col items-stretch gap-1.5 text-sm">
            <span className="text-ink-2">Name</span>
            <Input
              value={name}
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
            />
          </Label>
          <div className="flex flex-col gap-1.5 text-sm">
            <span className="text-ink-2">Type</span>
            <div className="w-32">
              <Select
                value={type}
                onValueChange={(value) => setType(value as FieldType)}
              >
                <SelectTrigger aria-label="Type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {types.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {type === "select" ? (
            <Label className="flex min-w-40 flex-1 flex-col items-stretch gap-1.5 text-sm">
              <span className="text-ink-2">Choices, separated by commas</span>
              <Input
                value={choices}
                maxLength={1000}
                onChange={(event) => setChoices(event.target.value)}
              />
            </Label>
          ) : null}
          <Button
            type="submit"
            disabled={
              busy ||
              !name.trim() ||
              (type === "select" && parsedOptions.length === 0)
            }
          >
            Add field
          </Button>
        </form>

        {failed ? (
          <div className="flex items-center gap-3">
            <p role="alert" className="text-sm text-danger-text">
              Could not load the fields.
            </p>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : fields === null ? (
          <div
            role="status"
            aria-label="Loading task fields"
            className="flex flex-col gap-2"
          >
            <span className="sr-only">Loading task fields…</span>
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        ) : fields.length === 0 ? (
          <p className="text-sm text-ink-3">No task fields yet.</p>
        ) : (
          <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
            {fields.map((field) => (
              <li
                key={field.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <span className="min-w-0">
                  <span className="block truncate text-ink">{field.name}</span>
                  <span className="text-xs text-ink-3">
                    {field.type.charAt(0).toUpperCase() + field.type.slice(1)}
                    {field.options.length
                      ? ` · ${field.options.join(", ")}`
                      : ""}
                  </span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={actingId === field.id}
                  aria-label={`Remove ${field.name}`}
                  onClick={() => setConfirmField(field)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AlertDialog
        open={confirmField !== null}
        onOpenChange={(next) => {
          if (!next && !actingId) setConfirmField(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {confirmField?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Its value on every task will be permanently lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(actingId)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={Boolean(actingId)}
              onClick={(event) => {
                event.preventDefault();
                void handleRemove();
              }}
              className="bg-danger text-on-danger hover:bg-danger/90"
            >
              {actingId ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Shell>
  );
}
