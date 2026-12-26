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

import { buttonVariants } from "@kyren/ui/components/shadcn/button";
import { cn } from "@kyren/ui/lib/utils";

type AlertDialogContextValue = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
};

const AlertDialogContext = React.createContext<AlertDialogContextValue | null>(
  null,
);

function AlertDialog({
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
    <AlertDialogContext.Provider value={{ isOpen, setIsOpen }}>
      {children}
    </AlertDialogContext.Provider>
  );
}

function AlertDialogTrigger({
  asChild = false,
  children,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const ctx = React.useContext(AlertDialogContext);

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
      data-slot="alert-dialog-trigger"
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

function AlertDialogPortal({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

function AlertDialogOverlay({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-background/80 backdrop-blur-sm",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogContent({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const ctx = React.useContext(AlertDialogContext);

  return (
    <ModalOverlay
      data-slot="alert-dialog-overlay"
      isOpen={ctx?.isOpen ?? false}
      onOpenChange={(open) => ctx?.setIsOpen(open)}
      isDismissable={false}
      className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm entering:animate-in entering:fade-in-0 exiting:animate-out exiting:fade-out-0"
    >
      <Modal className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 outline-none entering:animate-in entering:fade-in-0 entering:zoom-in-95 exiting:animate-out exiting:fade-out-0 exiting:zoom-out-95">
        <AriaDialog
          role="alertdialog"
          data-slot="alert-dialog-content"
          className={cn(
            "grid w-full gap-4 rounded-xl border border-hairline bg-popover p-5 text-popover-foreground shadow-xl outline-none",
            className,
          )}
          {...(props as Omit<
            React.ComponentProps<typeof AriaDialog>,
            "className" | "children" | "role"
          >)}
        >
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn("flex flex-col gap-2 text-center sm:text-left", className)}
      {...props}
    />
  );
}

function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <Heading
      slot="title"
      data-slot="alert-dialog-title"
      className={cn("text-lg font-semibold", className)}
      {...props}
    />
  );
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="alert-dialog-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

function AlertDialogAction({
  className,
  onClick,
  disabled,
  ...props
}: React.ComponentProps<"button">) {
  const ctx = React.useContext(AlertDialogContext);

  return (
    <AriaButton
      data-slot="alert-dialog-action"
      isDisabled={disabled}
      onClick={(e) => {
        onClick?.(e as unknown as React.MouseEvent<HTMLButtonElement>);
        if (!e.defaultPrevented) {
          ctx?.setIsOpen(false);
        }
      }}
      className={cn(buttonVariants(), className)}
      {...(props as Omit<
        React.ComponentProps<typeof AriaButton>,
        "className" | "onClick" | "isDisabled"
      >)}
    />
  );
}

function AlertDialogCancel({
  className,
  onClick,
  disabled,
  ...props
}: React.ComponentProps<"button">) {
  const ctx = React.useContext(AlertDialogContext);

  return (
    <AriaButton
      data-slot="alert-dialog-cancel"
      isDisabled={disabled}
      onClick={(e) => {
        onClick?.(e as unknown as React.MouseEvent<HTMLButtonElement>);
        if (!e.defaultPrevented) {
          ctx?.setIsOpen(false);
        }
      }}
      className={cn(buttonVariants({ variant: "outline" }), className)}
      {...(props as Omit<
        React.ComponentProps<typeof AriaButton>,
        "className" | "onClick" | "isDisabled"
      >)}
    />
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};
