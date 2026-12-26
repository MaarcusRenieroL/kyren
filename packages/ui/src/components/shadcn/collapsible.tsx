"use client";

import * as React from "react";
import {
  Button as AriaButton,
  Disclosure,
  DisclosurePanel,
  type DisclosurePanelProps,
  type DisclosureProps,
} from "react-aria-components";

import { Slot } from "@kyren/ui/lib/slot";

export interface CollapsibleProps extends Omit<
  DisclosureProps,
  "isExpanded" | "defaultExpanded" | "onExpandedChange"
> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  isExpanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (isExpanded: boolean) => void;
  role?: React.AriaRole;
}

function Collapsible({
  open,
  defaultOpen,
  onOpenChange,
  isExpanded,
  defaultExpanded,
  onExpandedChange,
  ...props
}: CollapsibleProps) {
  return (
    <Disclosure
      data-slot="collapsible"
      isExpanded={isExpanded ?? open}
      defaultExpanded={defaultExpanded ?? defaultOpen}
      onExpandedChange={(expanded) => {
        onExpandedChange?.(expanded);
        onOpenChange?.(expanded);
      }}
      {...props}
    />
  );
}

function CollapsibleTrigger({
  asChild = false,
  children,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  if (asChild) {
    return (
      <Slot
        data-slot="collapsible-trigger"
        slot="trigger"
        {...(props as React.HTMLAttributes<HTMLElement>)}
      >
        {children}
      </Slot>
    );
  }

  return (
    <AriaButton
      slot="trigger"
      data-slot="collapsible-trigger"
      {...(props as Omit<
        React.ComponentProps<typeof AriaButton>,
        "slot" | "children"
      >)}
    >
      {children}
    </AriaButton>
  );
}

function CollapsibleContent({
  forceMount,
  ...props
}: DisclosurePanelProps & { forceMount?: boolean }) {
  void forceMount;
  return <DisclosurePanel data-slot="collapsible-content" {...props} />;
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent };
