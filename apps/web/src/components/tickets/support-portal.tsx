"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@kyren/ui/shadcn/button";
import { Label } from "@kyren/ui/shadcn/label";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { apiPath } from "~/src/lib/paths";
import { InitialsAvatar } from "./ticket-visuals";

type View = {
  ref: string;
  subject: string;
  status: string;
  messages: { body: string; from: "you" | "team"; at: string }[];
};

const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const statusWords: Record<string, string> = {
  open: "Open",
  pending: "Waiting for you",
  resolved: "Resolved",
  spam: "Closed",
};

/** What a requester sees at their private link: the conversation and a reply box. */
export function SupportPortal({ token }: { token: string }) {
  const [view, setView] = useState<View | null>(null);
  const [missing, setMissing] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setMissing(false);
    setLoadFailed(null);
    try {
      const response = await fetch(apiPath(`/api/portal/${token}`), {
        cache: "no-store",
      });

      if (requestId !== requestIdRef.current) return;

      if (response.status === 404) {
        setMissing(true);
        return;
      }

      if (response.status === 429) {
        setLoadFailed("Too many requests. Please wait a moment and try again.");
        return;
      }

      if (!response.ok) throw new Error("Ticket unavailable");
      const data = (await response.json()) as View;
      if (requestId === requestIdRef.current) {
        setView(data);
      }
    } catch {
      if (requestId === requestIdRef.current) {
        setLoadFailed("The conversation could not be loaded.");
      }
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(apiPath(`/api/portal/${token}`), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: text }),
      });

      if (!response.ok) {
        if (response.status === 404) {
          setError("This ticket link is no longer available.");
        } else if (response.status === 429) {
          setError(
            "Too many requests. Please wait a moment before sending again.",
          );
        } else {
          setError("Your message could not be sent. Try again in a moment.");
        }
        return;
      }

      setText("");
      await load();
    } catch {
      setError(
        "Could not confirm delivery. Check the conversation before sending again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (missing) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-xl border border-hairline bg-surface p-6">
          <h1 className="text-xl font-semibold text-ink">
            We can&apos;t find that request
          </h1>
          <p className="mt-2 text-sm text-ink-2">
            The link may be incomplete. Open it again from the latest email we
            sent you.
          </p>
        </div>
      </main>
    );
  }

  if (loadFailed) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div className="space-y-3 rounded-xl border border-hairline bg-surface p-6">
          <p role="alert" className="text-sm text-danger-text">
            {loadFailed}
          </p>
          <Button type="button" variant="outline" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      </main>
    );
  }

  if (!view) {
    return (
      <main role="status" className="mx-auto max-w-xl px-4 py-12">
        <div className="space-y-3 rounded-xl border border-hairline bg-surface p-6">
          <span className="sr-only">Loading…</span>
          <div className="h-5 w-32 animate-pulse rounded bg-sunken" />
          <div className="h-7 w-3/4 animate-pulse rounded bg-sunken" />
          <div className="h-24 animate-pulse rounded-xl bg-sunken" />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-10">
      <header className="rounded-xl border border-hairline bg-surface p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-hairline bg-sunken px-2 py-0.5 font-mono text-xs text-ink-2">
            {view.ref}
          </span>
          <span className="rounded-full bg-tint-projects px-2.5 py-0.5 text-xs font-medium text-ink">
            {statusWords[view.status] ?? view.status}
          </span>
        </div>
        <h1 className="mt-2.5 text-xl font-semibold tracking-tight text-ink">
          {view.subject}
        </h1>
      </header>

      {view.messages.length === 0 ? (
        <p className="rounded-xl border border-dashed border-hairline px-4 py-6 text-center text-xs text-ink-3">
          No messages yet.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {view.messages.map((message) => {
            const isTeam = message.from === "team";
            return (
              <li
                key={`${message.at}-${message.from}-${message.body.length}`}
                className={`rounded-xl border p-4 ${
                  isTeam
                    ? "border-hairline bg-sunken/70"
                    : "border-hairline bg-surface"
                }`}
              >
                <p className="mb-2 flex items-center gap-2 text-xs text-ink-2">
                  <InitialsAvatar
                    name={isTeam ? "Support team" : "You"}
                    size="sm"
                    tone={isTeam ? "accent" : "neutral"}
                  />
                  <span className="font-medium text-ink">
                    {isTeam ? "Support team" : "You"}
                  </span>
                  <span className="text-ink-3">
                    · {dateFormat.format(new Date(message.at))}
                  </span>
                </p>
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink">
                  {message.body}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      {view.status === "spam" ? (
        <p className="text-sm text-ink-2">
          Replies are closed for this ticket.
        </p>
      ) : (
        <form
          onSubmit={(event) => void send(event)}
          className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface p-5"
        >
          <Label className="text-sm font-medium" htmlFor="portal-reply">
            Reply
          </Label>
          <Textarea
            id="portal-reply"
            className="min-h-28"
            value={text}
            maxLength={10_000}
            onChange={(event) => setText(event.target.value)}
            required
          />
          {error ? (
            <p role="alert" className="text-sm text-danger-text">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={busy || !text.trim()}
            className="self-start"
          >
            Send reply
          </Button>
        </form>
      )}
    </main>
  );
}
