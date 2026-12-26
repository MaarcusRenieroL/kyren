"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangleIcon, DownloadIcon } from "lucide-react";

import { authClient } from "@kyren/auth/client";
import { useTrpcClient } from "@kyren/api/react";
import { toastError } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";

import { apiPath, paths } from "~/src/lib/paths";

/** A person's own copy of their data, and the way to be erased. */
export function PrivacySection() {
  const trpc = useTrpcClient();
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState("");

  async function download() {
    setBusy(true);

    try {
      const data = await trpc.privacy.exportMine.query();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const link = document.createElement("a");

      link.href = url;
      link.download = "my-kyren-data.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toastError(error, "Could not export your data.");
    } finally {
      setBusy(false);
    }
  }

  async function erase(event: FormEvent) {
    event.preventDefault();
    setBusy(true);

    try {
      await trpc.privacy.eraseMine.mutate({ confirmEmail });
      await authClient.signOut().catch(() => undefined);
      window.location.assign(apiPath(paths.auth.signIn()));
    } catch (error) {
      toastError(error, "Could not erase your account.");
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="flex flex-col justify-between overflow-hidden rounded-xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between gap-3 border-b border-hairline/60 bg-sunken/35 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
              <DownloadIcon className="size-4" aria-hidden="true" />
            </span>
            <h3 className="text-sm font-semibold text-ink">Download my data</h3>
          </div>
          <span className="rounded-full border border-hairline bg-surface px-2.5 py-0.5 font-mono text-[11px] text-ink-2">
            JSON
          </span>
        </div>
        <div className="flex flex-1 flex-col justify-between gap-5 p-6">
          <p className="text-[13px] leading-5 text-ink-2">
            A file with your profile and everything you created in this
            workspace.
          </p>
          <div>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void download()}
            >
              Download
            </Button>
          </div>
        </div>
      </section>

      <section className="flex flex-col justify-between overflow-hidden rounded-xl border border-danger/35 bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between gap-3 border-b border-danger/20 bg-danger-subtle/60 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-danger/30 bg-surface text-danger-text">
              <AlertTriangleIcon className="size-4" aria-hidden="true" />
            </span>
            <h3 className="text-sm font-semibold text-danger-text">
              Delete my account
            </h3>
          </div>
          <span className="rounded-full border border-danger/30 bg-surface px-2.5 py-0.5 font-mono text-[11px] text-danger-text">
            Irreversible
          </span>
        </div>
        <div className="flex flex-1 flex-col justify-between gap-5 p-6">
          <p className="text-[13px] leading-5 text-ink-2">
            Removes you from this workspace. What you wrote stays, without your
            name. If this is your only workspace, your account is erased and you
            are signed out. This cannot be undone.
          </p>
          <form className="flex flex-wrap items-center gap-2" onSubmit={erase}>
            <Input
              aria-label="Type your email to confirm"
              placeholder="Type your email to confirm"
              className="min-w-0 flex-1"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
            />
            <Button
              type="submit"
              variant="destructive"
              disabled={busy || !confirmEmail.trim()}
            >
              Delete my account
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
