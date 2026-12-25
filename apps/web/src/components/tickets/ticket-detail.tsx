"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, Trash2Icon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { SlaBadge } from "./sla-badge";
import { EmptyState } from "@kyren/ui/components/empty-state";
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
import { toast, toastError } from "@kyren/ui/index";

import { usePageCrumb } from "~/src/components/shell/breadcrumb-context";
import { useAsyncData } from "~/src/lib/use-async-data";
import { isMissing, messageOf } from "./labels";
import { apiPath } from "~/src/lib/paths";

import {
  InitialsAvatar,
  PriorityBadge,
  StatusBadge,
} from "./ticket-visuals";
import { dateFormat, type People, type Ticket } from "./detail/types";
import { TicketAiSummary } from "./detail/ticket-ai-summary";
import { TicketMessages } from "./detail/ticket-messages";
import { TicketReplyForm } from "./detail/ticket-reply-form";
import { TicketSidebar } from "./detail/ticket-sidebar";

export function TicketDetail({ id }: { id: string }) {
  const trpc = useTrpcClient();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data, status, error, reload } = useAsyncData(async () => {
    const [ticket, people] = await Promise.all([
      trpc.tickets.get.query({ id }),
      trpc.tickets.assignees.query(),
    ]);

    return { ticket, people };
  }, [trpc, id]);

  const ticket: Ticket | null = data?.ticket ?? null;
  const people: People = data?.people ?? [];

  usePageCrumb(`/tickets/${id}`, ticket?.ref ?? "Ticket");

  async function run(
    action: () => Promise<unknown>,
    failure: string,
  ): Promise<boolean> {
    setBusy(true);
    try {
      await action();
      reload();
      return true;
    } catch (err) {
      toastError(failure, messageOf(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (status === "error" && !isMissing(error)) {
    return (
      <div className="p-6">
        <EmptyState
          title="The ticket did not load"
          description={messageOf(error)}
          action={<Button onClick={reload}>Retry</Button>}
        />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="p-6">
        <EmptyState
          title="Ticket not found"
          description="It may have been deleted."
          action={
            <Button asChild>
              <Link href="/tickets">Back to tickets</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div
        role="status"
        aria-label="Loading ticket"
        className="flex flex-col gap-6"
      >
        <span className="sr-only">Loading ticket…</span>
        <div className="h-32 animate-pulse rounded-xl border border-hairline bg-surface" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="h-80 animate-pulse rounded-xl border border-hairline bg-surface" />
          <div className="h-80 animate-pulse rounded-xl border border-hairline bg-surface" />
        </div>
      </div>
    );
  }

  const update = (
    changes: Partial<{
      status: "open" | "pending" | "resolved" | "spam";
      priority: "low" | "normal" | "high" | "urgent";
      category: string | null;
      assigneeMemberId: string | null;
    }>,
  ) =>
    run(
      () => trpc.tickets.update.mutate({ id: ticket.id, ...changes }),
      "Could not update the ticket",
    );

  const portalLink =
    ticket.portalToken && typeof window !== "undefined"
      ? `${window.location.origin}${apiPath(`/support/${ticket.portalToken}`)}`
      : null;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-5">
      <div>
        <Link
          href="/tickets"
          className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink hover:underline"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden />
          Tickets
        </Link>
      </div>

      {/* Hero Ticket Header Card */}
      <header className="flex flex-col gap-4 rounded-xl border border-hairline bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-hairline bg-sunken px-2 py-0.5 font-mono text-xs font-medium text-ink-2">
              {ticket.ref}
            </span>
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <SlaBadge label="Answer" clock={ticket.sla.response} alwaysShow />
            <SlaBadge
              label="Resolve"
              clock={ticket.sla.resolution}
              alwaysShow
            />
          </div>
          {ticket.canDelete ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              className="text-ink-2 hover:text-danger-text"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2Icon className="size-3.5" aria-hidden />
              Delete
            </Button>
          ) : null}
        </div>

        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          {ticket.subject}
        </h1>

        <div className="flex flex-wrap items-center gap-2 border-t border-hairline/70 pt-3 text-xs text-ink-2">
          <InitialsAvatar
            name={ticket.requesterName}
            size="sm"
            tone="accent"
          />
          <span className="font-medium text-ink">{ticket.requesterName}</span>
          {ticket.requesterEmail ? (
            <span className="text-ink-3">· {ticket.requesterEmail}</span>
          ) : null}
          <span className="text-ink-3">
            · opened {dateFormat.format(new Date(ticket.createdAt))}
          </span>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <TicketAiSummary
            key={ticket.id}
            ticketId={ticket.id}
            aiAvailable={ticket.aiAvailable}
          />

          <TicketMessages ticket={ticket} />

          {ticket.canReply ? (
            <TicketReplyForm
              key={ticket.id}
              ticket={ticket}
              busy={busy}
              onSendReply={(kind, body) =>
                run(async () => {
                  await trpc.tickets.reply.mutate({
                    id: ticket.id,
                    kind,
                    body,
                  });
                }, "Could not send")
              }
            />
          ) : null}
        </div>

        <TicketSidebar
          ticket={ticket}
          people={people}
          portalLink={portalLink}
          busy={busy}
          onUpdate={update}
          onLinkTask={(taskKey) =>
            run(
              () =>
                trpc.tickets.linkTask.mutate({
                  id: ticket.id,
                  taskKey,
                }),
              taskKey ? "Could not link the task" : "Could not unlink the task",
            )
          }
        />
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete ticket?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete {ticket.ref}? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-danger text-ink-inverse hover:bg-danger/90"
              disabled={busy}
              onClick={async () => {
                if (busy) return;
                setBusy(true);
                try {
                  await trpc.tickets.remove.mutate({ id: ticket.id });
                  toast.success("Ticket deleted");
                  router.push("/tickets");
                } catch (err) {
                  toastError("Could not delete the ticket", messageOf(err));
                  setBusy(false);
                  setConfirmDelete(false);
                }
              }}
            >
              Delete ticket
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
