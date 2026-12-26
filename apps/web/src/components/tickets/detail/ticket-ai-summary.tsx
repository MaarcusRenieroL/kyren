"use client";

import { useEffect, useRef, useState, type FC } from "react";
import { SparklesIcon, XIcon } from "lucide-react";

import { Button } from "@kyren/ui/shadcn/button";
import { toastError } from "@kyren/ui/index";
import { useTrpcClient } from "@kyren/api/react";

type TicketAiSummaryProps = {
  ticketId: string;
  aiAvailable: boolean;
};

export const TicketAiSummary: FC<TicketAiSummaryProps> = ({
  ticketId,
  aiAvailable,
}) => {
  const trpc = useTrpcClient();
  const [summary, setSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const activeTicketRef = useRef(ticketId);

  useEffect(() => {
    activeTicketRef.current = ticketId;
    setSummary(null);
    setSummarizing(false);
  }, [ticketId]);

  async function summarize() {
    const targetId = ticketId;
    setSummarizing(true);
    try {
      const result = await trpc.tickets.summarize.mutate({ id: targetId });
      if (activeTicketRef.current === targetId) {
        setSummary(result.summary);
      }
    } catch (error) {
      if (activeTicketRef.current === targetId) {
        toastError(error, "Could not summarize this ticket.");
      }
    } finally {
      if (activeTicketRef.current === targetId) {
        setSummarizing(false);
      }
    }
  }

  return (
    <section
      aria-label="AI summary"
      className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-7 items-center justify-center rounded-lg border border-hairline bg-sunken text-ink-2"
          >
            <SparklesIcon className="size-3.5" />
          </span>
          <div>
            <span className="block text-xs font-semibold text-ink">
              AI brief
            </span>
            <span className="block text-[11px] text-ink-3">
              Quick summary of this thread
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={summarizing || !aiAvailable}
            title={
              aiAvailable
                ? undefined
                : "An administrator needs to turn on AI for this workspace."
            }
            onClick={() => void summarize()}
          >
            {summarizing
              ? "Summarizing…"
              : summary
                ? "Refresh summary"
                : "Summarize with AI"}
          </Button>
          {summary ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Dismiss AI summary"
              onClick={() => setSummary(null)}
            >
              <XIcon className="size-3.5" aria-hidden />
            </Button>
          ) : null}
        </div>
      </div>
      {summary ? (
        <p className="rounded-xl border border-hairline bg-sunken/70 p-3.5 text-sm leading-relaxed whitespace-pre-wrap text-ink">
          {summary}
        </p>
      ) : null}
    </section>
  );
};
