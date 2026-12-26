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

type DialogContextValue = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
};

const DialogContext = React.createContext<DialogContextValue | null>(null);

function useDialogContext() {
  return React.useContext(DialogContext);
}

function Dialog({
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
    <DialogContext.Provider value={{ isOpen, setIsOpen }}>
      {children}
    </DialogContext.Provider>
  );
}

function DialogTrigger({
  asChild = false,
  children,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const ctx = useDialogContext();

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
      data-slot="dialog-trigger"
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

function DialogPortal({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

function DialogClose({
  asChild = false,
  children,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const ctx = useDialogContext();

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
      data-slot="dialog-close"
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

function DialogOverlay({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-scrim duration-[var(--duration-base)]",
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  onEscapeKeyDown,
  onInteractOutside,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  onInteractOutside?: (event: Event) => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const ctx = useDialogContext();
  const isOpen = ctx?.isOpen ?? false;
  void onCloseAutoFocus;

  React.useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;

    const keepSelector =
      '[data-slot="dialog-overlay"], [data-react-aria-top-layer], [data-slot="select-popover"], [data-slot="dropdown-menu-popover"], [data-slot="popover-content"], [data-slot="tooltip-content"]';
    const hidden: Array<{ el: Element; prev: string | null }> = [];

    for (const child of Array.from(document.body.children)) {
      if (child.matches(keepSelector) || child.querySelector(keepSelector)) {
        continue;
      }
      hidden.push({ el: child, prev: child.getAttribute("aria-hidden") });
      child.setAttribute("aria-hidden", "true");
    }

    return () => {
      for (const { el, prev } of hidden) {
        if (prev === null) {
          el.removeAttribute("aria-hidden");
        } else {
          el.setAttribute("aria-hidden", prev);
        }
      }
    };
  }, [isOpen]);

  return (
    <ModalOverlay
      data-slot="dialog-overlay"
      isOpen={isOpen}
      onOpenChange={(open) => ctx?.setIsOpen(open)}
      isDismissable={!onInteractOutside}
      isKeyboardDismissDisabled={Boolean(onEscapeKeyDown)}
      className="fixed inset-0 isolate z-50 bg-scrim duration-[var(--duration-base)] entering:animate-in entering:fade-in-0 exiting:animate-out exiting:fade-out-0"
    >
      <Modal
        className={cn(
          "fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl bg-popover p-5 text-sm text-popover-foreground shadow-xl ring-1 ring-border-default duration-[var(--duration-base)] outline-none sm:max-w-sm entering:animate-in entering:fade-in-0 entering:zoom-in-95 exiting:animate-out exiting:fade-out-0 exiting:zoom-out-95",
          className,
        )}
      >
        <AriaDialog
          data-slot="dialog-content"
          className="[display:inherit] [gap:inherit] outline-none"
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
                  className="absolute top-2 right-2"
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

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean;
}) {
  const ctx = useDialogContext();

  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "-mx-5 -mb-5 flex flex-col-reverse gap-2 rounded-b-2xl border-t bg-muted/50 p-5 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <Button variant="outline" onClick={() => ctx?.setIsOpen(false)}>
          Close
        </Button>
      )}
    </div>
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <Heading
      slot="title"
      data-slot="dialog-title"
      className={cn("text-base leading-none font-medium", className)}
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
