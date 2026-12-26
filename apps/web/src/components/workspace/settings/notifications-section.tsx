"use client";

import { useEffect, useRef, useState } from "react";
import {
  AtSignIcon,
  BellIcon,
  BellOffIcon,
  CheckIcon,
  CheckSquareIcon,
  InboxIcon,
  MailIcon,
  MessageSquareIcon,
  UnlockIcon,
} from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError } from "@kyren/ui/index";
import { cn } from "@kyren/ui/lib/utils";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { useAsyncData } from "~/src/lib/use-async-data";

import { SettingsHeader, SettingsTile } from "./settings-kit";

const kinds = [
  [
    "mention",
    "Mentions",
    "When someone @mentions you or writes to you in chat.",
    AtSignIcon,
  ],
  [
    "assignment",
    "Assignments",
    "When a task is given to you.",
    CheckSquareIcon,
  ],
  [
    "comment",
    "Comments",
    "Comments on your tasks and docs, and new messages.",
    MessageSquareIcon,
  ],
  [
    "unblock",
    "Unblocked tasks",
    "When a task you own is no longer blocked.",
    UnlockIcon,
  ],
] as const;

const ALL_KINDS = [
  "mention",
  "assignment",
  "comment",
  "unblock",
  "mention_email",
] as const;

function ToggleSwitch({
  checked,
  disabled,
  ariaLabel,
  onCheckedChange,
}: {
  checked: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
      <input
        type="checkbox"
        aria-label={ariaLabel}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onCheckedChange(event.target.checked)}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
      <span
        aria-hidden="true"
        className={cn(
          "h-6 w-11 rounded-full border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface",
          checked
            ? "border-signal bg-signal"
            : "border-hairline-strong bg-sunken",
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-0.5 size-5 rounded-full bg-surface shadow-sm transition-transform",
          checked ? "translate-x-5" : "translate-x-0",
        )}
      />
    </span>
  );
}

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

  const allMuted = ALL_KINDS.every((k) => muted.includes(k));
  const isSaving = pendingKeys.size > 0;
  const activeCount =
    ALL_KINDS.length -
    muted.filter((k) => (ALL_KINDS as readonly string[]).includes(k)).length;
  const inboxActiveCount = kinds.filter(([k]) => !muted.includes(k)).length;
  const emailActive = !muted.includes("mention_email");

  function setAll(mute: boolean) {
    const nextMuted = mute ? [...ALL_KINDS] : [];
    const previous = mutedRef.current;

    mutedRef.current = nextMuted;
    setOverrides(nextMuted);
    setPendingKeys(new Set(ALL_KINDS));

    queueRef.current = queueRef.current.then(async () => {
      try {
        await trpc.notification.setPreferences.mutate({
          mutedKinds: nextMuted as never,
        });
      } catch {
        mutedRef.current = previous;
        setOverrides(previous);
        toastError("Could not save", "Check your connection and try again.");
      } finally {
        setPendingKeys(new Set());
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SettingsHeader
          eyebrow="ACCOUNT"
          title="Notifications"
          description="Choose what appears in your inbox, and what is emailed, for this organization. Changes save as you go."
        />
        {data ? (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-2.5 py-1 font-mono text-[11px] text-ink-2">
              {isSaving ? (
                "Saving…"
              ) : (
                <>
                  <CheckIcon
                    className="size-3 text-success-text"
                    aria-hidden="true"
                  />
                  All saved
                </>
              )}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => setAll(!allMuted)}
            >
              {allMuted ? "Enable all" : "Mute all"}
            </Button>
          </div>
        ) : null}
      </div>

      {status === "error" ? (
        <EmptyState
          title="Notification settings did not load"
          description="Check your connection and try again."
          action={<Button onClick={reload}>Retry</Button>}
        />
      ) : !data ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-[74px] w-full rounded-xl" />
          <div className="rounded-xl border border-hairline bg-surface p-5">
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          </div>
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-hairline bg-surface px-5 py-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center gap-3.5">
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl border",
                  activeCount > 0
                    ? "border-signal/20 bg-signal/10 text-signal"
                    : "border-hairline bg-sunken text-ink-3",
                )}
              >
                {activeCount > 0 ? (
                  <BellIcon className="size-4" aria-hidden="true" />
                ) : (
                  <BellOffIcon className="size-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">
                  {activeCount} of {ALL_KINDS.length} channels active
                </p>
                <p className="text-xs text-ink-3">
                  {activeCount === 0
                    ? "All notifications are muted for this organization."
                    : "Changes save automatically for this organization."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1" aria-hidden="true">
                {ALL_KINDS.map((kind) => {
                  const isOn = !muted.includes(kind);
                  return (
                    <span
                      key={kind}
                      className={cn(
                        "h-1.5 w-6 rounded-full transition-colors",
                        isOn ? "bg-signal" : "bg-hairline",
                      )}
                    />
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full border border-hairline bg-sunken/60 px-2.5 py-1 font-mono text-[11px] text-ink-2">
                  In-app {inboxActiveCount}/4
                </span>
                <span className="rounded-full border border-hairline bg-sunken/60 px-2.5 py-1 font-mono text-[11px] text-ink-2">
                  Email {emailActive ? "active" : "muted"}
                </span>
              </div>
            </div>
          </div>

          <SettingsTile>
            <div className="flex flex-wrap items-center justify-between gap-3 bg-sunken/35 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
                  <InboxIcon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    In-app inbox
                  </h3>
                  <p className="text-xs text-ink-3">
                    Delivered to your Kyren inbox in real time
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-hairline bg-surface px-2.5 py-1 font-mono text-[11px] text-ink-2">
                {inboxActiveCount} of 4 active
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 p-5 md:grid-cols-2">
              {kinds.map(([kind, label, hint, Icon]) => {
                const isActive = !muted.includes(kind);
                return (
                  <div
                    key={kind}
                    className={cn(
                      "flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors",
                      isActive
                        ? "border-hairline bg-surface hover:border-hairline-strong"
                        : "border-hairline/70 bg-sunken/40",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-lg border",
                            isActive
                              ? "border-signal/20 bg-signal/10 text-signal"
                              : "border-hairline bg-sunken text-ink-3",
                          )}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-ink">
                            {label}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 font-mono text-[11px]",
                              isActive
                                ? "bg-success-subtle text-success-text"
                                : "bg-sunken text-ink-3",
                            )}
                          >
                            {isActive ? "Active" : "Muted"}
                          </span>
                        </div>
                      </div>

                      <ToggleSwitch
                        ariaLabel={`Show ${label.toLowerCase()} in my inbox`}
                        checked={isActive}
                        disabled={pendingKeys.has(kind)}
                        onCheckedChange={(checked) => toggle(kind, checked)}
                      />
                    </div>

                    <p className="text-[13px] leading-5 text-ink-2">{hint}</p>
                  </div>
                );
              })}
            </div>
          </SettingsTile>

          <SettingsTile>
            <div className="flex flex-wrap items-center justify-between gap-3 bg-sunken/35 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
                  <MailIcon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    Email delivery
                  </h3>
                  <p className="text-xs text-ink-3">
                    Fallback notifications when you’re away from Kyren
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-hairline bg-surface px-2.5 py-1 font-mono text-[11px] text-ink-2">
                10 min delay
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 px-6 py-5">
              <div className="flex items-start gap-3.5">
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl border",
                    emailActive
                      ? "border-signal/20 bg-signal/10 text-signal"
                      : "border-hairline bg-sunken text-ink-3",
                  )}
                >
                  <MailIcon className="size-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">
                      Chat mention emails
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-mono text-[11px]",
                        emailActive
                          ? "bg-success-subtle text-success-text"
                          : "bg-sunken text-ink-3",
                      )}
                    >
                      {emailActive ? "Active" : "Muted"}
                    </span>
                  </div>
                  <p className="text-[13px] leading-5 text-ink-2">
                    An email when someone @mentions you in chat and you
                    haven&apos;t read it within 10 minutes.
                  </p>
                </div>
              </div>

              <ToggleSwitch
                ariaLabel="Email me when I'm mentioned in chat"
                checked={emailActive}
                disabled={pendingKeys.has("mention_email")}
                onCheckedChange={(checked) => toggle("mention_email", checked)}
              />
            </div>
          </SettingsTile>
        </>
      )}
    </div>
  );
}
