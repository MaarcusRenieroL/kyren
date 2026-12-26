"use client";

import type { FC } from "react";
import { LockIcon, MailIcon, MessageSquareIcon } from "lucide-react";

import { InitialsAvatar } from "./../ticket-visuals";
import { dateFormat, type Ticket } from "./types";

type TicketMessagesProps = {
  ticket: Ticket;
};

export const TicketMessages: FC<TicketMessagesProps> = ({ ticket }) => {
  return (
    <>
      {ticket.description ? (
        <section
          aria-label="Original request"
          className="rounded-xl border border-hairline bg-surface p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-ink-2">
              <InitialsAvatar
                name={ticket.requesterName}
                size="sm"
                tone="accent"
              />
              <span className="font-medium text-ink">
                {ticket.requesterName}
              </span>
            </div>
            <span className="rounded-full border border-hairline bg-sunken px-2.5 py-0.5 text-[11px] font-medium text-ink-2">
              Original request
            </span>
          </div>
          <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink">
            {ticket.description}
          </p>
        </section>
      ) : null}

      {ticket.messages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-hairline bg-surface/50 px-4 py-7 text-center">
          <p className="text-xs font-medium text-ink-2">
            No replies or internal notes yet
          </p>
          <p className="mt-1 text-xs text-ink-3">
            Send a reply to the requester or leave a private note for your team
            below.
          </p>
        </div>
      ) : (
        <ol className="flex flex-col gap-3">
          {ticket.messages.map((message) => {
            const isNote = message.kind === "note";
            const isInbound = message.kind === "inbound";

            return (
              <li
                key={message.id}
                className={`rounded-xl border p-4 ${
                  isNote
                    ? "border-dashed border-hairline-strong bg-tint-sun"
                    : isInbound
                      ? "border-hairline border-l-2 border-l-primary/50 bg-sunken/35"
                      : "border-hairline bg-surface"
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <InitialsAvatar
                      name={message.author}
                      size="sm"
                      tone={isInbound ? "accent" : "neutral"}
                    />
                    <span className="font-medium text-ink">
                      {message.author}
                    </span>
                    {isNote ? (
                      <LockIcon className="size-3 text-ink-3" aria-hidden />
                    ) : isInbound ? (
                      <MailIcon className="size-3 text-ink-3" aria-hidden />
                    ) : (
                      <MessageSquareIcon
                        className="size-3 text-ink-3"
                        aria-hidden
                      />
                    )}
                    <span>
                      {isNote
                        ? " · internal note"
                        : isInbound
                          ? " · by email"
                          : " · reply"}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-ink-3">
                    {dateFormat.format(new Date(message.createdAt))}
                  </span>
                </div>
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink">
                  {message.body}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
};
