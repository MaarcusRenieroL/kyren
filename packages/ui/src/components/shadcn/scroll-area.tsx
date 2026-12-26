"use client";

import * as React from "react";

import { cn } from "@kyren/ui/lib/utils";

function ScrollArea({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="scroll-area"
      className={cn("relative overflow-hidden", className)}
      {...props}
    >
      <div className="size-full overflow-auto rounded-[inherit] focus-visible:ring-2 focus-visible:ring-ring">
        {children}
      </div>
    </div>
  );
}

function ScrollBar({
  className,
  orientation = "vertical",
  ...props
}: React.ComponentProps<"div"> & { orientation?: "vertical" | "horizontal" }) {
  return (
    <div
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation}
      className={cn(
        "hidden touch-none p-px transition-colors select-none",
        className,
      )}
      {...props}
    />
  );
}

export { ScrollArea, ScrollBar };
