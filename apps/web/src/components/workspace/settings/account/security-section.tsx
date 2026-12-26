"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  LaptopIcon,
  LockIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { authClient } from "@kyren/auth/client";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";

import { SettingsError, SettingsHeader, SettingsTile } from "../settings-kit";
import { ActiveSessionsTile, type SessionRow } from "./active-sessions-tile";

export function SecuritySection({
  twoFactorSlot,
}: {
  twoFactorSlot?: ReactNode;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [touched, setTouched] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [saving, setSaving] = useState(false);
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [currentToken, setCurrentToken] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);

  const getNextError = (value: string) =>
    value.length < 8
      ? "Use at least 8 characters."
      : !/\d/.test(value) || !/[a-z]/.test(value) || !/[A-Z]/.test(value)
        ? "Mix upper and lower case letters with at least one number."
        : undefined;

  const currentError =
    touched.current && !current ? "Enter your current password." : undefined;
  const nextError = touched.next ? getNextError(next) : undefined;
  const confirmError =
    touched.confirm && confirm !== next
      ? "These passwords don’t match. Check both and try again."
      : undefined;

  const passwordChecks = [
    { label: "8+ chars", met: next.length >= 8 },
    { label: "Uppercase", met: /[A-Z]/.test(next) },
    { label: "Lowercase", met: /[a-z]/.test(next) },
    { label: "Number", met: /\d/.test(next) },
  ];
  const strengthCount = passwordChecks.filter((c) => c.met).length;
  const strengthLabel =
    strengthCount === 4
      ? "Strong"
      : strengthCount === 3
        ? "Good"
        : strengthCount === 2
          ? "Fair"
          : "Weak";

  const otherCount =
    sessions === null
      ? 0
      : sessions.filter((session) => session.token !== currentToken).length;

  const loadSessions = useCallback(async () => {
    const [list, active] = await Promise.all([
      authClient.listSessions(),
      authClient.getSession(),
    ]);

    setSessions((list.data as SessionRow[] | null) ?? []);
    setCurrentToken(active.data?.session.token ?? null);
  }, []);

  useEffect(() => {
    void loadSessions().catch(() => setSessions([]));
  }, [loadSessions]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTouched({ current: true, next: true, confirm: true });

    if (!current || getNextError(next) || confirm !== next) return;

    setSaving(true);

    const { error } = await authClient.changePassword({
      currentPassword: current,
      newPassword: next,
      revokeOtherSessions: true,
    });

    setSaving(false);

    if (error) {
      toastError(
        error,
        "That current password does not match. Check it and try again.",
      );
      return;
    }

    setCurrent("");
    setNext("");
    setConfirm("");
    setShowCurrent(false);
    setShowNext(false);
    setShowConfirm(false);
    setTouched({ current: false, next: false, confirm: false });
    toastSuccess("Password changed", "Other devices were signed out.");
    void loadSessions();
  };

  const revoke = async (token: string) => {
    setRevoking(token);
    const { error } = await authClient.revokeSession({ token });
    setRevoking(null);

    if (error) {
      toastError(error, "Could not sign out that device");
      return;
    }

    toastSuccess("Signed out", "That device no longer has access.");
    await loadSessions();
  };

  return (
    <div className="flex flex-col gap-6">
      <SettingsHeader
        eyebrow="SECURITY"
        title="Account security"
        description="Manage your password, active devices, two-factor sign-in, and personal data."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="tile flex items-center gap-3.5 rounded-xl border border-hairline bg-surface px-4 py-3.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-success-subtle text-success-text">
            <KeyRoundIcon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-ink-3">Password</p>
            <p className="text-sm font-semibold text-ink">Protected</p>
            <p className="truncate text-[11px] text-ink-3">
              Signs out other devices on change
            </p>
          </div>
        </div>

        <div className="tile flex items-center gap-3.5 rounded-xl border border-hairline bg-surface px-4 py-3.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sunken text-ink-2">
            <LaptopIcon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-ink-3">Active sessions</p>
            <p className="font-mono text-sm font-semibold text-ink">
              {sessions === null
                ? "…"
                : `${sessions.length} ${sessions.length === 1 ? "device" : "devices"}`}
            </p>
            <p className="truncate text-[11px] text-ink-3">
              {sessions === null
                ? "Checking devices…"
                : otherCount === 0
                  ? "Only this device"
                  : `${otherCount} other signed in`}
            </p>
          </div>
        </div>

        <div className="tile flex items-center gap-3.5 rounded-xl border border-hairline bg-surface px-4 py-3.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-signal/10 text-signal">
            <ShieldCheckIcon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-ink-3">Session hygiene</p>
            <p className="text-sm font-semibold text-ink">Monitored</p>
            <p className="truncate text-[11px] text-ink-3">
              Manage 2FA &amp; privacy below
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
        <form
          onSubmit={submit}
          noValidate
          className={twoFactorSlot ? "xl:col-span-7" : "xl:col-span-12"}
        >
          <SettingsTile>
            <div className="flex items-center gap-3 bg-sunken/35 px-6 py-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
                <LockIcon className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-ink">
                  Change password
                </h3>
                <p className="text-xs text-ink-3">
                  Choose a strong password you don’t use elsewhere.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-4 p-6">
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="current-password"
                  className="text-sm font-medium text-ink"
                >
                  Current password
                </Label>
                <div className="relative">
                  <Input
                    id="current-password"
                    type={showCurrent ? "text" : "password"}
                    autoComplete="current-password"
                    className="pr-10"
                    value={current}
                    aria-invalid={Boolean(currentError) || undefined}
                    aria-describedby={
                      currentError ? "current-password-error" : undefined
                    }
                    onChange={(event) => setCurrent(event.target.value)}
                    onBlur={() =>
                      setTouched((state) => ({ ...state, current: true }))
                    }
                  />
                  <button
                    type="button"
                    aria-label={
                      showCurrent
                        ? "Hide current password"
                        : "Show current password"
                    }
                    onClick={() => setShowCurrent((v) => !v)}
                    className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink"
                  >
                    {showCurrent ? (
                      <EyeOffIcon className="size-3.5" aria-hidden="true" />
                    ) : (
                      <EyeIcon className="size-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <SettingsError id="current-password-error">
                  {currentError}
                </SettingsError>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label
                    htmlFor="new-password"
                    className="text-sm font-medium text-ink"
                  >
                    New password
                  </Label>
                  <div className="relative">
                    <Input
                      id="new-password"
                      type={showNext ? "text" : "password"}
                      autoComplete="new-password"
                      className="pr-10"
                      value={next}
                      aria-invalid={Boolean(nextError) || undefined}
                      aria-describedby={
                        nextError ? "new-password-error" : undefined
                      }
                      onChange={(event) => setNext(event.target.value)}
                      onBlur={() =>
                        setTouched((state) => ({ ...state, next: true }))
                      }
                    />
                    <button
                      type="button"
                      aria-label={
                        showNext ? "Hide new password" : "Show new password"
                      }
                      onClick={() => setShowNext((v) => !v)}
                      className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink"
                    >
                      {showNext ? (
                        <EyeOffIcon className="size-3.5" aria-hidden="true" />
                      ) : (
                        <EyeIcon className="size-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <SettingsError id="new-password-error">
                    {nextError}
                  </SettingsError>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label
                    htmlFor="confirm-password"
                    className="text-sm font-medium text-ink"
                  >
                    Confirm password
                  </Label>
                  <div className="relative">
                    <Input
                      id="confirm-password"
                      type={showConfirm ? "text" : "password"}
                      autoComplete="new-password"
                      className="pr-10"
                      value={confirm}
                      aria-invalid={Boolean(confirmError) || undefined}
                      aria-describedby={
                        confirmError ? "confirm-password-error" : undefined
                      }
                      onChange={(event) => setConfirm(event.target.value)}
                      onBlur={() =>
                        setTouched((state) => ({ ...state, confirm: true }))
                      }
                    />
                    <button
                      type="button"
                      aria-label={
                        showConfirm
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      onClick={() => setShowConfirm((v) => !v)}
                      className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink"
                    >
                      {showConfirm ? (
                        <EyeOffIcon className="size-3.5" aria-hidden="true" />
                      ) : (
                        <EyeIcon className="size-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <SettingsError id="confirm-password-error">
                    {confirmError}
                  </SettingsError>
                </div>
              </div>

              {next ? (
                <div className="flex flex-col gap-2 rounded-lg border border-hairline bg-sunken/40 p-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="grid flex-1 grid-cols-4 gap-1.5"
                      aria-hidden="true"
                    >
                      {[0, 1, 2, 3].map((step) => (
                        <span
                          key={step}
                          className={cn(
                            "h-1 rounded-full transition-colors",
                            step < strengthCount
                              ? strengthCount === 4
                                ? "bg-success"
                                : strengthCount >= 2
                                  ? "bg-warning"
                                  : "bg-danger"
                              : "bg-hairline",
                          )}
                        />
                      ))}
                    </div>
                    <span
                      className={cn(
                        "font-mono text-[11px]",
                        strengthCount === 4
                          ? "text-success-text"
                          : strengthCount >= 2
                            ? "text-warning-text"
                            : "text-danger-text",
                      )}
                    >
                      {strengthLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {passwordChecks.map((check) => (
                      <span
                        key={check.label}
                        className={cn(
                          "inline-flex items-center gap-1 font-mono text-[11px]",
                          check.met ? "text-success-text" : "text-ink-3",
                        )}
                      >
                        <CheckIcon className="size-3" aria-hidden="true" />
                        {check.label}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex items-center gap-3 bg-sunken/50 px-6 py-3.5">
              <p className="text-[13px] text-ink-3">
                Changing it signs you out everywhere else.
              </p>
              <span className="flex-1" />
              <Button
                type="submit"
                variant="outline"
                loading={saving}
                disabled={!current || !next || !confirm}
              >
                Update password
              </Button>
            </div>
          </SettingsTile>
        </form>

        {twoFactorSlot ? (
          <div className="xl:col-span-5">{twoFactorSlot}</div>
        ) : null}
      </div>

      <ActiveSessionsTile
        sessions={sessions}
        currentToken={currentToken}
        revoking={revoking}
        onRevoke={revoke}
        onRefresh={loadSessions}
      />
    </div>
  );
}
