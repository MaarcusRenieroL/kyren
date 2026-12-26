import type { Metadata } from "next";

import { TaskFields } from "~/src/components/admin/task-fields";
import { AuthorizationBoundary } from "~/src/components/workspace/authorization/authorization-boundary";
import { getDashboardContext } from "~/src/lib/dashboard-context";

export const metadata: Metadata = { title: "Task fields" };

export default async function AdminTaskFieldsPage() {
  const { can } = await getDashboardContext();

  return (
    <AuthorizationBoundary
      isAllowed={can("admin.manage_custom_fields")}
      permission="admin.manage_custom_fields"
      title="Task fields restricted"
      description="You need permission to manage custom fields before viewing or editing task fields."
    >
      <TaskFields />
    </AuthorizationBoundary>
  );
}
