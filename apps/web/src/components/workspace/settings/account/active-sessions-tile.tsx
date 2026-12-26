"use client";

import { useState } from "react";
import {
  ClockIcon,
  GlobeIcon,
  LaptopIcon,
  SmartphoneIcon,
  TabletIcon,
} from "lucide-react";
import { authClient } from "@kyren/auth/client";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { SettingsTile } from "../settings-kit";

export type SessionRow = {
  token: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  updatedAt: Date | string;
};

export function describeDevice(userAgent?: string | null) {
  const ua = userAgent ?? "";
  const browser = /edg\//i.test(ua)
    ? "Edge"
    : /chrome\//i.test(ua)
      ? "Chrome"
      : /firefox\//i.test(ua)
        ? "Firefox"
        : /safari\//i.test(ua)
          ? "Safari"
          : "Browser";
  const os = /iphone/i.test(ua)
    ? "iPhone"
    : /ipad/i.test(ua)
      ? "iPad"
      : /android/i.test(ua)
        ? "Android"
        : /mac os x/i.test(ua)
          ? "macOS"
          : /windows/i.test(ua)
            ? "Windows"
            : /linux/i.test(ua)
              ? "Linux"
              : "Unknown device";
  const Icon = /iphone|android/i.test(ua)
    ? SmartphoneIcon
    : /ipad/i.test(ua)
      ? TabletIcon
      : LaptopIcon;

  return { name: `${browser} on ${os}`, Icon };
}

export function lastActive(value: Date | string) {
  const minutes = Math.max(
    0,
    Math.round((Date.now() - new Date(value).getTime()) / 60000),
  );

  if (minutes < 2) return "Active now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h ago`;

  return `${Math.floor(minutes / (60 * 24))}d ago`;
}

export function ActiveSessionsTile({
  sessions,
  currentToken,
  revoking,
  onRevoke,
  onRefresh,
}: {
  sessions: SessionRow[] | null;
  currentToken: string | null;
  revoking: string | null;
  onRevoke: (token: string) => void;
  onRefresh: () => Promise<void>;
}) {
  const [revokingOthers, setRevokingOthers] = useState(false);
  const others = (sessions ?? []).filter(
    (session) => session.token !== currentToken,
  );

  return (
    <section aria-labelledby="sessions-title">
      <SettingsTile>
        <div className="flex flex-wrap items-center justify-between gap-3 bg-sunken/35 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
              <LaptopIcon className="size-4" aria-hidden="true" />
            </span>
            <div className="flex items-center gap-2.5">
              <h3
                id="sessions-title"
                className="text-sm font-semibold text-ink"
              >
                Active sessions
              </h3>
              {sessions !== null ? (
                <span className="rounded-full border border-hairline bg-surface px-2.5 py-0.5 font-mono text-[11px] text-ink-2">
                  {sessions.length} active
                </span>
              ) : null}
            </div>
          </div>
          {others.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              type="button"
              loading={revokingOthers}
              disabled={revokingOthers}
              onClick={async () => {
                if (revokingOthers) return;
                setRevokingOthers(true);
                try {
                  const { error } = await authClient.revokeOtherSessions();
                  if (error) {
                    toastError(error, "Could not sign out other devices");
                    return;
                  }
                  toastSuccess("Done", "Every other device is signed out.");
                  await onRefresh();
                } finally {
                  setRevokingOthers(false);
                }
              }}
            >
              Sign out of all other sessions
            </Button>
          ) : null}
        </div>

        {sessions === null ? (
          <div className="flex flex-col gap-3 px-6 py-5">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-2/3 rounded-lg" />
          </div>
        ) : sessions.length === 0 ? (
          <p className="px-6 py-5 text-sm text-ink-2">No sessions to show.</p>
        ) : (
          sessions.map((session) => {
            const { name, Icon } = describeDevice(session.userAgent);
            const here = session.token === currentToken;

            return (
              <div
                key={session.token}
                className="flex items-center gap-4 px-6 py-4 transition-colors hover:bg-sunken/30"
              >
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl border",
                    here
                      ? "border-success/30 bg-success-subtle text-success-text"
                      : "border-hairline bg-sunken text-ink-2",
                  )}
                >
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                    <span className="truncate">{name}</span>
                    {here ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-subtle px-2 py-0.5 font-mono text-[11px] font-normal text-success-text">
                        <span
                          className="size-1.5 rounded-full bg-success"
                          aria-hidden="true"
                        />
                        This device
                      </span>
                    ) : null}
                  </span>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-ink-3">
                    <span className="inline-flex items-center gap-1">
                      <GlobeIcon className="size-3" aria-hidden="true" />
                      {session.ipAddress || "Unknown IP"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ClockIcon className="size-3" aria-hidden="true" />
                      {lastActive(session.updatedAt)}
                    </span>
                  </div>
                </div>
                {here ? null : (
                  <Button
                    variant="outline"
                    size="sm"
                    loading={revoking === session.token}
                    onClick={() => onRevoke(session.token)}
                  >
                    Sign out
                  </Button>
                )}
              </div>
            );
          })
        )}
      </SettingsTile>
    </section>
  );
}
