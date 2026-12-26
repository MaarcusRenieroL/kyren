"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { CheckIcon, CopyIcon, XIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { toastError, toastSuccess } from "@kyren/ui/index";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@kyren/ui/shadcn/alert-dialog";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { Shell } from "./admin-console";

type Hook = inferRouterOutputs<AppRouter>["webhook"]["list"][number];

export function Webhooks() {
  const trpc = useTrpcClient();
  const [hooks, setHooks] = useState<Hook[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [confirmHook, setConfirmHook] = useState<Hook | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const reqIdRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    setFailed(false);
    try {
      const rows = await trpc.webhook.list.query();
      if (reqIdRef.current !== reqId) return;
      setHooks(rows);
    } catch {
      if (reqIdRef.current !== reqId) return;
      setFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const trimmed = url.trim();
    if (!trimmed) return;

    try {
      new URL(trimmed);
    } catch {
      toastError("Enter a valid webhook URL.");
      return;
    }

    setBusy(true);
    try {
      const created = await trpc.webhook.create.mutate({ url: trimmed });
      setSecret(created.secret);
      setCopied(false);
      setUrl("");
      await load();
    } catch (error) {
      toastError(error, "Could not add the webhook.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(hook: Hook) {
    if (actingId) return;
    setActingId(hook.id);
    try {
      await trpc.webhook.setEnabled.mutate({
        id: hook.id,
        enabled: !hook.enabled,
      });
      await load();
    } catch (error) {
      toastError(error, "Could not change the webhook.");
    } finally {
      setActingId(null);
    }
  }

  async function handleRemove() {
    if (!confirmHook || actingId) return;
    const target = confirmHook;
    setActingId(target.id);
    try {
      await trpc.webhook.remove.mutate({ id: target.id });
      setConfirmHook(null);
      toastSuccess("Webhook removed");
      await load();
    } catch (error) {
      toastError(error, "Could not remove the webhook.");
    } finally {
      setActingId(null);
    }
  }

  async function copySecret() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      toastSuccess("Signing secret copied");
    } catch {
      toastError("Could not copy signing secret.");
    }
  }

  return (
    <Shell>
      <section
        aria-labelledby="webhooks"
        className="flex max-w-2xl flex-col gap-4"
      >
        <div>
          <h2 id="webhooks" className="text-sm font-semibold text-ink">
            Webhooks
          </h2>
          <p className="text-sm text-ink-2">
            Kyren sends a signed POST to your address whenever something
            happens. It says what happened and to which item, not the content.
            Use an API key to read the details.
          </p>
        </div>

        <form
          noValidate
          onSubmit={create}
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <Label className="flex flex-1 flex-col items-stretch gap-1.5 text-sm">
            <span className="text-ink-2">Address</span>
            <Input
              type="url"
              placeholder="https://example.com/hooks/kyren"
              value={url}
              maxLength={500}
              onChange={(event) => setUrl(event.target.value)}
            />
          </Label>
          <Button type="submit" disabled={busy || !url.trim()}>
            Add webhook
          </Button>
        </form>

        {secret ? (
          <div
            role="status"
            className="rounded-xl border border-hairline bg-surface p-4 text-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium text-ink">
                  Copy the signing secret now.
                </p>
                <p className="text-ink-3">
                  It won’t be shown again. Use it to check each request’s
                  signature.
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copySecret()}
                >
                  {copied ? (
                    <CheckIcon className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <CopyIcon className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Dismiss signing secret"
                  onClick={() => setSecret(null)}
                >
                  <XIcon className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <code
              aria-label="Signing secret"
              className="mt-2 block rounded-lg bg-sunken px-3 py-2 font-mono break-all"
            >
              {secret}
            </code>
          </div>
        ) : null}

        {failed ? (
          <div className="flex items-center gap-3">
            <p role="alert" className="text-sm text-danger-text">
              Could not load webhooks.
            </p>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : hooks === null ? (
          <div
            role="status"
            aria-label="Loading webhooks"
            className="flex flex-col gap-2"
          >
            <span className="sr-only">Loading webhooks…</span>
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        ) : hooks.length === 0 ? (
          <p className="text-sm text-ink-3">No webhooks yet.</p>
        ) : (
          <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
            {hooks.map((hook) => (
              <li
                key={hook.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <span className="min-w-0">
                  <span className="block truncate text-ink">{hook.url}</span>
                  <span className="text-xs text-ink-3">
                    {hook.events.includes("*")
                      ? "All events"
                      : `${hook.events.length} events`}
                    {hook.enabled ? "" : " · paused"}
                  </span>
                </span>
                <span className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={actingId === hook.id}
                    onClick={() => void toggle(hook)}
                  >
                    {hook.enabled ? "Pause" : "Resume"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={actingId === hook.id}
                    aria-label={`Remove ${hook.url}`}
                    onClick={() => setConfirmHook(hook)}
                  >
                    Remove
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AlertDialog
        open={confirmHook !== null}
        onOpenChange={(next) => {
          if (!next && !actingId) setConfirmHook(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove webhook?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove {confirmHook?.url}? Queued events will be dropped.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(actingId)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={Boolean(actingId)}
              onClick={() => void handleRemove()}
              className="bg-danger text-on-danger hover:bg-danger/90"
            >
              {actingId ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Shell>
  );
}
