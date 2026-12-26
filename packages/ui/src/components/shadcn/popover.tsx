"use client";

import * as React from "react";
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  Popover as AriaPopover,
  type PopoverProps as AriaPopoverProps,
} from "react-aria-components";

import { Slot } from "@kyren/ui/lib/slot";
import { cn } from "@kyren/ui/lib/utils";

function mapPlacement(
  side: "top" | "right" | "bottom" | "left" = "bottom",
  align: "start" | "center" | "end" = "center",
): AriaPopoverProps["placement"] {
  if (align === "center") return side;
  return `${side} ${align}` as AriaPopoverProps["placement"];
}

type PopoverContextValue = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  triggerRef: React.RefObject<HTMLElement | null>;
};

const PopoverContext = React.createContext<PopoverContextValue | null>(null);

function Popover({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  modal?: boolean;
  children?: React.ReactNode;
}) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const isOpen = open !== undefined ? open : internalOpen;

  const setIsOpen = React.useCallback(
    (next: boolean) => {
      if (open === undefined) {
        setInternalOpen(next);
      }
      onOpenChange?.(next);
    },
    [open, onOpenChange],
  );

  const value = React.useMemo(
    () => ({ isOpen, setIsOpen, triggerRef }),
    [isOpen, setIsOpen],
  );

  return (
    <PopoverContext.Provider value={value}>{children}</PopoverContext.Provider>
  );
}

function PopoverTrigger({
  asChild = false,
  children,
  onClick,
  ref,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const ctx = React.useContext(PopoverContext);

  const handleRef = React.useCallback(
    (node: HTMLElement | null) => {
      if (ctx) {
        ctx.triggerRef.current = node;
      }
      if (typeof ref === "function") {
        ref(node as HTMLButtonElement | null);
      } else if (ref && typeof ref === "object") {
        (ref as React.MutableRefObject<HTMLButtonElement | null>).current =
          node as HTMLButtonElement | null;
      }
    },
    [ctx, ref],
  );

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (!event.defaultPrevented && ctx) {
      ctx.setIsOpen(!ctx.isOpen);
    }
  };

  if (asChild && React.isValidElement(children)) {
    return (
      <Slot
        ref={handleRef}
        onClick={handleClick as unknown as React.MouseEventHandler<HTMLElement>}
        aria-expanded={ctx?.isOpen}
        aria-haspopup="dialog"
        {...(props as React.HTMLAttributes<HTMLElement>)}
      >
        {children}
      </Slot>
    );
  }

  return (
    <AriaButton
      ref={handleRef as React.Ref<HTMLButtonElement>}
      data-slot="popover-trigger"
      onPress={() => ctx?.setIsOpen(!ctx.isOpen)}
      {...(props as Omit<React.ComponentProps<typeof AriaButton>, "children">)}
    >
      {children}
    </AriaButton>
  );
}

const PopoverPortalContext = React.createContext<HTMLElement | null>(null);

function PopoverContent({
  className,
  align = "center",
  side = "bottom",
  sideOffset = 4,
  children,
  ...props
}: Omit<AriaPopoverProps, "children" | "placement" | "offset"> & {
  className?: string;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  sideOffset?: number;
  children?: React.ReactNode;
}) {
  const ctx = React.useContext(PopoverContext);
  const parentPortal = React.useContext(PopoverPortalContext);
  const [portalEl, setPortalEl] = React.useState<HTMLElement | null>(null);

  return (
    <AriaPopover
      data-slot="popover-content"
      triggerRef={ctx?.triggerRef}
      isOpen={ctx?.isOpen}
      onOpenChange={ctx?.setIsOpen}
      UNSTABLE_portalContainer={parentPortal ?? undefined}
      shouldCloseOnInteractOutside={(el) => !portalEl?.contains(el)}
      placement={mapPlacement(side, align)}
      offset={sideOffset}
      className={cn(
        "z-50 flex w-72 flex-col gap-2.5 rounded-xl bg-popover p-2.5 text-sm text-popover-foreground shadow-md ring-1 ring-border-default outline-hidden duration-[var(--duration-base)] entering:animate-in entering:fade-in-0 entering:zoom-in-95 exiting:animate-out exiting:fade-out-0 exiting:zoom-out-95",
        className,
      )}
      {...props}
    >
      <AriaDialog
        ref={setPortalEl}
        className="flex flex-col gap-2.5 outline-none"
      >
        <PopoverPortalContext.Provider value={portalEl}>
          {children}
        </PopoverPortalContext.Provider>
      </AriaDialog>
    </AriaPopover>
  );
}

function PopoverAnchor({ children, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="popover-anchor" {...props}>
      {children}
    </div>
  );
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-0.5 text-sm", className)}
      {...props}
    />
  );
}

function PopoverTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <div
      data-slot="popover-title"
      className={cn("font-medium", className)}
      {...props}
    />
  );
}

function PopoverDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="popover-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
};
