"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/hr", label: "Directory" },
  { href: "/hr/leave", label: "Time off" },
  { href: "/hr/org-chart", label: "Org chart" },
];

export function HrTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="HR sections"
      className="flex flex-wrap gap-1 border-b border-hairline"
    >
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px border-b-2 px-3.5 py-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              active
                ? "border-primary font-medium text-ink"
                : "border-transparent text-ink-2 hover:border-hairline-strong hover:text-ink"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
