"use client";

import { Label } from "@kyren/ui/shadcn/label";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  KeyRoundIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
} from "lucide-react";

import { authClient } from "@kyren/auth/client";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";

import { copyText } from "~/src/lib/clipboard";
import { SettingsTile } from "./settings-kit";

type Setup = { secret: string; uri: string; backupCodes: string[] };

/** The key inside an otpauth:// link, for typing into an authenticator app. */
export function secretFromUri(uri: string) {
  try {
    return new URL(uri).searchParams.get("secret") ?? "";
  } catch {
    return "";
  }
}

export function TwoFactorSection() {
  const router = useRouter();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  useEffect(() => {
    void authClient
      .getSession()
      .then((result) => setEnabled(Boolean(result.data?.user.twoFactorEnabled)))
      .catch(() => setEnabled(false));
  }, []);

  function reset() {
    setPassword("");
    setCode("");
    setSetup(null);
    setAsking(false);
    setError(null);
  }

  async function start(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const { data, error: failure } = await authClient.twoFactor.enable({
      password,
    });

    setBusy(false);

    if (failure || !data || !("totpURI" in data)) {
      setError("That password didn’t match.");
      return;
    }

    setSetup({
      secret: secretFromUri(data.totpURI),
      uri: data.totpURI,
      backupCodes: data.backupCodes,
    });
    setPassword("");
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const { error: failure } = await authClient.twoFactor.verifyTotp({
      code: code.trim(),
    });

    setBusy(false);

    if (failure) {
      setError("That code didn’t work. Check the time on your phone.");
      return;
    }

    setEnabled(true);
    reset();
    toastSuccess("Two-factor sign-in is on");
  }

  async function turnOff(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const { error: failure } = await authClient.twoFactor.disable({ password });

    setBusy(false);

    if (failure) {
      setError("That password didn’t match.");
      return;
    }

    setEnabled(false);
    reset();
    toastSuccess("Two-factor sign-in is off");
    router.refresh();
  }

  if (enabled === null) return null;

  return (
    <SettingsTile>
      <div className="flex flex-wrap items-center justify-between gap-3 bg-sunken/35 px-6 py-4">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg border",
              enabled
                ? "border-success/30 bg-success-subtle text-success-text"
                : "border-hairline bg-surface text-ink-2",
            )}
          >
            {enabled ? (
              <ShieldCheckIcon className="size-4" aria-hidden="true" />
            ) : (
              <ShieldAlertIcon className="size-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Two-factor sign-in
            </h3>
            <p className="text-xs text-ink-3">
              Ask for a code from an authenticator app after your password.
            </p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px]",
            enabled
              ? "border-success/30 bg-success-subtle text-success-text"
              : "border-hairline bg-surface text-ink-2",
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              enabled ? "bg-success" : "bg-ink-3",
            )}
            aria-hidden="true"
          />
          <span>{enabled ? "On" : "Off"}</span>
        </span>
      </div>

      <div className="px-6 py-5">
        {setup ? (
          <form onSubmit={confirm} className="flex max-w-xl flex-col gap-5">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-ink">
                1. Add key to your authenticator app
              </p>
              <p className="text-[13px] text-ink-3">
                In your authenticator app, add an account with this key, then
                enter the 6-digit code it shows.
              </p>
              <div className="flex items-center gap-2">
                <code
                  aria-label="Setup key"
                  className="flex-1 rounded-lg border border-hairline bg-sunken px-3 py-2 font-mono text-sm break-all text-ink"
                >
                  {setup.secret}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (await copyText(setup.secret)) {
                      setCopiedSecret(true);
                      setTimeout(() => setCopiedSecret(false), 1800);
                    } else {
                      toastError("Copy failed", "Select the key to copy it.");
                    }
                  }}
                  aria-label="Copy key"
                >
                  {copiedSecret ? (
                    <>
                      <CheckIcon className="size-3.5 text-success-text" />
                      Copied
                    </>
                  ) : (
                    <>
                      <CopyIcon className="size-3.5" />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">
                  2. Save your backup codes
                </p>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      if (await copyText(setup.backupCodes.join("\n"))) {
                        setCopiedCodes(true);
                        setTimeout(() => setCopiedCodes(false), 1800);
                      } else {
                        toastError(
                          "Copy failed",
                          "Select the codes to copy them.",
                        );
                      }
                    }}
                  >
                    {copiedCodes ? (
                      <>
                        <CheckIcon className="size-3.5 text-success-text" />
                        Copied
                      </>
                    ) : (
                      <>
                        <CopyIcon className="size-3.5" />
                        Copy all
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const url = URL.createObjectURL(
                        new Blob([setup.backupCodes.join("\n") + "\n"], {
                          type: "text/plain",
                        }),
                      );
                      const link = document.createElement("a");
                      link.href = url;
                      link.download = "kyren-backup-codes.txt";
                      link.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <DownloadIcon className="size-3.5" />
                    Download .txt
                  </Button>
                </div>
              </div>
              <p className="text-[13px] text-ink-3">
                Save these now. Each works once if you lose your phone. They
                won’t be shown again.
              </p>
              <ul
                aria-label="Backup codes"
                className="grid grid-cols-2 gap-2 rounded-xl border border-hairline bg-sunken/40 p-3 font-mono text-sm"
              >
                {setup.backupCodes.map((backup) => (
                  <li
                    key={backup}
                    className="rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-center text-ink"
                  >
                    {backup}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-ink">
                3. Enter the 6-digit code
              </p>
              <Label className="flex flex-col items-stretch gap-1.5 text-sm">
                <span className="text-ink-2">6-digit code</span>
                <Input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  className="max-w-xs font-mono tracking-widest"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  aria-invalid={Boolean(error) || undefined}
                />
              </Label>
            </div>

            {error ? (
              <p role="alert" className="text-[13px] text-danger-text">
                {error}
              </p>
            ) : null}

            <div className="flex gap-2">
              <Button type="submit" disabled={busy || !code.trim()}>
                Turn on
              </Button>
              <Button type="button" variant="ghost" onClick={reset}>
                Cancel
              </Button>
            </div>
          </form>
        ) : asking ? (
          <form
            onSubmit={enabled ? turnOff : start}
            className="flex max-w-md flex-col gap-3 rounded-xl border border-hairline bg-sunken/35 p-5"
          >
            <Label className="flex flex-col items-stretch gap-1.5 text-sm">
              <span className="font-medium text-ink">
                Confirm your password to continue
              </span>
              {enabled ? (
                <span className="text-xs text-ink-3">
                  If your organization requires two-factor sign-in, you will be
                  asked to set it up again before continuing.
                </span>
              ) : null}
              <Input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(error) || undefined}
              />
            </Label>
            {error ? (
              <p role="alert" className="text-[13px] text-danger-text">
                {error}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" disabled={busy || !password}>
                {enabled ? "Turn off" : "Continue"}
              </Button>
              <Button type="button" variant="ghost" onClick={reset}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-sunken/40 px-3 py-1.5 text-xs text-ink-2">
                <SmartphoneIcon
                  className="size-3.5 text-ink-3"
                  aria-hidden="true"
                />
                Authenticator app (TOTP)
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-sunken/40 px-3 py-1.5 text-xs text-ink-2">
                <KeyRoundIcon
                  className="size-3.5 text-ink-3"
                  aria-hidden="true"
                />
                Single-use backup codes
              </span>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                setAsking(true);
                setError(null);
              }}
            >
              {enabled ? "Turn off" : "Set up"}
            </Button>
          </div>
        )}
      </div>
    </SettingsTile>
  );
}
