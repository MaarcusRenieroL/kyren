"use client";

import * as React from "react";
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
  Pressable,
} from "react-aria-components";
import { XIcon } from "lucide-react";

import { Button } from "@kyren/ui/components/shadcn/button";
import { cn } from "@kyren/ui/lib/utils";

type SheetContextValue = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
};

const SheetContext = React.createContext<SheetContextValue | null>(null);

function Sheet({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
}) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const isOpen = open !== undefined ? open : internalOpen;

  const setIsOpen = React.useCallback(
    (next: boolean) => {
      if (open === undefined) {
        setInternalOpen(next);
      }
      onOpenChange?.(next);
    },
    [onOpenChange, open],
  );

  return (
    <SheetContext.Provider value={{ isOpen, setIsOpen }}>
      {children}
    </SheetContext.Provider>
  );
}

function SheetTrigger({
  asChild = false,
  children,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const ctx = React.useContext(SheetContext);

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<{
      onClick?: (e: React.MouseEvent<HTMLElement>) => void;
    }>;
    return (
      <Pressable onPress={() => ctx?.setIsOpen(true)}>
        {
          React.cloneElement(child, {
            onClick: (e: React.MouseEvent<HTMLElement>) => {
              child.props.onClick?.(e);
              if (!e.defaultPrevented) {
                ctx?.setIsOpen(true);
              }
            },
          }) as React.ReactElement<React.DOMAttributes<HTMLElement>, string>
        }
      </Pressable>
    );
  }

  return (
    <AriaButton
      data-slot="sheet-trigger"
      onPress={() => ctx?.setIsOpen(true)}
      onClick={onClick as React.ComponentProps<typeof AriaButton>["onClick"]}
      {...(props as Omit<
        React.ComponentProps<typeof AriaButton>,
        "children" | "onPress" | "onClick"
      >)}
    >
      {children}
    </AriaButton>
  );
}

function SheetClose({
  asChild = false,
  children,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const ctx = React.useContext(SheetContext);

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<{
      onClick?: (e: React.MouseEvent<HTMLElement>) => void;
    }>;
    return React.cloneElement(child, {
      onClick: (e: React.MouseEvent<HTMLElement>) => {
        child.props.onClick?.(e);
        if (!e.defaultPrevented) {
          ctx?.setIsOpen(false);
        }
      },
    });
  }

  return (
    <AriaButton
      data-slot="sheet-close"
      onPress={() => ctx?.setIsOpen(false)}
      onClick={onClick as React.ComponentProps<typeof AriaButton>["onClick"]}
      {...(props as Omit<
        React.ComponentProps<typeof AriaButton>,
        "children" | "onPress" | "onClick"
      >)}
    >
      {children}
    </AriaButton>
  );
}

function SheetPortal({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

function SheetOverlay({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-scrim duration-[var(--duration-base)]",
        className,
      )}
      {...props}
    />
  );
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: React.ComponentProps<"div"> & {
  side?: "top" | "right" | "bottom" | "left";
  showCloseButton?: boolean;
}) {
  const ctx = React.useContext(SheetContext);

  return (
    <ModalOverlay
      data-slot="sheet-overlay"
      isOpen={ctx?.isOpen ?? false}
      onOpenChange={(open) => ctx?.setIsOpen(open)}
      isDismissable
      className="fixed inset-0 z-50 bg-scrim duration-[var(--duration-base)] entering:animate-in entering:fade-in-0 exiting:animate-out exiting:fade-out-0"
    >
      <Modal
        data-side={side}
        className={cn(
          "fixed z-50 flex flex-col bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg outline-none transition duration-200 ease-in-out",
          side === "bottom" &&
            "inset-x-0 bottom-0 h-auto border-t entering:animate-in entering:slide-in-from-bottom-10 exiting:animate-out exiting:slide-out-to-bottom-10",
          side === "left" &&
            "inset-y-0 left-0 h-full w-3/4 border-r sm:max-w-sm entering:animate-in entering:slide-in-from-left-10 exiting:animate-out exiting:slide-out-to-left-10",
          side === "right" &&
            "inset-y-0 right-0 h-full w-3/4 border-l sm:max-w-sm entering:animate-in entering:slide-in-from-right-10 exiting:animate-out exiting:slide-out-to-right-10",
          side === "top" &&
            "inset-x-0 top-0 h-auto border-b entering:animate-in entering:slide-in-from-top-10 exiting:animate-out exiting:slide-out-to-top-10",
          className,
        )}
      >
        <AriaDialog
          data-slot="sheet-content"
          data-side={side}
          className="relative flex flex-1 flex-col gap-4 overflow-y-auto outline-none"
          {...(props as Omit<
            React.ComponentProps<typeof AriaDialog>,
            "className" | "children"
          >)}
        >
          {({ close }) => (
            <>
              {children}
              {showCloseButton && (
                <Button
                  variant="ghost"
                  className="absolute top-3 right-3"
                  size="icon-sm"
                  onClick={close}
                  aria-label="Close"
                >
                  <XIcon />
                  <span className="sr-only">Close</span>
                </Button>
              )}
            </>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-0.5 p-4", className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <Heading
      slot="title"
      data-slot="sheet-title"
      className={cn("text-base font-medium text-foreground", className)}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};
