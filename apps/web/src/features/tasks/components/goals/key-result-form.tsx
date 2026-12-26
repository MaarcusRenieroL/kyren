"use client";

import { useState } from "react";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";

export function KeyResultForm({
  objectiveId,
  busy,
  onSave,
}: {
  objectiveId: string;
  busy: boolean;
  onSave: (values: {
    title: string;
    kind: "metric" | "tasks";
    startValue: number;
    targetValue: number;
    currentValue: number;
    unit?: string | null;
    keys: string[];
  }) => Promise<unknown>;
}) {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"metric" | "tasks">("metric");
  const [start, setStart] = useState("0");
  const [target, setTarget] = useState("100");
  const [unit, setUnit] = useState("");
  const [keys, setKeys] = useState("");

  return (
    <form
      className="flex flex-wrap items-center gap-2 text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = title.trim();
        if (!trimmed) return;
        void onSave({
          title: trimmed,
          kind,
          startValue: Number(start) || 0,
          targetValue: Number(target) || 0,
          currentValue: Number(start) || 0,
          unit: kind === "metric" ? unit.trim() || null : null,
          keys:
            kind === "tasks"
              ? keys
                  .split(/[\s,]+/)
                  .map((k) => k.trim())
                  .filter(Boolean)
              : [],
        }).then((ok) => {
          if (ok !== false) {
            setTitle("");
            setKeys("");
            setStart("0");
            setTarget("100");
            setUnit("");
          }
        });
      }}
    >
      <Input
        aria-label="Key result title"
        data-objective={objectiveId}
        placeholder="Key result"
        maxLength={160}
        className="min-w-40 flex-1"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <Select
        aria-label="Key result type"
        value={kind}
        onValueChange={(v) => setKind(v as "metric" | "tasks")}
      >
        <SelectTrigger aria-label="Key result type" size="sm" className="w-28">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="metric">Number</SelectItem>
          <SelectItem value="tasks">Tasks</SelectItem>
        </SelectContent>
      </Select>
      {kind === "metric" ? (
        <>
          <Input
            aria-label="Start value"
            type="number"
            step="any"
            className="w-24"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
          <Input
            aria-label="Target value"
            type="number"
            step="any"
            className="w-24"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
          <Input
            aria-label="Unit"
            placeholder="Unit (e.g. %, $)"
            maxLength={24}
            className="w-28"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          />
        </>
      ) : (
        <Input
          aria-label="Task keys"
          placeholder="Task keys, e.g. APP-1 APP-2"
          className="w-56"
          value={keys}
          onChange={(e) => setKeys(e.target.value)}
        />
      )}
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={busy || !title.trim()}
      >
        Add key result
      </Button>
    </form>
  );
}
