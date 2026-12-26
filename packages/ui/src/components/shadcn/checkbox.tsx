"use client";

import * as React from "react";
import {
  Checkbox as AriaCheckbox,
  type CheckboxProps as AriaCheckboxProps,
} from "react-aria-components";
import { CheckIcon, MinusIcon } from "lucide-react";

import { cn } from "@kyren/ui/lib/utils";

type CheckedState = boolean | "indeterminate";

export interface CheckboxProps extends Omit<
  AriaCheckboxProps,
  | "isSelected"
  | "defaultSelected"
  | "isIndeterminate"
  | "isDisabled"
  | "onChange"
> {
  checked?: CheckedState;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  isSelected?: boolean;
  defaultSelected?: boolean;
  isIndeterminate?: boolean;
  isDisabled?: boolean;
  onChange?: (isSelected: boolean) => void;
  required?: boolean;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
}

function Checkbox({
  className,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  isSelected,
  defaultSelected,
  isIndeterminate,
  isDisabled,
  onChange,
  id,
  name,
  value,
  required,
  children,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: CheckboxProps) {
  const resolvedSelected =
    isSelected !== undefined
      ? isSelected
      : checked === "indeterminate"
        ? false
        : checked;
  const resolvedIndeterminate =
    isIndeterminate !== undefined
      ? isIndeterminate
      : checked === "indeterminate";
  const resolvedDisabled = isDisabled ?? disabled;
  const [internalChecked, setInternalChecked] = React.useState(
    defaultSelected ?? defaultChecked ?? false,
  );
  const currentChecked =
    resolvedSelected !== undefined ? resolvedSelected : internalChecked;
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = Boolean(resolvedIndeterminate);
    }
  }, [resolvedIndeterminate]);

  if (children !== undefined) {
    return (
      <AriaCheckbox
        data-slot="checkbox"
        id={id}
        name={name}
        value={value}
        isRequired={required}
        isSelected={resolvedSelected}
        defaultSelected={defaultSelected ?? defaultChecked}
        isIndeterminate={resolvedIndeterminate}
        isDisabled={resolvedDisabled}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        onChange={(selected) => {
          onChange?.(selected);
          onCheckedChange?.(selected);
        }}
        className={cn(
          "peer relative flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input bg-surface transition-colors outline-none group-has-disabled/field:opacity-50 focus-visible:ring-2 focus-visible:ring-ring/40 data-focus-visible:ring-2 data-focus-visible:ring-ring/40 data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-2 aria-invalid:ring-danger/20 data-selected:border-primary data-selected:bg-primary data-selected:text-primary-foreground data-indeterminate:border-primary data-indeterminate:bg-primary data-indeterminate:text-primary-foreground",
          className,
        )}
        {...props}
      >
        {children}
      </AriaCheckbox>
    );
  }

  return (
    <span
      data-slot="checkbox"
      data-state={
        resolvedIndeterminate
          ? "indeterminate"
          : currentChecked
            ? "checked"
            : "unchecked"
      }
      className={cn(
        "peer relative inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input bg-surface transition-colors outline-none group-has-disabled/field:opacity-50 after:pointer-events-none after:absolute after:-inset-x-3 after:-inset-y-2 has-focus-visible:ring-2 has-focus-visible:ring-ring/40",
        resolvedDisabled && "cursor-not-allowed opacity-50",
        ariaInvalid && "border-danger ring-2 ring-danger/20",
        (currentChecked || resolvedIndeterminate) &&
          "border-primary bg-primary text-primary-foreground",
        className,
      )}
    >
      <input
        ref={inputRef}
        type="checkbox"
        id={id}
        name={name}
        value={value}
        required={required}
        checked={currentChecked}
        disabled={resolvedDisabled}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        onChange={(e) => {
          const next = e.target.checked;
          if (resolvedSelected === undefined) {
            setInternalChecked(next);
          }
          onChange?.(next);
          onCheckedChange?.(next);
        }}
        className="absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-[inherit] outline-none disabled:cursor-not-allowed"
      />
      <span
        data-slot="checkbox-indicator"
        aria-hidden="true"
        className="pointer-events-none grid place-content-center text-current transition-none [&>svg]:size-3.5"
      >
        {resolvedIndeterminate ? (
          <MinusIcon />
        ) : currentChecked ? (
          <CheckIcon />
        ) : null}
      </span>
    </span>
  );
}

export { Checkbox };
