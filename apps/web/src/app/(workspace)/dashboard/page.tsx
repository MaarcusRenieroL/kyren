import { JSX } from "react";

import { OverviewBoard } from "~/src/components/workspace/overview/overview-board";
import { DashboardTabs } from "~/src/components/workspace/dashboard-tabs";
import { TodayView } from "~/src/features/today/today-view";
import { getDashboardContext } from "~/src/lib/dashboard-context";
import { getRecentWork } from "~/src/lib/dashboard-data";
import { loadWorkspaceOverview } from "~/src/lib/overview-data";
import { getStarterProgress } from "~/src/lib/starter-progress";
import { getTodayData } from "~/src/lib/today-data";
import { getViewerTimeZone } from "~/src/lib/viewer-time-zone";

type DashboardPageProps = {
  searchParams?: Promise<{ tab?: string }>;
};

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps): Promise<JSX.Element> {
  // The viewer's time zone only reads a cookie; overlap it with the workspace
  // context so the dashboard data can start as soon as both are available.
  const contextPromise = getDashboardContext();
  const timeZonePromise = getViewerTimeZone();
  const resolvedParams = searchParams ? await searchParams : {};
  const { organization, session, enabledModules, projectList, snapshot, can } =
    await contextPromise;
  const isAdmin =
    snapshot.baseRole === "owner" || snapshot.baseRole === "admin";
  const activeTab =
    isAdmin && resolvedParams.tab === "workspace" ? "workspace" : "home";
  const modules = new Set(enabledModules);
  const timeZone = await timeZonePromise;

  if (activeTab === "workspace") {
    const { activity, overview, starter } = await loadWorkspaceOverview({
      organizationId: organization.id,
      userId: session.user.id,
      enabledModules: modules,
      timeZone,
      snapshot,
      projectRows: projectList,
    });

    return (
      <>
        <DashboardTabs active="workspace" showWorkspace={isAdmin} />
        <OverviewBoard
          data={overview}
          activity={activity}
          canSeeAudit={can("audit_logs.view")}
          starter={starter}
          organizationId={organization.id}
          enabledModules={enabledModules}
        />
      </>
    );
  }

  const [today, recent, starter] = await Promise.all([
    getTodayData({
      organizationId: organization.id,
      userId: session.user.id,
      enabledModules: modules,
      snapshot,
      timeZone,
      projectRows: projectList,
    }),
    getRecentWork({
      organizationId: organization.id,
      enabledModules: modules,
      snapshot,
      timeZone,
      projectRows: projectList,
    }),
    getStarterProgress(organization.id),
  ]);

  return (
    <>
      <DashboardTabs active="home" showWorkspace={isAdmin} />
      <TodayView
        firstName={session.user.name.split(" ")[0] ?? session.user.name}
        data={today}
        recentWork={recent.recentWork}
        links={recent.links}
        starter={starter}
        organizationId={organization.id}
        enabledModules={enabledModules}
      />
    </>
  );
}
