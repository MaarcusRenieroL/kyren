import { JSX } from "react";

import { AuthorizationBoundary } from "~/src/components/workspace/authorization/authorization-boundary";
import { ModulesSection } from "~/src/components/workspace/settings/modules-section";
import { getAuthorizedDashboardContext } from "~/src/lib/dashboard-context";

export default async function ModulesSettingsPage(): Promise<JSX.Element> {
  const { authorization } = await getAuthorizedDashboardContext("modules.view");

  return (
    <AuthorizationBoundary
      isAllowed={authorization.isAllowed}
      permission={authorization.permission}
    >
      <ModulesSection />
    </AuthorizationBoundary>
  );
}
