import { headers } from "next/headers";
import { JSX } from "react";

import { auth } from "@kyren/auth";
import { db } from "@kyren/db";
import { and, count, eq, isNull } from "@kyren/db/drizzle";
import { docs, members, projects, tasks } from "@kyren/db/schema";

import { DangerZoneSection } from "~/src/components/workspace/settings/danger-zone-section";
import { getDashboardContext } from "~/src/lib/dashboard-context";

export const metadata = { title: "Delete or transfer" };

export default async function DangerSettingsPage(): Promise<JSX.Element> {
  const { roles, organization, session, can } = await getDashboardContext();
  const canDelete = can("org.delete");

  const [listMembers, memberCountRow, projectRow, taskRow, docRow] = canDelete
    ? await Promise.all([
        auth.api.listMembers({
          headers: await headers(),
          query: {
            organizationId: organization.id,
          },
        }),
        Promise.resolve(null),
        db
          .select({ value: count() })
          .from(projects)
          .where(
            and(
              eq(projects.organizationId, organization.id),
              isNull(projects.deletedAt),
            ),
          ),
        db
          .select({ value: count() })
          .from(tasks)
          .where(
            and(
              eq(tasks.organizationId, organization.id),
              isNull(tasks.deletedAt),
            ),
          ),
        db
          .select({ value: count() })
          .from(docs)
          .where(
            and(
              eq(docs.organizationId, organization.id),
              isNull(docs.deletedAt),
            ),
          ),
      ])
    : [
        { members: [], total: 0 },
        await db
          .select({ value: count() })
          .from(members)
          .where(eq(members.organizationId, organization.id)),
        [{ value: 0 }],
        [{ value: 0 }],
        [{ value: 0 }],
      ];

  const totalMembers = canDelete
    ? listMembers.total
    : (memberCountRow?.[0]?.value ?? 0);

  return (
    <DangerZoneSection
      organizationRole={roles.organization}
      totalMembers={totalMembers}
      organization={{ id: organization.id, name: organization.name }}
      admins={listMembers.members
        .filter((member) => {
          const parsed = member.role.split(",").map((r) => r.trim());
          return (
            parsed.includes("admin") &&
            !parsed.includes("owner") &&
            member.userId !== session.user.id
          );
        })
        .map((member) => ({ id: member.id, name: member.user.name }))}
      counts={{
        projects: projectRow[0]?.value ?? 0,
        tasks: taskRow[0]?.value ?? 0,
        docs: docRow[0]?.value ?? 0,
      }}
    />
  );
}
