"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  Tab as AriaTab,
  TabList as AriaTabList,
  TabPanel as AriaTabPanel,
  Tabs as AriaTabs,
  type Key,
  type TabListProps,
  type TabPanelProps,
  type TabProps,
  type TabsProps as AriaTabsProps,
} from "react-aria-components";

import { cn } from "@kyren/ui/lib/utils";
import { useActiveBox } from "@kyren/ui/lib/use-active-box";

export interface TabsProps extends Omit<
  AriaTabsProps,
  "selectedKey" | "defaultSelectedKey" | "onSelectionChange"
> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  selectedKey?: Key;
  defaultSelectedKey?: Key;
  onSelectionChange?: (key: Key) => void;
}

function Tabs({
  className,
  orientation = "horizontal",
  value,
  defaultValue,
  onValueChange,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  ...props
}: TabsProps) {
  return (
    <AriaTabs
      data-slot="tabs"
      data-orientation={orientation}
      orientation={orientation}
      selectedKey={selectedKey ?? value}
      defaultSelectedKey={defaultSelectedKey ?? defaultValue}
      onSelectionChange={(key) => {
        onSelectionChange?.(key);
        onValueChange?.(String(key));
      }}
      className={cn(
        "group/tabs flex gap-2 data-[orientation=horizontal]:flex-col",
        className,
      )}
      {...props}
    />
  );
}

const tabsListVariants = cva(
  "group/tabs-list relative inline-flex w-fit items-center justify-center text-ink-2 group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col",
  {
    variants: {
      variant: {
        default:
          "gap-0.5 rounded-lg bg-sunken p-1 group-data-[orientation=horizontal]/tabs:h-[calc(var(--control-h)+4px)]",
        line: "gap-1 rounded-none border-b border-hairline bg-transparent group-data-[orientation=horizontal]/tabs:h-[calc(var(--control-h)+6px)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function TabsList({
  className,
  variant = "default",
  children,
  ...props
}: Omit<TabListProps<object>, "children"> &
  VariantProps<typeof tabsListVariants> & { children?: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const box = useActiveBox(ref, '[aria-selected="true"]');

  return (
    <AriaTabList
      ref={ref}
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    >
      {box ? (
        <span
          aria-hidden="true"
          data-slot="tabs-indicator"
          className={cn(
            "pointer-events-none absolute left-0 top-0 transition-[transform,width,height] duration-[var(--duration-base)] ease-[var(--ease-out)]",
            variant === "line"
              ? "h-0.5 rounded-full bg-primary"
              : "rounded-md bg-surface shadow-sm ring-1 ring-hairline/70",
          )}
          style={{
            width: box.width,
            height: variant === "line" ? 2 : box.height,
            transform: `translate(${box.left}px, ${
              variant === "line" ? box.top + box.height : box.top
            }px)`,
          }}
        />
      ) : null}
      {children}
    </AriaTabList>
  );
}

export interface TabsTriggerProps extends Omit<TabProps, "id"> {
  value?: string;
  id?: Key;
  disabled?: boolean;
}

function TabsTrigger({
  className,
  value,
  id,
  disabled,
  isDisabled,
  ...props
}: TabsTriggerProps) {
  return (
    <AriaTab
      id={id ?? value}
      isDisabled={isDisabled ?? disabled}
      data-slot="tabs-trigger"
      className={cn(
        "relative z-[1] inline-flex h-full flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-transparent px-2.5 text-sm font-medium whitespace-nowrap text-ink-2 outline-none transition-colors duration-[var(--duration-fast)] group-data-[orientation=vertical]/tabs:w-full group-data-[orientation=vertical]/tabs:justify-start hover:text-ink focus-visible:ring-2 focus-visible:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 data-selected:text-ink [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  );
}

export interface TabsContentProps extends Omit<TabPanelProps, "id"> {
  value?: string;
  id?: Key;
}

function TabsContent({ className, value, id, ...props }: TabsContentProps) {
  return (
    <AriaTabPanel
      id={id ?? value}
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
