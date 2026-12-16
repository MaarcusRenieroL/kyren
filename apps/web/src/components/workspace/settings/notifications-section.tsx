"use client";

import { Label } from "@kyren/ui/shadcn/label";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import { useEffect, useRef, useState } from "react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError } from "@kyren/ui/index";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { useAsyncData } from "~/src/lib/use-async-data";

import { SettingsHeader, SettingsRow, SettingsTile } from "./settings-kit";

const kinds = [
  [
    "mention",
    "Mentions",
    "When someone @mentions you or writes to you in chat.",
  ],
  ["assignment", "Assignments", "When a task is given to you."],
  ["comment", "Comments", "Comments on your tasks and docs, and new messages."],
  ["unblock", "Unblocked tasks", "When a task you own is no longer blocked."],
] as const;

export function NotificationsSection() {
  const trpc = useTrpcClient();
  const { data, status, reload } = useAsyncData(
    () => trpc.notification.getPreferences.query(),
    [trpc],
  );
  const [overrides, setOverrides] = useState<string[] | null>(null);
  const [pendingKeys, setPendingKeys] = useState<Set<string>>(new Set());
  const muted = overrides ?? data?.mutedKinds ?? [];
  const mutedRef = useRef<string[]>(muted);
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    mutedRef.current = overrides ?? data?.mutedKinds ?? [];
  }, [overrides, data?.mutedKinds]);

  function toggle(kind: string, on: boolean) {
    const nextMuted = on
      ? mutedRef.current.filter((k) => k !== kind)
      : [...new Set([...mutedRef.current, kind])];

    mutedRef.current = nextMuted;
    setOverrides(nextMuted);
    setPendingKeys((prev) => new Set(prev).add(kind));

    queueRef.current = queueRef.current.then(async () => {
      try {
        await trpc.notification.setPreferences.mutate({
          mutedKinds: mutedRef.current as never,
        });
      } catch {
        const reverted = on
          ? [...new Set([...mutedRef.current, kind])]
          : mutedRef.current.filter((k) => k !== kind);
        mutedRef.current = reverted;
        setOverrides(reverted);
        toastError("Could not save", "Check your connection and try again.");
      } finally {
        setPendingKeys((prev) => {
          const next = new Set(prev);
          next.delete(kind);
          return next;
        });
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <SettingsHeader
        eyebrow="ACCOUNT"
        title="Notifications"
        description="Choose what appears in your inbox, and what is emailed, for this organization. Changes save as you go."
      />

      {status === "error" ? (
        <EmptyState
          title="Notification settings did not load"
          description="Check your connection and try again."
          action={<Button onClick={reload}>Retry</Button>}
        />
      ) : !data ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <SettingsTile>
          {kinds.map(([kind, label, hint]) => (
            <SettingsRow key={kind} label={label} description={hint}>
              <Label className="flex items-center gap-2 text-sm text-ink">
                <Checkbox
                  aria-label={`Show ${label.toLowerCase()} in my inbox`}
                  className="size-4 accent-[var(--signal)]"
                  checked={!muted.includes(kind)}
                  disabled={pendingKeys.has(kind)}
                  onCheckedChange={(checked) => toggle(kind, checked === true)}
                />
                Show in my inbox
              </Label>
            </SettingsRow>
          ))}
          <SettingsRow
            label="Chat mention emails"
            description="An email when someone @mentions you in chat and you haven't read it within 10 minutes."
          >
            <Label className="flex items-center gap-2 text-sm text-ink">
              <Checkbox
                aria-label="Email me when I'm mentioned in chat"
                className="size-4 accent-[var(--signal)]"
                checked={!muted.includes("mention_email")}
                disabled={pendingKeys.has("mention_email")}
                onCheckedChange={(checked) =>
                  toggle("mention_email", checked === true)
                }
              />
              Email me
            </Label>
          </SettingsRow>
        </SettingsTile>
      )}
    </div>
  );
}
