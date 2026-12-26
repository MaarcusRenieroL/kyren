"use client";

import {
  useEffect,
  useRef,
  useState,
  type FC,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { LockIcon, ReplyIcon } from "lucide-react";

import { Button } from "@kyren/ui/shadcn/button";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { SavedReplyPicker } from "./../saved-replies";
import { SuggestedArticles } from "./../suggested-articles";
import type { Ticket } from "./types";

type TicketReplyFormProps = {
  ticket: Ticket;
  busy: boolean;
  onSendReply: (kind: "reply" | "note", body: string) => Promise<boolean>;
};

const replyKinds = ["reply", "note"] as const;

export const TicketReplyForm: FC<TicketReplyFormProps> = ({
  ticket,
  busy,
  onSendReply,
}) => {
  const isSpam = ticket.status === "spam";
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<"reply" | "note">(isSpam ? "note" : "reply");
  const radioRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (isSpam && kind === "reply") {
      setKind("note");
    }
  }, [isSpam, kind]);

  const submitReply = async () => {
    if (busy || !body.trim()) return;
    const effectiveKind = isSpam ? "note" : kind;
    if (await onSendReply(effectiveKind, body)) {
      setBody("");
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitReply();
  };

  const handleRadioKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (isSpam) return;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % replyKinds.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + replyKinds.length) % replyKinds.length;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    setKind(replyKinds[nextIndex]!);
    radioRefs.current[nextIndex]?.focus();
  };

  const isNote = kind === "note" || isSpam;

  return (
    <form
      className={`flex flex-col overflow-hidden rounded-xl border transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20 ${
        isNote
          ? "border-dashed border-hairline-strong bg-surface"
          : "border-hairline bg-surface"
      }`}
      onSubmit={handleSubmit}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-3.5 py-2.5 ${
          isNote ? "bg-tint-sun/70" : "bg-sunken/35"
        }`}
      >
        <div role="radiogroup" aria-label="Reply type" className="flex gap-1">
          {replyKinds.map((value, index) => {
            const disabled = value === "reply" && isSpam;
            const selected = kind === value;
            return (
              <Button
                ref={(el) => {
                  radioRefs.current[index] = el;
                }}
                variant="custom"
                key={value}
                type="button"
                role="radio"
                disabled={disabled}
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onKeyDown={(e) => handleRadioKeyDown(e, index)}
                onClick={() => !disabled && setKind(value)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  selected
                    ? "bg-surface text-ink shadow-xs ring-1 ring-hairline"
                    : "text-ink-2 hover:bg-surface/60 hover:text-ink"
                }`}
              >
                {value === "reply" ? (
                  <ReplyIcon className="size-3.5" aria-hidden />
                ) : (
                  <LockIcon className="size-3.5" aria-hidden />
                )}
                {value === "reply" ? "Reply" : "Internal note"}
              </Button>
            );
          })}
        </div>
        {kind === "reply" && !isSpam ? (
          <SavedReplyPicker
            customer={ticket.requesterName}
            ticket={ticket.subject}
            onInsert={(text) =>
              setBody((current) => (current ? `${current}\n\n${text}` : text))
            }
          />
        ) : null}
      </div>

      <div className="flex flex-col gap-3 p-3.5">
        {isSpam ? (
          <p className="text-xs text-ink-3">
            Spam tickets cannot receive public replies — add an internal note or
            change the status first.
          </p>
        ) : null}

        {kind === "reply" && !isSpam ? (
          <SuggestedArticles
            subject={ticket.subject}
            onInsert={(text) =>
              setBody((current) => (current ? `${current}\n\n${text}` : text))
            }
          />
        ) : null}

        <Textarea
          aria-label={kind === "reply" ? "Reply" : "Internal note"}
          rows={4}
          maxLength={20000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="resize-none border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              void submitReply();
            }
          }}
          placeholder={
            kind === "reply"
              ? "Write to the requester…"
              : "Only your team sees this…"
          }
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-hairline bg-sunken/30 px-3.5 py-2.5">
        <span className="flex items-center gap-2 text-[11px] text-ink-3">
          <span>
            {isNote
              ? "Private to workspace staff"
              : "Sends email & updates portal"}
          </span>
          <kbd className="hidden rounded border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-2 sm:inline-block">
            ⌘↵
          </kbd>
        </span>
        <Button type="submit" disabled={busy || !body.trim()}>
          {kind === "reply" ? "Send reply" : "Add note"}
        </Button>
      </div>
    </form>
  );
};
