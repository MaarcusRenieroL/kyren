import type { Metadata } from "next";

import { ImportTasks } from "~/src/components/tasks/import-tasks";
import { AuthorizationBoundary } from "~/src/components/workspace/authorization/authorization-boundary";
import { getDashboardContext } from "~/src/lib/dashboard-context";

export const metadata: Metadata = { title: "Import tasks" };

export default async function ImportTasksPage() {
  const { reachable } = await getDashboardContext();

  return (
    <AuthorizationBoundary
      isAllowed={Boolean(reachable["tasks.create"])}
      permission="tasks.create"
      title="Task import restricted"
      description="You need permission to create tasks before importing from CSV."
    >
      <ImportTasks />
    </AuthorizationBoundary>
  );
}
