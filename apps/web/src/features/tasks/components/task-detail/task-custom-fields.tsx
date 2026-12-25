"use client";

import { Button } from "@kyren/ui/shadcn/button";
import { Label } from "@kyren/ui/shadcn/label";
import { useCallback, useEffect, useRef, useState } from "react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { toastError } from "@kyren/ui/index";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";

type Field =
  inferRouterOutputs<AppRouter>["customField"]["valuesForTask"][number];

/** The extra fields an organization defines, editable in place on a task. */
export function TaskCustomFields({
  taskKey,
  canEdit,
}: {
  taskKey: string;
  canEdit: boolean;
}) {
  const trpc = useTrpcClient();
  const [fields, setFields] = useState<Field[]>([]);
  const [failed, setFailed] = useState(false);
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [resetTokens, setResetTokens] = useState<Record<string, number>>({});
  const activeKeyRef = useRef(taskKey);
  activeKeyRef.current = taskKey;

  const load = useCallback(async () => {
    const requestedKey = taskKey;
    try {
      const rows = await trpc.customField.valuesForTask.query({
        key: requestedKey,
      });
      if (activeKeyRef.current !== requestedKey) return;
      setFields(rows);
      setFailed(false);
    } catch {
      if (activeKeyRef.current !== requestedKey) return;
      // Said out loud, so fields never vanish without a word.
      setFailed(true);
    }
  }, [trpc, taskKey]);

  useEffect(() => {
    setFields([]);
    setFailed(false);
    void load();
  }, [load]);

  async function save(field: Field, value: string | null) {
    if ((field.value ?? null) === value || savingIds.has(field.fieldId)) return;

    setSavingIds((prev) => new Set(prev).add(field.fieldId));
    try {
      await trpc.customField.setValue.mutate({
        key: taskKey,
        fieldId: field.fieldId,
        value,
      });
    } catch (error) {
      toastError(error, `Could not save ${field.name}.`);
      setResetTokens((prev) => ({
        ...prev,
        [field.fieldId]: (prev[field.fieldId] ?? 0) + 1,
      }));
    } finally {
      setSavingIds((prev) => {
        const next = new Set(prev);
        next.delete(field.fieldId);
        return next;
      });
    }

    await load();
  }

  if (failed) {
    return (
      <p role="status" className="tile px-[22px] py-[18px] text-sm text-ink-2">
        This task’s details did not load.{" "}
        <Button
          variant="custom"
          type="button"
          className="underline"
          onClick={() => void load()}
        >
          Retry
        </Button>
      </p>
    );
  }

  if (!fields.length) return null;

  return (
    <section aria-label="Custom fields" className="tile px-[22px] py-[18px]">
      <h2 className="mb-3 text-sm font-semibold text-ink">Custom fields</h2>
      <dl className="grid gap-3 sm:grid-cols-2">
        {fields.map((field) => {
          const isSaving = savingIds.has(field.fieldId);
          return (
            <div key={field.fieldId} className="flex flex-col gap-1">
              <dt className="text-xs text-ink-3">
                <Label htmlFor={`field-${field.fieldId}`}>{field.name}</Label>
              </dt>
              <dd>
                {field.type === "select" ? (
                  <Select
                    aria-label={field.name}
                    disabled={!canEdit || isSaving}
                    value={field.value ?? "__unset__"}
                    onValueChange={(value) =>
                      void save(field, value === "__unset__" ? null : value)
                    }
                  >
                    <SelectTrigger
                      id={`field-${field.fieldId}`}
                      aria-label={field.name}
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__unset__">Not set</SelectItem>
                      {field.options.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    // Remount on save so the box shows what the server kept.
                    key={`${field.fieldId}:${field.value ?? ""}:${resetTokens[field.fieldId] ?? 0}`}
                    id={`field-${field.fieldId}`}
                    type={
                      field.type === "number"
                        ? "number"
                        : field.type === "date"
                          ? "date"
                          : "text"
                    }
                    step={field.type === "number" ? "any" : undefined}
                    maxLength={1000}
                    disabled={!canEdit || isSaving}
                    defaultValue={field.value ?? ""}
                    onBlur={(event) =>
                      void save(field, event.target.value.trim() || null)
                    }
                  />
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
