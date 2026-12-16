"use client";

import { Label } from "@kyren/ui/shadcn/label";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { NativeSelect } from "@kyren/ui/shadcn/native-select";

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

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setFields(await trpc.customField.list.query());
    } catch {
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
    const trimmedName = name.trim();
    if (!trimmedName) return;
    if (type === "select" && parsedOptions.length === 0) {
      toastError("Add at least one choice", "Separate choices with commas.");
      return;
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

  async function remove(field: Field) {
    if (
      !window.confirm(`Remove ${field.name}? Its value on every task is lost.`)
    ) {
      return;
    }

    setActingId(field.id);
    try {
      await trpc.customField.remove.mutate({ id: field.id });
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

        <form onSubmit={create} className="flex flex-wrap items-end gap-2">
          <Label className="flex min-w-40 flex-1 flex-col items-stretch gap-1.5 text-sm">
            <span className="text-ink-2">Name</span>
            <Input
              value={name}
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
            />
          </Label>
          <Label className="flex flex-col items-stretch gap-1.5 text-sm">
            <span className="text-ink-2">Type</span>
            <NativeSelect
              value={type}
              onChange={(event) => setType(event.target.value as FieldType)}
              className="h-9 w-32"
            >
              {types.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </Label>
          {type === "select" ? (
            <Label className="flex min-w-40 flex-1 flex-col items-stretch gap-1.5 text-sm">
              <span className="text-ink-2">Choices, separated by commas</span>
              <Input
                value={choices}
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
          <p role="alert" className="text-sm text-danger-text">
            Could not load the fields.
          </p>
        ) : fields === null ? (
          <p role="status" className="text-sm text-ink-2">
            Loading…
          </p>
        ) : fields.length === 0 ? (
          <p className="text-sm text-ink-3">No task fields yet.</p>
        ) : (
          <ul className="divide-y divide-hairline rounded-xl border border-hairline">
            {fields.map((field) => (
              <li
                key={field.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <span className="min-w-0">
                  <span className="block truncate text-ink">{field.name}</span>
                  <span className="text-xs text-ink-3 capitalize">
                    {field.type}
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
                  onClick={() => void remove(field)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  );
}
