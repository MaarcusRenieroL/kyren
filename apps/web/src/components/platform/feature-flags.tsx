"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FlagIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/lib/toast";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";

export function FeatureFlagsRegistry() {
  const trpc = useTrpcClient();
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [rolloutPercent, setRolloutPercent] = useState("100");
  const [defaultEnabled, setDefaultEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["platform", "flags"],
    queryFn: () => trpc.platform.flags.list.query(),
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;
    setSaving(true);
    try {
      await trpc.platform.flags.upsert.mutate({
        key: key.trim(),
        description: description.trim(),
        defaultEnabled,
        rolloutPercent: Math.min(100, Math.max(0, Number(rolloutPercent) || 0)),
      });
      toastSuccess(`Saved flag ${key.trim()}`);
      setKey("");
      setDescription("");
      void refetch();
    } catch (error) {
      toastError(error, "Could not save feature flag");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (flag: {
    key: string;
    description: string;
    defaultEnabled: boolean;
    rolloutPercent: number;
  }) => {
    try {
      await trpc.platform.flags.upsert.mutate({
        ...flag,
        defaultEnabled: !flag.defaultEnabled,
      });
      toastSuccess(`${flag.key} ${!flag.defaultEnabled ? "enabled" : "off"}`);
      void refetch();
    } catch (error) {
      toastError(error, "Could not update flag");
    }
  };

  const remove = async (flagKey: string) => {
    try {
      await trpc.platform.flags.remove.mutate({ key: flagKey });
      toastSuccess(`Deleted flag ${flagKey}`);
      void refetch();
    } catch (error) {
      toastError(error, "Could not delete flag");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl text-ink">
          Global Feature Flag Registry
        </h1>
        <p className="text-sm text-ink-2">
          Typed platform flags with global defaults and percentage rollouts.
        </p>
      </div>

      <form
        onSubmit={save}
        className="grid gap-3 rounded-xl border border-hairline bg-surface p-4 sm:grid-cols-[1fr_1.5fr_100px_auto_auto]"
      >
        <Input
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="flag.key (e.g. realtime.sse)"
          aria-label="Flag key"
          required
        />
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          aria-label="Flag description"
        />
        <Input
          type="number"
          min={0}
          max={100}
          value={rolloutPercent}
          onChange={(e) => setRolloutPercent(e.target.value)}
          aria-label="Rollout percentage"
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => setDefaultEnabled((v) => !v)}
        >
          {defaultEnabled ? "Default: On" : "Default: Off"}
        </Button>
        <Button type="submit" disabled={saving}>
          <PlusIcon className="mr-1.5 size-4" />
          Save
        </Button>
      </form>

      {isLoading ? (
        <div className="h-32 animate-pulse rounded-xl border border-hairline bg-surface" />
      ) : !data || data.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-6 text-sm text-ink-3">
          No global feature flags defined yet.
        </div>
      ) : (
        <div className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
          {data.map((flag) => (
            <div
              key={flag.key}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FlagIcon className="size-3.5 text-signal" />
                  <span className="font-mono font-medium text-ink">
                    {flag.key}
                  </span>
                  <Badge
                    variant={flag.defaultEnabled ? "default" : "secondary"}
                  >
                    {flag.defaultEnabled ? "On" : "Off"} · {flag.rolloutPercent}
                    %
                  </Badge>
                </div>
                {flag.description ? (
                  <p className="mt-0.5 text-xs text-ink-3">
                    {flag.description}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void toggle(flag)}
                >
                  {flag.defaultEnabled ? "Disable" : "Enable"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Delete ${flag.key}`}
                  onClick={() => void remove(flag.key)}
                >
                  <Trash2Icon className="size-4 text-ink-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
