"use client";

import * as React from "react";
import {
  Button as AriaButton,
  Header,
  ListBox,
  ListBoxItem,
  ListBoxSection,
  Popover,
  Select as AriaSelect,
  SelectValue as AriaSelectValue,
  Separator,
  type Key,
  type ListBoxItemProps,
  type ListBoxProps,
  type PopoverProps,
  type SelectProps as AriaSelectProps,
} from "react-aria-components";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

import { cn } from "@kyren/ui/lib/utils";

function mapPlacement(
  side: "top" | "right" | "bottom" | "left" = "bottom",
  align: "start" | "center" | "end" = "start",
): PopoverProps["placement"] {
  if (align === "center") return side;
  return `${side} ${align}` as PopoverProps["placement"];
}

export interface SelectProps<T extends object> extends Omit<
  AriaSelectProps<T>,
  | "selectedKey"
  | "defaultSelectedKey"
  | "onSelectionChange"
  | "isDisabled"
  | "children"
> {
  value?: string;
  defaultValue?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onValueChange?: (value: any) => void;
  disabled?: boolean;
  isDisabled?: boolean;
  selectedKey?: Key | null;
  defaultSelectedKey?: Key;
  onSelectionChange?: (key: Key | null) => void;
  children?: React.ReactNode;
}

function Select<T extends object>({
  value,
  defaultValue,
  onValueChange,
  disabled,
  isDisabled,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  "aria-label": ariaLabel,
  className,
  children,
  ...props
}: SelectProps<T>) {
  const resolvedSelectedKey =
    selectedKey !== undefined
      ? selectedKey
      : value !== undefined
        ? value === ""
          ? null
          : value
        : undefined;

  const resolvedDefaultKey =
    defaultSelectedKey !== undefined
      ? defaultSelectedKey
      : defaultValue !== undefined && defaultValue !== ""
        ? defaultValue
        : undefined;

  return (
    <AriaSelect
      data-slot="select"
      selectedKey={resolvedSelectedKey}
      defaultSelectedKey={resolvedDefaultKey}
      isDisabled={isDisabled ?? disabled}
      aria-label={ariaLabel}
      onSelectionChange={(key) => {
        onSelectionChange?.(key);
        if (key !== null) {
          onValueChange?.(String(key));
        }
      }}
      className={cn("contents", className)}
      {...props}
    >
      {children}
    </AriaSelect>
  );
}

function SelectGroup({
  className,
  ...props
}: React.ComponentProps<typeof ListBoxSection>) {
  return (
    <ListBoxSection
      data-slot="select-group"
      className={cn("scroll-my-1 p-1", className)}
      {...props}
    />
  );
}

function SelectValue({
  placeholder,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  placeholder?: React.ReactNode;
}) {
  return (
    <AriaSelectValue
      data-slot="select-value"
      className={cn("flex items-center gap-1.5 truncate", className)}
      {...(props as Omit<
        React.ComponentProps<typeof AriaSelectValue>,
        "children" | "className"
      >)}
    >
      {({ defaultChildren, isPlaceholder }) => {
        if (children !== undefined) {
          return isPlaceholder && placeholder ? placeholder : children;
        }
        return isPlaceholder && placeholder ? placeholder : defaultChildren;
      }}
    </AriaSelectValue>
  );
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ref,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...props
}: React.ComponentProps<"button"> & {
  size?: "sm" | "default";
}) {
  const buttonRef = React.useRef<HTMLButtonElement | null>(null);

  const syncAria = React.useCallback(
    (node: HTMLButtonElement | null) => {
      if (!node) return;
      node.setAttribute("role", "combobox");
      if (ariaLabel && !ariaLabelledBy) {
        node.removeAttribute("aria-labelledby");
        node.setAttribute("aria-label", ariaLabel);
      }
    },
    [ariaLabel, ariaLabelledBy],
  );

  React.useLayoutEffect(() => {
    syncAria(buttonRef.current);
  });

  const handleRef = React.useCallback(
    (node: HTMLButtonElement | null) => {
      buttonRef.current = node;
      syncAria(node);
      if (typeof ref === "function") {
        ref(node);
      } else if (ref && typeof ref === "object") {
        (ref as React.MutableRefObject<HTMLButtonElement | null>).current =
          node;
      }
    },
    [ref, syncAria],
  );

  return (
    <AriaButton
      ref={handleRef}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "flex w-fit cursor-pointer items-center justify-between gap-1.5 rounded-md border border-border-strong bg-surface py-1 pr-2 pl-3 text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-2 aria-invalid:ring-danger/20 data-placeholder:text-ink-3 data-[size=default]:h-(--control-h) data-[size=sm]:h-[calc(var(--control-h)-4px)] *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 hover:bg-hover [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...(props as Omit<
        React.ComponentProps<typeof AriaButton>,
        "className" | "children"
      >)}
    >
      {children}
      <ChevronDownIcon className="pointer-events-none size-4 text-muted-foreground" />
    </AriaButton>
  );
}

function SelectContent({
  className,
  children,
  position = "popper",
  align = "start",
  side = "bottom",
  ...props
}: Omit<ListBoxProps<object>, "children" | "className"> & {
  className?: string;
  position?: "item-aligned" | "popper";
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  children?: React.ReactNode;
}) {
  return (
    <Popover
      data-slot="select-popover"
      placement={mapPlacement(side, align)}
      offset={position === "popper" ? 4 : 0}
      className={cn(
        "z-50 min-w-(--trigger-width) overflow-x-hidden overflow-y-auto rounded-xl bg-popover text-popover-foreground shadow-md ring-1 ring-border-default outline-none duration-[var(--duration-base)] entering:animate-in entering:fade-in-0 entering:zoom-in-95 exiting:animate-out exiting:fade-out-0 exiting:zoom-out-95",
        className,
      )}
    >
      <ListBox
        data-slot="select-content"
        className="max-h-72 p-1 outline-none"
        {...props}
      >
        {children}
      </ListBox>
    </Popover>
  );
}

function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof Header>) {
  return (
    <Header
      data-slot="select-label"
      className={cn("px-1.5 py-1 text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

function SelectItem({
  className,
  children,
  value,
  id,
  disabled,
  isDisabled,
  textValue,
  ...props
}: Omit<ListBoxItemProps, "value" | "id" | "isDisabled" | "children"> & {
  value?: string;
  id?: Key;
  disabled?: boolean;
  isDisabled?: boolean;
  children?: React.ReactNode;
}) {
  const itemKey = id ?? value;
  const resolvedText =
    textValue ??
    (typeof children === "string"
      ? children
      : typeof children === "number"
        ? String(children)
        : String(itemKey ?? ""));

  return (
    <ListBoxItem
      id={itemKey}
      textValue={resolvedText}
      isDisabled={isDisabled ?? disabled}
      data-slot="select-item"
      className={cn(
        "relative flex w-full cursor-pointer items-center gap-1.5 rounded-lg py-1.5 pr-8 pl-1.5 text-sm transition-colors outline-hidden select-none hover:bg-accent hover:text-accent-foreground data-hovered:bg-accent data-hovered:text-accent-foreground focus:bg-accent focus:text-accent-foreground data-focused:bg-accent data-focused:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
        className,
      )}
      {...props}
    >
      {({ isSelected }) => (
        <>
          <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
            {isSelected ? <CheckIcon className="pointer-events-none" /> : null}
          </span>
          <span>{children}</span>
        </>
      )}
    </ListBoxItem>
  );
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="select-separator"
      className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  );
}

function SelectScrollUpButton() {
  return null;
}

function SelectScrollDownButton() {
  return null;
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
