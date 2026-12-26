"use client";

import * as React from "react";
import {
  Radio as AriaRadio,
  RadioGroup as AriaRadioGroup,
  type RadioGroupProps as AriaRadioGroupProps,
  type RadioProps as AriaRadioProps,
} from "react-aria-components";

import { cn } from "@kyren/ui/lib/utils";

type RadioGroupContextValue = {
  name?: string;
  value?: string | null;
  defaultValue?: string | null;
  disabled?: boolean;
  onChange?: (value: string) => void;
};

const RadioGroupContext = React.createContext<RadioGroupContextValue | null>(
  null,
);

export interface RadioGroupProps extends Omit<
  AriaRadioGroupProps,
  "onChange" | "isDisabled"
> {
  onValueChange?: (value: string) => void;
  onChange?: (value: string) => void;
  disabled?: boolean;
  isDisabled?: boolean;
}

function RadioGroup({
  className,
  onValueChange,
  onChange,
  disabled,
  isDisabled,
  name,
  value,
  defaultValue,
  "aria-label": ariaLabel,
  children,
  ...props
}: RadioGroupProps) {
  const generatedName = React.useId();
  const resolvedName = name ?? generatedName;
  const resolvedDisabled = isDisabled ?? disabled;
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const currentValue = value !== undefined ? value : internalValue;

  const handleValueChange = React.useCallback(
    (val: string) => {
      if (value === undefined) {
        setInternalValue(val);
      }
      onChange?.(val);
      onValueChange?.(val);
    },
    [value, onChange, onValueChange],
  );

  return (
    <RadioGroupContext.Provider
      value={{
        name: resolvedName,
        value: currentValue,
        defaultValue,
        disabled: resolvedDisabled,
        onChange: handleValueChange,
      }}
    >
      <AriaRadioGroup
        data-slot="radio-group"
        name={resolvedName}
        value={currentValue}
        defaultValue={defaultValue}
        isDisabled={resolvedDisabled}
        aria-label={ariaLabel}
        onChange={handleValueChange}
        className={cn("grid gap-2", className)}
        {...props}
      >
        {children}
      </AriaRadioGroup>
    </RadioGroupContext.Provider>
  );
}

export interface RadioGroupItemProps extends Omit<
  AriaRadioProps,
  "isDisabled" | "children"
> {
  disabled?: boolean;
  isDisabled?: boolean;
  children?: React.ReactNode;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
}

function RadioGroupItem({
  className,
  disabled,
  isDisabled,
  children,
  value,
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: RadioGroupItemProps) {
  const group = React.useContext(RadioGroupContext);
  const resolvedDisabled = isDisabled ?? disabled ?? group?.disabled;

  if (children === undefined && group) {
    const isSelected = group.value === value;
    return (
      <span
        data-slot="radio-group-item"
        data-state={isSelected ? "checked" : "unchecked"}
        data-selected={isSelected ? "" : undefined}
        data-disabled={resolvedDisabled ? "" : undefined}
        className={cn(
          "relative inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full border border-input bg-surface outline-none after:pointer-events-none after:absolute after:-inset-2 has-focus-visible:ring-2 has-focus-visible:ring-ring/40 data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:border-danger data-selected:border-primary data-selected:bg-primary",
          className,
        )}
      >
        <input
          type="radio"
          id={id}
          name={group.name}
          value={value}
          checked={isSelected}
          disabled={resolvedDisabled}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
          onChange={() => {
            if (!resolvedDisabled) {
              group.onChange?.(value);
            }
          }}
          className="absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-[inherit] outline-none disabled:cursor-not-allowed"
        />
        {isSelected ? (
          <span
            aria-hidden="true"
            className="pointer-events-none size-1.5 rounded-full bg-primary-foreground"
          />
        ) : null}
      </span>
    );
  }

  return (
    <AriaRadio
      data-slot="radio-group-item"
      value={value}
      id={id}
      isDisabled={resolvedDisabled}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid}
      className={cn(
        "relative flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full border border-input bg-surface outline-none after:absolute after:-inset-2 focus-visible:ring-2 focus-visible:ring-ring/40 data-focus-visible:ring-2 data-focus-visible:ring-ring/40 data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:border-danger data-selected:border-primary data-selected:bg-primary",
        className,
      )}
      {...props}
    >
      {({ isSelected }) => (
        <>
          {isSelected ? (
            <span className="size-1.5 rounded-full bg-primary-foreground" />
          ) : null}
          {children}
        </>
      )}
    </AriaRadio>
  );
}

export { RadioGroup, RadioGroupItem };
