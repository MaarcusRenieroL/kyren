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

type Key = inferRouterOutputs<AppRouter>["apiKey"]["list"][number];

const when = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function ApiKeys() {
  const trpc = useTrpcClient();
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [confirmKey, setConfirmKey] = useState<Key | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const reqIdRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    setFailed(false);
    try {
      const rows = await trpc.apiKey.list.query();
      if (reqIdRef.current !== reqId) return;
      setKeys(rows);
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
    const trimmed = name.trim();
    if (!trimmed) return;

    setBusy(true);
    try {
      const created = await trpc.apiKey.create.mutate({ name: trimmed });
      setFresh(created.key);
      setCopied(false);
      setName("");
      await load();
    } catch (error) {
      toastError(error, "Could not create the key.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke() {
    if (!confirmKey || actingId) return;
    const target = confirmKey;
    setActingId(target.id);
    try {
      await trpc.apiKey.revoke.mutate({ id: target.id });
      setConfirmKey(null);
      toastSuccess("Key revoked");
      await load();
    } catch (error) {
      toastError(error, "Could not revoke the key.");
    } finally {
      setActingId(null);
    }
  }

  async function copyFresh() {
    if (!fresh) return;
    try {
      await navigator.clipboard.writeText(fresh);
      setCopied(true);
      toastSuccess("Key copied");
    } catch {
      toastError("Could not copy key.");
    }
  }

  return (
    <Shell>
      <section
        aria-labelledby="api-keys"
        className="flex max-w-2xl flex-col gap-4"
      >
        <div>
          <h2 id="api-keys" className="text-sm font-semibold text-ink">
            API keys
          </h2>
          <p className="text-sm text-ink-2">
            Keys read tasks and projects over <code>/api/v1</code>. A key sees
            only what you can see, and stops working if you leave.
          </p>
        </div>

        <form
          noValidate
          onSubmit={create}
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <Label className="flex flex-1 flex-col items-stretch gap-1.5 text-sm">
            <span className="text-ink-2">Key name</span>
            <Input
              value={name}
              maxLength={80}
              onChange={(event) => setName(event.target.value)}
            />
          </Label>
          <Button type="submit" disabled={busy || !name.trim()}>
            Create key
          </Button>
        </form>

        {fresh ? (
          <div
            role="status"
            className="rounded-xl border border-hairline bg-surface p-4 text-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium text-ink">Copy your key now.</p>
                <p className="text-ink-3">It won’t be shown again.</p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyFresh()}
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
                  aria-label="Dismiss new key"
                  onClick={() => setFresh(null)}
                >
                  <XIcon className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <code
              aria-label="New API key"
              className="mt-2 block rounded-lg bg-sunken px-3 py-2 font-mono break-all"
            >
              {fresh}
            </code>
          </div>
        ) : null}

        {failed ? (
          <div className="flex items-center gap-3">
            <p role="alert" className="text-sm text-danger-text">
              Could not load keys.
            </p>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : keys === null ? (
          <div
            role="status"
            aria-label="Loading API keys"
            className="flex flex-col gap-2"
          >
            <span className="sr-only">Loading API keys…</span>
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        ) : keys.length === 0 ? (
          <p className="text-sm text-ink-3">No keys yet.</p>
        ) : (
          <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
            {keys.map((key) => (
              <li
                key={key.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <span className="min-w-0">
                  <span className="block truncate text-ink">{key.name}</span>
                  <span className="text-xs text-ink-3">
                    <code>{key.prefix}…</code> · by {key.createdBy} ·{" "}
                    {key.lastUsedAt
                      ? `last used ${when.format(new Date(key.lastUsedAt))}`
                      : "never used"}
                  </span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={actingId === key.id}
                  aria-label={`Revoke ${key.name}`}
                  onClick={() => setConfirmKey(key)}
                >
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AlertDialog
        open={confirmKey !== null}
        onOpenChange={(next) => {
          if (!next && !actingId) setConfirmKey(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Revoke &ldquo;{confirmKey?.name}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Anything using this key will stop working immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(actingId)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={Boolean(actingId)}
              onClick={() => void handleRevoke()}
              className="bg-danger text-on-danger hover:bg-danger/90"
            >
              {actingId ? "Revoking..." : "Revoke"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Shell>
  );
}
