import { AuthorizationBoundary } from "~/src/components/workspace/authorization/authorization-boundary";
import { getModuleAccess } from "~/src/lib/dashboard-context";
import { ImportPeople } from "~/src/components/hr/import-people";

export default async function ImportPeoplePage() {
  const allowed = await getModuleAccess("hr.manage");

  return (
    <AuthorizationBoundary isAllowed={allowed} permission="hr.manage">
      <ImportPeople />
    </AuthorizationBoundary>
  );
}
