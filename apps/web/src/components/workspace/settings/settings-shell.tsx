"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FC, ReactNode } from "react";
import { ArrowRightIcon } from "lucide-react";

import { cn } from "@kyren/ui/lib/utils";

import { usePermissionMap } from "~/src/components/permissions/permission-provider";
import { paths } from "~/src/lib/paths";

import {
  AdminFrame,
  adminPaths,
  FramedContext,
  inArea,
  TeamFrame,
  teamPaths,
} from "./frames";

type Item = {
  href: string;
  label: string;
  /** Leave out for pages everyone can open. */
  permission?: string;
  danger?: boolean;
};

const organizationTabs: Item[] = [
  {
    href: paths.generalSettings(),
    label: "General",
    permission: "org.settings.update",
  },
  {
    href: paths.automationsSettings(),
    label: "Automations",
    permission: "tasks.view",
  },
  {
    href: paths.dangerSettings(),
    label: "Danger zone",
    danger: true,
  },
];

const accountTabs: Item[] = [
  {
    href: "/settings/account/profile",
    label: "Profile",
  },
  {
    href: "/settings/account/appearance",
    label: "Appearance",
  },
  {
    href: "/settings/account/notifications",
    label: "Notifications",
  },
  {
    href: "/settings/account/security",
    label: "Security",
  },
];

type Props = {
  children: ReactNode;
  organization?: {
    name: string;
    slug: string;
    logo?: string | null;
  };
};

export const SettingsShell: FC<Props> = ({ children, organization }) => {
  const pathname = usePathname();

  // Members, Invitations and Teams read as the Team area; Roles, Modules and
  // the Audit log as the admin Overview. Their URLs stay under /settings.
  if (inArea(pathname, teamPaths)) return <TeamFrame>{children}</TeamFrame>;
  if (inArea(pathname, adminPaths)) return <AdminFrame>{children}</AdminFrame>;

  return <SettingsNav organization={organization}>{children}</SettingsNav>;
};

const SettingsNav: FC<{
  children: ReactNode;
  organization?: Props["organization"];
}> = ({ children, organization }) => {
  const pathname = usePathname();
  const permissions = usePermissionMap();

  const isAccount = pathname.startsWith("/settings/account");
  const visibleTabs = isAccount
    ? accountTabs
    : organizationTabs.filter(
        (item) => !item.permission || permissions[item.permission],
      );

  const orgFallbackHref = permissions["org.settings.update"]
    ? paths.generalSettings()
    : permissions["tasks.view"]
      ? paths.automationsSettings()
      : paths.dangerSettings();

  const isActive = (item: Item) =>
    pathname === item.href ||
    (!isAccount &&
      item.href === paths.generalSettings() &&
      (pathname === paths.settings() ||
        pathname === paths.organizationSettings()));

  return (
    <FramedContext.Provider value>
      <div className="flex w-full flex-col gap-6">
        <div className="flex flex-col gap-4 sm:gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-[1.75rem] leading-8 sm:text-[length:var(--title-size)] sm:leading-9">
              {isAccount ? "Account settings" : "Organization settings"}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              {!isAccount && organization ? (
                <div className="flex items-center gap-2 rounded-full border border-hairline bg-surface px-2.5 py-1 text-xs">
                  <span
                    aria-hidden="true"
                    className="flex size-4 items-center justify-center rounded-full bg-sunken font-mono text-[10px] font-semibold text-ink"
                  >
                    {organization.name.charAt(0).toUpperCase() || "K"}
                  </span>
                  <span className="font-medium text-ink">
                    {organization.name}
                  </span>
                  <span className="font-mono text-[11px] text-ink-3">
                    {organization.slug}
                  </span>
                </div>
              ) : null}
              <Link
                href={isAccount ? orgFallbackHref : "/settings/account/profile"}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-ink-2 transition-colors hover:border-hairline-strong hover:text-ink"
              >
                {isAccount ? "Organization settings" : "Account settings"}
                <ArrowRightIcon className="size-3" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <nav
            aria-label={
              isAccount
                ? "Account settings sections"
                : "Organization settings sections"
            }
            className="tab-scroll flex gap-5 border-b border-hairline text-[15px]"
          >
            {visibleTabs.map((item) => {
              const active = isActive(item);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "-mb-px flex items-center gap-1.5 border-b-2 py-2.5 whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? item.danger
                        ? "border-danger font-medium text-danger-text"
                        : "border-signal font-medium text-ink"
                      : "border-transparent text-ink-2 hover:border-hairline hover:text-ink",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="w-full min-w-0 motion-safe:animate-fade-up">
          {children}
        </div>
      </div>
    </FramedContext.Provider>
  );
};
