"use client";

import * as React from "react";
import { ProgressBar } from "react-aria-components";

import { cn } from "@kyren/ui/lib/utils";

/**
 * A bar that fills; `value` is 0 to 100. It fills with the done color and a
 * soft glow, brighter at 100. `tone="accent"` is for non-completion progress.
 */
function Progress({
  className,
  value,
  tone = "done",
  "aria-label": ariaLabel,
  ...props
}: React.ComponentProps<"div"> & {
  value?: number | null;
  max?: number;
  tone?: "done" | "accent";
}) {
  const safeValue = value ?? 0;
  const complete = safeValue >= 100;

  return (
    <ProgressBar
      data-slot="progress"
      value={safeValue}
      aria-label={
        ariaLabel ?? (props["aria-labelledby"] ? undefined : "Progress")
      }
      className={cn(
        "relative h-1.5 w-full overflow-hidden rounded-full bg-pressed",
        className,
      )}
      {...(props as Omit<
        React.ComponentProps<typeof ProgressBar>,
        "className" | "value" | "children"
      >)}
    >
      <div
        data-slot="progress-indicator"
        data-complete={complete || undefined}
        className={cn(
          "h-full w-full flex-1 rounded-full transition-transform duration-(--duration-fill) ease-(--ease-out) motion-reduce:transition-none",
          tone === "done"
            ? "bg-status-done shadow-[0_0_10px_var(--done-glow)] data-complete:shadow-[0_0_16px_var(--done-glow)]"
            : "bg-primary",
        )}
        style={{ transform: `translateX(-${100 - safeValue}%)` }}
      />
    </ProgressBar>
  );
}

export { Progress };
