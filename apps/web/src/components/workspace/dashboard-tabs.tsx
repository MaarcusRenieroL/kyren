"use client";

import Link from "next/link";
import { cn } from "@kyren/ui/lib/utils";

type DashboardTabsProps = {
  active: "home" | "workspace";
  showWorkspace: boolean;
};

export function DashboardTabs({ active, showWorkspace }: DashboardTabsProps) {
  if (!showWorkspace) {
    return null;
  }

  return (
    <div className="mb-5 flex items-center gap-1 border-b border-hairline pb-2.5">
      <Link
        href="/dashboard"
        aria-current={active === "home" ? "page" : undefined}
        className={cn(
          "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
          active === "home"
            ? "bg-selected text-ink"
            : "text-ink-3 hover:bg-hover hover:text-ink",
        )}
      >
        My Home
      </Link>
      <Link
        href="/dashboard?tab=workspace"
        aria-current={active === "workspace" ? "page" : undefined}
        className={cn(
          "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
          active === "workspace"
            ? "bg-selected text-ink"
            : "text-ink-3 hover:bg-hover hover:text-ink",
        )}
      >
        Workspace
      </Link>
    </div>
  );
}
