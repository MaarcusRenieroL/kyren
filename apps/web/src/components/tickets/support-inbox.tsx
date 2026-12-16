"use client";

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@kyren/ui/shadcn/collapsible";
import { useCallback, useEffect, useState } from "react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";

/** For people who manage the support email: the address mail providers post to. */
export function SupportInbox() {
  const trpc = useTrpcClient();
  const [state, setState] = useState<{
    enabled: boolean;
    token: string | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      setState(await trpc.tickets.inbox.query());
    } catch {
      setLoadFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  async function change(input: { enabled: boolean; rotate?: boolean }) {
    setBusy(true);

    try {
      setState(await trpc.tickets.setInbox.mutate(input));
      toastSuccess(input.rotate ? "Address replaced" : "Saved");
    } catch (error) {
      toastError(error, "Could not change the support email.");
    } finally {
      setBusy(false);
    }
  }

  const address =
    state?.token && typeof window !== "undefined"
      ? `${window.location.origin}/api/inbound/tickets/${state.token}`
      : null;

  return (
    <Collapsible
      role="group"
      className="rounded-xl border border-hairline px-4 py-3"
    >
      <CollapsibleTrigger className="w-full text-left before:mr-2 before:inline-block before:content-['▸'] data-[state=open]:before:rotate-90 cursor-pointer text-sm font-medium text-ink">
        Email to ticket
      </CollapsibleTrigger>
      <CollapsibleContent forceMount className="data-[state=closed]:hidden">
        <p className="mt-2 text-sm text-ink-2">
          Point your mail provider&apos;s incoming-mail webhook (Resend,
          Postmark, Mailgun or a forwarding rule) at the address below. Each
          email opens a ticket; a reply that keeps [SUP-12] in its subject joins
          that ticket. Anyone who knows the address can open tickets, so keep it
          private.
        </p>
        {state?.enabled && address ? (
          <p className="mt-2 break-all rounded-md bg-sunken p-2 font-mono text-xs">
            {address}
          </p>
        ) : null}
        {loadFailed ? (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 text-sm text-danger-text"
          >
            <span>Could not load support email settings.</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={busy || !state}
              onClick={() => void change({ enabled: !state?.enabled })}
            >
              {state?.enabled ? "Turn off" : "Turn on"}
            </Button>
            {state?.enabled ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void change({ enabled: true, rotate: true })}
              >
                Replace address
              </Button>
            ) : null}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
