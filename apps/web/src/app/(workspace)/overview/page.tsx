import { JSX } from "react";

import { UnauthorizedEmptyState } from "~/src/components/workspace/authorization/authorization-boundary";
import { OverviewBoard } from "~/src/components/workspace/overview/overview-board";
import { AdminFrame } from "~/src/components/workspace/settings/frames";
import { getDashboardContext } from "~/src/lib/dashboard-context";
import { getViewerTimeZone } from "~/src/lib/viewer-time-zone";
import { loadWorkspaceOverview } from "~/src/lib/overview-data";

export const metadata = { title: "Overview" };

export default async function OverviewPage(): Promise<JSX.Element> {
  const { organization, session, enabledModules, projectList, snapshot, can } =
    await getDashboardContext();

  if (snapshot.baseRole !== "owner" && snapshot.baseRole !== "admin") {
    return (
      <UnauthorizedEmptyState
        title="Overview is for owners and admins"
        description="Your own work is on Today."
      />
    );
  }

  const modules = new Set(enabledModules);
  const timeZone = await getViewerTimeZone();
  const { activity, overview, starter } = await loadWorkspaceOverview({
    organizationId: organization.id,
    userId: session.user.id,
    enabledModules: modules,
    timeZone,
    snapshot,
    projectRows: projectList,
  });

  return (
    <AdminFrame>
      <OverviewBoard
        data={overview}
        activity={activity}
        canSeeAudit={can("audit_logs.view")}
        starter={starter}
        organizationId={organization.id}
        enabledModules={enabledModules}
      />
    </AdminFrame>
  );
}
