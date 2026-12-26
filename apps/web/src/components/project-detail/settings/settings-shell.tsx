"use client";

import { usePermission } from "~/src/components/permissions/permission-provider";
import { usePageCrumb } from "~/src/components/shell/breadcrumb-context";
import { paths } from "~/src/lib/paths";
import {
  ChevronLeftIcon,
  SettingsIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { FC, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@kyren/ui/index";

type Props = {
  project: {
    id: string;
    name: string;
    slug: string;
  };
  children: ReactNode;
};

export const SettingsShell: FC<Props> = ({ project, children }) => {
  const pathname = usePathname();
  const resource = { projectId: project.id };
  const canUpdate = usePermission("projects.update", resource);
  const canView = usePermission("projects.view", resource);
  const canArchive = usePermission("projects.archive", resource);
  const canDelete = usePermission("projects.delete", resource);

  usePageCrumb(`/projects/${project.slug}`, project.name);

  const settingsNavItems = [
    ...(canUpdate
      ? [
          {
            href: paths.projectGeneralSettings(project.slug),
            label: "General",
            icon: SettingsIcon,
          },
        ]
      : []),
    ...(canView
      ? [
          {
            href: paths.projectAccessSettings(project.slug),
            label: "Members & access",
            icon: UsersIcon,
          },
        ]
      : []),
    ...(canArchive || canDelete
      ? [
          {
            href: paths.projectDangerSettings(project.slug),
            label: "Danger zone",
            icon: Trash2Icon,
          },
        ]
      : []),
  ];

  return (
    <section className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Link
            href={paths.project(project.slug)}
            className="flex w-fit items-center gap-1.5 rounded-xs text-[13px] text-ink-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeftIcon className="size-3.5" aria-hidden="true" />
            {project.name}
          </Link>
          <h1 className="font-display text-[1.75rem] leading-8 sm:text-[length:var(--title-size)] sm:leading-9">
            Project settings
          </h1>
        </div>

        <nav
          aria-label="Project settings"
          className="tab-scroll flex gap-5 border-b border-hairline text-[15px]"
        >
          {settingsNavItems.map((item) => {
            const isActive = pathname === item.href;
            const isDanger = item.label === "Danger zone";

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "-mb-px flex items-center gap-2 border-b-2 py-2.5 whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? isDanger
                      ? "border-danger font-medium text-danger-text"
                      : "border-signal font-medium text-ink"
                    : "border-transparent text-ink-2 hover:border-hairline hover:text-ink",
                )}
              >
                <item.icon
                  className={cn(
                    "size-4",
                    isActive
                      ? isDanger
                        ? "text-danger"
                        : "text-signal"
                      : "text-ink-3",
                  )}
                  aria-hidden="true"
                />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="w-full min-w-0">{children}</div>
    </section>
  );
};
