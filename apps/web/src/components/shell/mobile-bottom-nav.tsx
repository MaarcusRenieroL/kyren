"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckSquareIcon,
  HomeIcon,
  InboxIcon,
  MessageSquareIcon,
} from "lucide-react";

import { cn } from "@kyren/ui/lib/utils";
import { paths } from "~/src/lib/paths";

const ITEMS = [
  { label: "Home", href: paths.dashboard(), icon: HomeIcon },
  { label: "Tasks", href: paths.tasks(), icon: CheckSquareIcon },
  { label: "Chat", href: "/chat", icon: MessageSquareIcon },
  { label: "Inbox", href: paths.inbox(), icon: InboxIcon },
] as const;

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-hairline bg-surface/95 backdrop-blur-md md:hidden"
    >
      {ITEMS.map(({ label, href, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);

        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors",
              active ? "text-signal" : "text-ink-3 hover:text-ink",
            )}
          >
            <Icon className="size-4" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
