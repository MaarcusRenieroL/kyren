"use client";

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@kyren/ui/shadcn/collapsible";
import { useCallback, useEffect, useState } from "react";
import { MessageSquareQuoteIcon } from "lucide-react";

import { authClient } from "@kyren/auth/client";
import { useTrpcClient } from "@kyren/api/react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { Textarea } from "@kyren/ui/shadcn/textarea";

import { useAsyncData } from "~/src/lib/use-async-data";
import { EmbeddedCardHeader, SetupCardTrigger } from "./ticket-visuals";

/** Fills `{customer}`, `{agent}` and `{ticket}` in a saved reply. */
export function fillReply(
  body: string,
  values: { customer: string; agent: string; ticket: string },
) {
  return body
    .replaceAll("{customer}", values.customer)
    .replaceAll("{agent}", values.agent)
    .replaceAll("{ticket}", values.ticket);
}

/** A menu of saved replies in the reply box; picking one inserts it. */
export function SavedReplyPicker({
  customer,
  ticket,
  onInsert,
}: {
  customer: string;
  ticket: string;
  onInsert: (text: string) => void;
}) {
  const trpc = useTrpcClient();
  const replies = useAsyncData(() => trpc.cannedReply.list.query(), [trpc]);
  const [agent, setAgent] = useState("");

  useEffect(() => {
    void authClient
      .getSession()
      .then(({ data }) => setAgent(data?.user.name ?? ""))
      .catch(() => undefined);
  }, []);

  if (!replies.data?.length) return null;

  return (
    <Select
      aria-label="Insert a saved reply"
      value=""
      onValueChange={(value) => {
        const reply = replies.data?.find((r) => r.id === value);

        if (reply) onInsert(fillReply(reply.body, { customer, agent, ticket }));
      }}
    >
      <SelectTrigger
        aria-label="Insert a saved reply"
        size="sm"
        className="w-52"
      >
        <SelectValue placeholder="Insert a saved reply…" />
      </SelectTrigger>
      <SelectContent>
        {replies.data.map((reply) => (
          <SelectItem key={reply.id} value={reply.id}>
            {reply.title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type SavedReply = { id: string; title: string; body: string };
const blank = { id: undefined as string | undefined, title: "", body: "" };

/** For inbox managers: write, edit and remove the saved replies. */
export function SavedRepliesPanel({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const trpc = useTrpcClient();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [replies, setReplies] = useState<SavedReply[]>([]);
  const [draft, setDraft] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<SavedReply | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      setReplies(await trpc.cannedReply.list.query());
      setLoaded(true);
    } catch {
      setLoadFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    if (embedded && !loaded) void load();
  }, [embedded, loaded, load]);

  async function run(work: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true);

    try {
      await work();
      toastSuccess(done);
      await load();
    } catch (error) {
      toastError(error, "Could not save the reply.");
    } finally {
      setBusy(false);
    }
  }

  const body = (
    <div
      className={
        embedded
          ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]"
          : "flex flex-col gap-3"
      }
    >
      <div>
        <p className="text-sm text-ink-2">
          Answers your team sends often. In the text, {"{customer}"},{" "}
          {"{agent}"} and {"{ticket}"} are filled in when a reply is inserted.
        </p>

        {loadFailed ? (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 text-sm text-danger-text"
          >
            <span>Could not load saved replies.</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : (
          <ul
            aria-label="Saved replies"
            className="mt-3 divide-y divide-hairline overflow-hidden rounded-xl border border-hairline text-sm"
          >
            {replies.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-ink-3">
                No saved replies yet.
              </li>
            ) : (
              replies.map((reply) => (
                <li
                  key={reply.id}
                  className={`flex items-center gap-2 px-3 py-2 transition-colors hover:bg-sunken/50 ${
                    draft.id === reply.id ? "bg-sunken/70" : ""
                  }`}
                >
                  <Button
                    variant="custom"
                    type="button"
                    disabled={busy}
                    className="min-w-0 flex-1 truncate text-left font-medium text-ink hover:underline disabled:opacity-60"
                    onClick={() => setDraft(reply)}
                  >
                    {reply.title}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    aria-label={`Delete saved reply ${reply.title}`}
                    onClick={() => setPendingDelete(reply)}
                  >
                    Delete
                  </Button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      <form
        className="flex flex-col gap-3 rounded-xl border border-hairline bg-sunken/30 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy || !draft.title.trim() || !draft.body.trim()) return;
          void run(async () => {
            await trpc.cannedReply.save.mutate(draft);
            setDraft(blank);
          }, "Saved reply saved");
        }}
      >
        <Input
          aria-label="Saved reply title"
          placeholder="Title, e.g. Refund on its way"
          maxLength={120}
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
        <Textarea
          aria-label="Saved reply text"
          rows={5}
          maxLength={10000}
          placeholder="Hi {customer}, …"
          value={draft.body}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
        />
        <div className="flex gap-2">
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={busy || !draft.title.trim() || !draft.body.trim()}
          >
            {draft.id ? "Save changes" : "Add saved reply"}
          </Button>
          {draft.id ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => setDraft(blank)}
            >
              New reply
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );

  const confirmDialog = (
    <AlertDialog
      open={Boolean(pendingDelete)}
      onOpenChange={(next) => {
        if (!next) setPendingDelete(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete saved reply?</AlertDialogTitle>
          <AlertDialogDescription>
            {pendingDelete
              ? `Delete "${pendingDelete.title}"? This cannot be undone.`
              : "This cannot be undone."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-danger text-ink-inverse hover:bg-danger/90"
            disabled={busy}
            onClick={() => {
              const target = pendingDelete;
              if (!target) return;
              setPendingDelete(null);
              void run(async () => {
                await trpc.cannedReply.remove.mutate({ id: target.id });
                if (draft.id === target.id) setDraft(blank);
              }, "Saved reply deleted");
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  if (embedded) {
    return (
      <section className="rounded-xl border border-hairline bg-surface p-6">
        <EmbeddedCardHeader
          icon={MessageSquareQuoteIcon}
          title="Saved replies"
          description="Reusable templates with {customer}, {agent} and {ticket}"
        />
        <div className="mt-4">{body}</div>
        {confirmDialog}
      </section>
    );
  }

  return (
    <Collapsible
      role="group"
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && !loaded) void load();
      }}
      className="rounded-xl border border-hairline bg-surface p-4"
    >
      <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <SetupCardTrigger
          icon={MessageSquareQuoteIcon}
          title="Saved replies"
          description="Reusable templates with {customer}, {agent} and {ticket}"
        />
      </CollapsibleTrigger>
      <CollapsibleContent
        forceMount
        className="mt-4 border-t border-hairline pt-4 data-[state=closed]:hidden"
      >
        {body}
      </CollapsibleContent>
      {confirmDialog}
    </Collapsible>
  );
}
