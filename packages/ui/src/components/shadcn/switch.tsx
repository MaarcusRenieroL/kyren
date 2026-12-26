"use client";

import * as React from "react";
import {
  Switch as AriaSwitch,
  type SwitchProps as AriaSwitchProps,
} from "react-aria-components";

import { cn } from "@kyren/ui/lib/utils";

export interface SwitchProps extends Omit<
  AriaSwitchProps,
  "isSelected" | "defaultSelected" | "isDisabled" | "onChange" | "children"
> {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  isSelected?: boolean;
  defaultSelected?: boolean;
  isDisabled?: boolean;
  onChange?: (isSelected: boolean) => void;
  children?: React.ReactNode;
}

function Switch({
  className,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  isSelected,
  defaultSelected,
  isDisabled,
  onChange,
  id,
  name,
  value,
  children,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: SwitchProps) {
  const resolvedSelected = isSelected ?? checked;
  const resolvedDisabled = isDisabled ?? disabled;
  const [internalChecked, setInternalChecked] = React.useState(
    defaultSelected ?? defaultChecked ?? false,
  );
  const currentChecked =
    resolvedSelected !== undefined ? resolvedSelected : internalChecked;

  if (children !== undefined) {
    return (
      <AriaSwitch
        data-slot="switch"
        id={id}
        name={name}
        value={value}
        isSelected={resolvedSelected}
        defaultSelected={defaultSelected ?? defaultChecked}
        isDisabled={resolvedDisabled}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        onChange={(selected) => {
          onChange?.(selected);
          onCheckedChange?.(selected);
        }}
        className={cn(
          "peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-border-strong transition-colors duration-[var(--duration-fast)] outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas data-focus-visible:ring-2 data-focus-visible:ring-ring/40 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-selected:bg-primary",
          className,
        )}
        {...props}
      >
        {children}
      </AriaSwitch>
    );
  }

  return (
    <span
      data-slot="switch"
      data-state={currentChecked ? "checked" : "unchecked"}
      className={cn(
        "peer relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-border-strong transition-colors duration-[var(--duration-fast)] outline-none has-focus-visible:ring-2 has-focus-visible:ring-ring/40 has-focus-visible:ring-offset-1 has-focus-visible:ring-offset-canvas",
        resolvedDisabled && "cursor-not-allowed opacity-50",
        currentChecked && "bg-primary",
        className,
      )}
    >
      <input
        type="checkbox"
        role="switch"
        id={id}
        name={name}
        value={value}
        checked={currentChecked}
        disabled={resolvedDisabled}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        onChange={(e) => {
          const next = e.target.checked;
          if (resolvedSelected === undefined) {
            setInternalChecked(next);
          }
          onChange?.(next);
          onCheckedChange?.(next);
        }}
        className="absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-full outline-none disabled:cursor-not-allowed"
      />
      <span
        data-slot="switch-thumb"
        aria-hidden="true"
        data-state={currentChecked ? "checked" : "unchecked"}
        className={cn(
          "pointer-events-none block size-4 rounded-full bg-surface ring-0 transition-transform duration-[var(--duration-base)] ease-[var(--ease-out)]",
          currentChecked ? "translate-x-[1rem]" : "translate-x-0",
        )}
      />
    </span>
  );
}

export { Switch };
