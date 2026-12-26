import { JSX } from "react";
import { cookies } from "next/headers";

import { cacheGet, cacheSet } from "@kyren/api/server";
import { db } from "@kyren/db";
import { and, count, eq, isNull, ne } from "@kyren/db/drizzle";
import { members, projects, tasks } from "@kyren/db/schema";

import { effectivePermissions, getCatalogKeys } from "@kyren/permissions";

import { PermissionProvider } from "~/src/components/permissions/permission-provider";
import { AppProviders } from "~/src/components/providers/app-providers";
import { AnnouncementBanner } from "~/src/components/shell/announcement-banner";
import { AppShell } from "~/src/components/shell/app-shell";
import { getDashboardContext } from "~/src/lib/dashboard-context";
import { paths } from "~/src/lib/paths";
import { buildShell } from "~/src/lib/shell-data";

export default async function WorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): Promise<JSX.Element> {
  const {
    organization,
    organizations,
    session,
    enabledModules,
    snapshot,
    reachable,
  } = await getDashboardContext();
  const permissions = effectivePermissions(snapshot, getCatalogKeys());
  const { modules } = buildShell(enabledModules, reachable, {
    overview: snapshot.baseRole === "owner" || snapshot.baseRole === "admin",
  });
  // The role and headcount under the organization name, and the open tasks
  // that are the user's own (cached in Redis for 30s to avoid repeating
  // count queries on every workspace navigation).
  const peopleCacheKey = `shell:people:${organization.id}`;
  const tasksCacheKey = `shell:tasks:${organization.id}:${session.user.id}`;
  const tasksEnabled = enabledModules.includes("tasks");

  const [cachedPeople, cachedTasks] = await Promise.all([
    cacheGet<number>(peopleCacheKey),
    tasksEnabled ? cacheGet<number>(tasksCacheKey) : Promise.resolve(0),
  ]);

  const [people, openTaskCount] = await Promise.all([
    cachedPeople !== null
      ? Promise.resolve(cachedPeople)
      : db
          .select({ value: count() })
          .from(members)
          .where(eq(members.organizationId, organization.id))
          .then(async ([row]) => {
            const value = row?.value ?? 0;

            await cacheSet(peopleCacheKey, value, 30);

            return value;
          }),
    !tasksEnabled
      ? Promise.resolve(0)
      : cachedTasks !== null
        ? Promise.resolve(cachedTasks)
        : db
            .select({ value: count() })
            .from(tasks)
            .innerJoin(members, eq(members.id, tasks.assignedToMemberId))
            .innerJoin(projects, eq(projects.id, tasks.projectId))
            .where(
              and(
                eq(tasks.organizationId, organization.id),
                eq(members.userId, session.user.id),
                ne(tasks.status, "done"),
                isNull(tasks.deletedAt),
                isNull(projects.deletedAt),
                ne(projects.status, "archived"),
              ),
            )
            .then(async ([row]) => {
              const value = row?.value ?? 0;

              await cacheSet(tasksCacheKey, value, 30);

              return value;
            }),
  ]);
  const baseRole = snapshot.baseRole ?? "member";
  const roleLabel = baseRole.charAt(0).toUpperCase() + baseRole.slice(1);
  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false";
  const settings = modules.find((item) => item.id === "settings");

  return (
    <AppProviders>
      <PermissionProvider
        value={{
          baseRole: snapshot.baseRole,
          userId: snapshot.userId,
          permissions,
          reachable,
          enabledModules,
        }}
      >
        <AppShell
          modules={modules}
          enabledModules={enabledModules}
          organizations={organizations.map((org) => ({
            id: org.id,
            name: org.name,
            slug: org.slug,
          }))}
          activeOrgSlug={organization.slug}
          user={{ name: session.user.name, email: session.user.email }}
          links={{
            settingsHref: settings?.href ?? null,
            membersHref: reachable["members.view"]
              ? paths.membersSettings()
              : null,
          }}
          sidebarOpen={sidebarOpen}
          orgSubtitle={`${roleLabel} · ${people} ${people === 1 ? "person" : "people"}`}
          taskCount={openTaskCount}
        >
          <AnnouncementBanner />
          {children}
        </AppShell>
      </PermissionProvider>
    </AppProviders>
  );
}
