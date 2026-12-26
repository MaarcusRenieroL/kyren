"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";

import { Slot } from "@kyren/ui/lib/slot";
import { cn } from "@kyren/ui/lib/utils";
import { Spinner } from "../spinner";

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-canvas active:not-aria-[haspopup]:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        custom: "",
        default:
          "bg-primary text-primary-foreground enabled:hover:bg-signal-hover disabled:not-aria-busy:bg-pressed disabled:not-aria-busy:text-ink-disabled disabled:not-aria-busy:opacity-100",
        secondary:
          "border-transparent bg-sunken text-ink hover:bg-hover aria-expanded:bg-hover",
        outline:
          "border-line-strong bg-surface text-ink hover:bg-hover aria-expanded:bg-hover",
        ghost:
          "text-ink-2 hover:bg-hover hover:text-ink aria-expanded:bg-hover",
        destructive:
          "border-transparent bg-danger-subtle text-danger-text hover:border-danger/40 focus-visible:ring-danger",
        link: "h-auto px-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-(--control-h) px-3",
        xs: "h-6 px-2 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-[calc(var(--control-h)-6px)] px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-[calc(var(--control-h)+8px)] px-5",
        start: "h-13 px-7 text-base font-semibold",
        icon: "size-(--control-h)",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-[calc(var(--control-h)-6px)]",
        "icon-lg": "size-[calc(var(--control-h)+8px)]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  role,
  tabIndex,
  "aria-checked": ariaChecked,
  ref,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Shows a spinner and keeps the button's width. */
    loading?: boolean;
  }) {
  const classes = cn(
    variant === "custom"
      ? "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed"
      : buttonVariants({ variant, size }),
    className,
  );

  const handleAriaRef = React.useCallback(
    (node: HTMLButtonElement | null) => {
      if (node) {
        if (role) {
          node.setAttribute("role", role);
        }
        if (ariaChecked !== undefined) {
          node.setAttribute("aria-checked", String(ariaChecked));
        }
      }
      if (typeof ref === "function") {
        ref(node);
      } else if (ref && typeof ref === "object") {
        (ref as React.MutableRefObject<HTMLButtonElement | null>).current =
          node;
      }
    },
    [ariaChecked, ref, role],
  );

  if (asChild) {
    return (
      <Slot
        ref={ref as React.Ref<HTMLElement>}
        role={role}
        tabIndex={tabIndex}
        aria-checked={ariaChecked}
        data-slot="button"
        data-variant={variant}
        data-size={size}
        data-loading={loading || undefined}
        aria-busy={loading || undefined}
        className={classes}
        {...(props as React.HTMLAttributes<HTMLElement>)}
      >
        {children}
      </Slot>
    );
  }

  return (
    <AriaButton
      ref={handleAriaRef}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      excludeFromTabOrder={tabIndex === -1}
      isDisabled={disabled || loading}
      className={classes}
      {...(props as Omit<
        AriaButtonProps,
        "className" | "children" | "isDisabled"
      >)}
    >
      {loading ? (
        <>
          <span className="invisible inline-flex items-center gap-1.5">
            {children}
          </span>
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner />
          </span>
        </>
      ) : (
        children
      )}
    </AriaButton>
  );
}

export { Button, buttonVariants };
