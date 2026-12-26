"use client";

import * as React from "react";
import {
  Button as AriaButton,
  OverlayArrow,
  Pressable,
  Tooltip as AriaTooltip,
  TooltipTrigger as AriaTooltipTrigger,
  type TooltipProps as AriaTooltipProps,
} from "react-aria-components";

import { cn } from "@kyren/ui/lib/utils";

const TooltipDelayContext = React.createContext<number>(300);

function mapPlacement(
  side: "top" | "right" | "bottom" | "left" = "top",
  align: "start" | "center" | "end" = "center",
): AriaTooltipProps["placement"] {
  if (align === "center") return side;
  return `${side} ${align}` as AriaTooltipProps["placement"];
}

function TooltipProvider({
  delayDuration = 300,
  children,
}: {
  delayDuration?: number;
  skipDelayDuration?: number;
  disableHoverableContent?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <TooltipDelayContext.Provider value={delayDuration}>
      {children}
    </TooltipDelayContext.Provider>
  );
}

function Tooltip({
  open,
  defaultOpen,
  onOpenChange,
  delayDuration,
  children,
}: {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  delayDuration?: number;
  children?: React.ReactNode;
}) {
  const ctxDelay = React.useContext(TooltipDelayContext);

  return (
    <AriaTooltipTrigger
      delay={delayDuration ?? ctxDelay}
      isOpen={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      {children}
    </AriaTooltipTrigger>
  );
}

function TooltipTrigger({
  asChild = false,
  children,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  if (asChild && React.isValidElement(children)) {
    return (
      <Pressable>
        {
          children as React.ReactElement<
            React.DOMAttributes<HTMLElement>,
            string
          >
        }
      </Pressable>
    );
  }

  return (
    <AriaButton
      data-slot="tooltip-trigger"
      {...(props as Omit<React.ComponentProps<typeof AriaButton>, "children">)}
    >
      {children}
    </AriaButton>
  );
}

function TooltipContent({
  className,
  sideOffset = 6,
  side = "top",
  align = "center",
  children,
  ...props
}: Omit<AriaTooltipProps, "children" | "placement" | "offset"> & {
  className?: string;
  sideOffset?: number;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  children?: React.ReactNode;
}) {
  return (
    <AriaTooltip
      data-slot="tooltip-content"
      offset={sideOffset}
      placement={mapPlacement(side, align)}
      className={cn(
        "z-50 inline-flex w-fit max-w-xs items-center gap-1.5 rounded-md bg-ink px-2.5 py-1.5 text-xs text-ink-inverse shadow-md has-data-[slot=kbd]:pr-1.5 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm entering:animate-in entering:fade-in-0 entering:zoom-in-95 exiting:animate-out exiting:fade-out-0 exiting:zoom-out-95",
        className,
      )}
      {...props}
    >
      <OverlayArrow>
        <svg
          width={8}
          height={8}
          viewBox="0 0 8 8"
          className="fill-ink"
          aria-hidden="true"
        >
          <path d="M0 0 L4 4 L8 0" />
        </svg>
      </OverlayArrow>
      {children}
    </AriaTooltip>
  );
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
