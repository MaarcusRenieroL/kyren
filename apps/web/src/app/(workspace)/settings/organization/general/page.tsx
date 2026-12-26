import { JSX } from "react";
import { count, eq } from "@kyren/db/drizzle";
import { db } from "@kyren/db";
import { members, organizations } from "@kyren/db/schema";

import { AuthorizationBoundary } from "~/src/components/workspace/authorization/authorization-boundary";
import { GeneralSection } from "~/src/components/workspace/settings/general-section";
import { getAuthorizedDashboardContext } from "~/src/lib/dashboard-context";

export default async function GeneralSettingsPage(): Promise<JSX.Element> {
  const { authorization, organization, enabledModules, session } =
    await getAuthorizedDashboardContext("org.settings.update");

  const [[orgRow], [memberRow]] = authorization.isAllowed
    ? await Promise.all([
        db
          .select({
            requireTwoFactor: organizations.requireTwoFactor,
            aiEnabled: organizations.aiEnabled,
          })
          .from(organizations)
          .where(eq(organizations.id, organization.id))
          .limit(1),
        db
          .select({ value: count() })
          .from(members)
          .where(eq(members.organizationId, organization.id)),
      ])
    : [[undefined], [{ value: 0 }]];

  return (
    <AuthorizationBoundary
      isAllowed={authorization.isAllowed}
      permission={authorization.permission}
    >
      <GeneralSection
        organization={{
          name: organization.name,
          slug: organization.slug,
          id: organization.id,
        }}
        stats={{
          members: memberRow?.value ?? 0,
          enabledModules: enabledModules.length,
        }}
        policies={{
          requireTwoFactor: orgRow?.requireTwoFactor ?? false,
          aiEnabled: orgRow?.aiEnabled ?? false,
        }}
        userHasTwoFactor={Boolean(session.user.twoFactorEnabled)}
      />
    </AuthorizationBoundary>
  );
}
