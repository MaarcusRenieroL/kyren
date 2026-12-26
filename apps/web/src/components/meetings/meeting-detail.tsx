"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { PageHeader } from "@kyren/ui/components/page-header";
import { Button } from "@kyren/ui/shadcn/button";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { toastError, toastSuccess } from "@kyren/ui/index";

import { useCurrentUserId } from "~/src/components/permissions/permission-provider";
import { usePageCrumb } from "~/src/components/shell/breadcrumb-context";
import { useAsyncData } from "~/src/lib/use-async-data";
import { recapActionItems } from "./recap";
import { ActionItems } from "./action-items";

const when = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const answers = ["yes", "maybe", "no"] as const;

/** How an attendee's answer reads in the list. */
const answerLabel: Record<string, string> = {
  yes: "Going",
  maybe: "Maybe",
  no: "Not going",
  invited: "Not answered",
};

/** One meeting: the join link, who is coming, shared notes and the AI recap. */
export function MeetingDetail({ id }: { id: string }) {
  const trpc = useTrpcClient();
  const userId = useCurrentUserId();
  const meeting = useAsyncData(
    () => trpc.meeting.get.query({ id }),
    [trpc, id],
  );
  const [notes, setNotes] = useState("");
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const [notesDirty, setNotesDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const prevLoadedIdRef = useRef<string | undefined>(undefined);

  usePageCrumb(`/calendar/meetings/${id}`, meeting.data?.title ?? "Meeting");

  const loadedId = meeting.data?.id;
  const loadedNotes = meeting.data?.notes;

  useEffect(() => {
    if (!loadedId) return;
    if (prevLoadedIdRef.current !== loadedId) {
      prevLoadedIdRef.current = loadedId;
      setNotesDirty(false);
      setNotes(loadedNotes ?? "");
      return;
    }
    if (!notesDirty) {
      setNotes(loadedNotes ?? "");
    }
  }, [loadedId, loadedNotes, notesDirty]);

  async function run(label: string, action: () => Promise<unknown>) {
    setBusy(label);

    try {
      await action();
      meeting.reload();
    } catch (error) {
      toastError(error, `Could not ${label}.`);
    } finally {
      setBusy(null);
    }
  }

  if (meeting.status === "error") {
    const err = meeting.error as {
      data?: { code?: string };
      message?: string;
    } | null;
    const isNotFound =
      err?.data?.code === "NOT_FOUND" || /not found/i.test(err?.message ?? "");

    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <EmptyState
          title={isNotFound ? "Meeting not found" : "Could not load meeting"}
          description={
            isNotFound
              ? "It may have been removed, or you were not invited."
              : "Something went wrong while loading this meeting."
          }
        />
        <div className="flex items-center gap-3">
          {!isNotFound ? (
            <Button variant="outline" size="sm" onClick={meeting.reload}>
              Retry
            </Button>
          ) : null}
          <Link href="/calendar/meetings" className="text-sm underline">
            Back to meetings
          </Link>
        </div>
      </div>
    );
  }

  const data = meeting.data;

  if (!data) return <div className="p-6 text-sm text-ink-2">Loading…</div>;

  const mine = data.attendees.find(
    (person) => person.userId === userId,
  )?.response;

  const canceled = data.status === "canceled";

  return (
    <div className="flex w-full flex-col gap-5">
      <Link
        href="/calendar/meetings"
        className="flex items-center gap-1 text-sm text-ink-2 hover:text-ink"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Back to meetings
      </Link>

      <PageHeader
        title={data.title}
        description={`${when.format(new Date(data.startsAt))} · ${data.durationMinutes} min${canceled ? " · Canceled" : ""}`}
        actions={
          canceled ? undefined : (
            <Button asChild>
              <a href={data.joinUrl} target="_blank" rel="noopener noreferrer">
                Join video call
              </a>
            </Button>
          )
        }
      />

      {data.agenda ? (
        <section aria-label="Agenda" className="tile px-5 py-4">
          <h2 className="mb-2 text-sm font-semibold text-ink">Agenda</h2>
          <p className="whitespace-pre-wrap text-sm text-ink-2">
            {data.agenda}
          </p>
        </section>
      ) : null}

      <section aria-label="Attendees" className="tile px-5 py-4">
        <h2 className="mb-2 text-sm font-semibold text-ink">Who is coming</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {data.attendees.map((person) => (
            <li key={person.userId} className="flex justify-between">
              <span>{person.name}</span>
              <span className="text-ink-3">
                {answerLabel[person.response] ?? person.response}
              </span>
            </li>
          ))}
        </ul>
        {canceled || !mine || data.organizerUserId === userId ? null : (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-sm text-ink-2">Your answer:</span>
            {answers.map((response) => (
              <Button
                key={response}
                size="sm"
                variant={mine === response ? "secondary" : "outline"}
                aria-pressed={mine === response}
                disabled={busy !== null}
                onClick={() =>
                  void run("answer", () =>
                    trpc.meeting.respond.mutate({ id, response }),
                  )
                }
              >
                {response === "yes"
                  ? "Yes"
                  : response === "no"
                    ? "No"
                    : "Maybe"}
              </Button>
            ))}
          </div>
        )}
      </section>

      <section
        aria-label="Notes"
        className="tile flex flex-col gap-2 px-5 py-4"
      >
        <h2 className="text-sm font-semibold text-ink">Shared notes</h2>
        <Textarea
          aria-label="Meeting notes"
          rows={8}
          value={notes}
          maxLength={20000}
          disabled={canceled || busy !== null}
          onChange={(event) => {
            setNotes(event.target.value);
            setNotesDirty(true);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={canceled || busy !== null}
            onClick={() => {
              const snapshot = notes;
              void run("save the notes", async () => {
                await trpc.meeting.saveNotes.mutate({ id, notes: snapshot });
                if (notesRef.current === snapshot) setNotesDirty(false);
                toastSuccess("Notes saved");
              });
            }}
          >
            Save notes
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={
              canceled || busy !== null || !notes.trim() || !data.aiAvailable
            }
            title={
              data.aiAvailable
                ? undefined
                : "An administrator needs to turn on AI for this workspace."
            }
            onClick={() => {
              const snapshot = notes;
              void run("write the recap", async () => {
                await trpc.meeting.saveNotes.mutate({ id, notes: snapshot });
                if (notesRef.current === snapshot) setNotesDirty(false);
                await trpc.meeting.summarize.mutate({ id });
              });
            }}
          >
            Recap with AI
          </Button>
        </div>
        {data.summary ? (
          <div className="mt-2 rounded-lg bg-sunken p-3">
            <h3 className="mb-1 text-xs font-semibold text-ink-2">AI recap</h3>
            <p className="whitespace-pre-wrap text-sm text-ink">
              {data.summary}
            </p>
          </div>
        ) : null}
        {canceled || data.organizerUserId !== userId
          ? null
          : (() => {
              const actionItems = recapActionItems(data.summary);
              return actionItems.length > 0 ? (
                <ActionItems meetingId={id} items={actionItems} />
              ) : null;
            })()}
      </section>

      {canceled || data.organizerUserId !== userId ? null : (
        <div>
          <Button
            variant="outline"
            size="sm"
            disabled={busy !== null}
            onClick={() => {
              if (!window.confirm("Cancel this meeting for everyone?")) return;
              void run("cancel the meeting", () =>
                trpc.meeting.cancel.mutate({ id }),
              );
            }}
          >
            Cancel meeting
          </Button>
        </div>
      )}
    </div>
  );
}
