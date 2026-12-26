"use client";

import { formatDueDate, type DueTone } from "@kyren/utils";
import { cn } from "@kyren/ui/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@kyren/ui/shadcn/tooltip";

const tones: Record<DueTone, string> = {
  overdue: "text-danger-text",
  soon: "text-warning-text",
  later: "text-ink-2",
  none: "text-ink-3",
};

type Props = {
  value: Date | string | null | undefined;
  /** A finished task is never overdue or urgent. */
  done?: boolean;
  className?: string;
};

/** A due date as it reads in a list: short, mono, never wrapping, colored by urgency. */
export function DueDate({ value, done = false, className }: Props) {
  const due = formatDueDate(value);
  const tone = done ? "later" : due.tone;
  const parsed = value ? new Date(value) : null;
  const iso =
    parsed && !Number.isNaN(parsed.getTime())
      ? parsed.toISOString()
      : undefined;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time
          dateTime={iso}
          title={due.full}
          aria-label={due.full}
          className={cn(
            "inline-flex items-center gap-1.5 font-mono text-xs whitespace-nowrap",
            tones[tone],
            className,
          )}
        >
          {tone === "overdue" ? (
            <span
              aria-hidden="true"
              className="size-1.5 rotate-45 rounded-[1px] bg-current"
            />
          ) : tone === "soon" ? (
            <span
              aria-hidden="true"
              className="size-[7px] rounded-full border-[1.5px] border-current"
            />
          ) : null}
          {due.text}
        </time>
      </TooltipTrigger>
      <TooltipContent>{due.full}</TooltipContent>
    </Tooltip>
  );
}
