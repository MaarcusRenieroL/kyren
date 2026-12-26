"use client";

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@kyren/ui/shadcn/collapsible";
import { useCallback, useEffect, useState } from "react";
import { MailIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { copyText } from "~/src/lib/clipboard";
import { apiPath } from "~/src/lib/paths";
import { EmbeddedCardHeader, SetupCardTrigger } from "./ticket-visuals";

/** For people who manage the support email: the address mail providers post to. */
export function SupportInbox({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const trpc = useTrpcClient();
  const [open, setOpen] = useState(false);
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
    if (embedded && !state) void load();
  }, [embedded, state, load]);

  async function change(input: { enabled: boolean; rotate?: boolean }) {
    if (busy) return;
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
      ? `${window.location.origin}${apiPath(`/api/inbound/tickets/${state.token}`)}`
      : null;

  const body = (
    <>
      <p className="text-sm text-ink-2">
        Point your mail provider&apos;s incoming-mail webhook (Resend, Postmark,
        Mailgun or a forwarding rule) at the address below. Each email opens a
        ticket; a reply that keeps [SUP-12] in its subject joins that ticket.
        Anyone who knows the address can open tickets, so keep it private.
      </p>
      {state?.enabled && address ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-sunken/60 p-3">
          <span className="rounded-full bg-tint-teams px-2 py-0.5 text-[11px] font-medium text-ink">
            Enabled
          </span>
          <p className="min-w-0 flex-1 break-all font-mono text-xs text-ink">
            {address}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              void copyText(address).then((done) => {
                if (done) toastSuccess("Webhook address copied");
              })
            }
          >
            Copy
          </Button>
        </div>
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
    </>
  );

  if (embedded) {
    return (
      <section className="rounded-xl border border-hairline bg-surface p-6">
        <EmbeddedCardHeader
          icon={MailIcon}
          title="Email to ticket"
          description="Forward incoming support mail to open tickets automatically"
        />
        <div className="mt-4">{body}</div>
      </section>
    );
  }

  return (
    <Collapsible
      role="group"
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && !state) void load();
      }}
      className="rounded-xl border border-hairline bg-surface p-4"
    >
      <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <SetupCardTrigger
          icon={MailIcon}
          title="Email to ticket"
          description="Forward incoming support mail to open tickets automatically"
        />
      </CollapsibleTrigger>
      <CollapsibleContent
        forceMount
        className="mt-4 border-t border-hairline pt-4 data-[state=closed]:hidden"
      >
        {body}
      </CollapsibleContent>
    </Collapsible>
  );
}
