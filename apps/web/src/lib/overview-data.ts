import { db } from "@kyren/db";
import {
  and,
  asc,
  countDistinct,
  eq,
  gte,
  isNull,
  lt,
  sql,
} from "@kyren/db/drizzle";
import {
  docs,
  members,
  projects,
  sessions,
  tasks,
  teams,
} from "@kyren/db/schema";
import {
  can,
  type PermissionSnapshot,
  type ProjectAccessInfo,
} from "@kyren/permissions";
import { getRecentActivity, visibleScope } from "~/src/lib/dashboard-data";
import { getStarterProgress } from "~/src/lib/starter-progress";
import { zonedDate, zonedMidnight } from "~/src/lib/time-zone";
import { weekdayLetters, type OverviewData } from "./overview-types";

export type { OverviewData, OverviewRow } from "./overview-types";

/**
 * The organization's numbers for Overview: this week against last, where the
 * work is piling up, and who finished what on which day.
 */
export async function getOverviewData(input: {
  organizationId: string;
  enabledModules: Set<string>;
  /** The viewer's IANA zone, already checked with `safeTimeZone`. */
  timeZone: string;
  /**
   * What the viewer may see. An admin's role can be narrowed, so private
   * projects, people and teams follow their rights, not the role's name.
   */
  snapshot: PermissionSnapshot;
  projectRows?: readonly ProjectAccessInfo[];
}): Promise<OverviewData> {
  const { organizationId, timeZone, snapshot, projectRows } = input;
  const { projectsVisible, tasksVisible, docsVisible } = await visibleScope(
    organizationId,
    snapshot,
    projectRows,
  );
  const seesPeople = can(snapshot, "members.view");
  const seesTeams = can(snapshot, "teams.view");
  // Days are the viewer's days, not the server's.
  const now = new Date();
  const today = zonedDate(now, timeZone);
  const todayWeekday = new Date(
    Date.UTC(today.year, today.month - 1, today.day),
  ).getUTCDay();
  const tomorrowStart = zonedMidnight(timeZone, now, -1);
  const weekStart = zonedMidnight(timeZone, now, 6);
  const prevWeekStart = zonedMidnight(timeZone, now, 13);
  const monday = zonedMidnight(timeZone, now, (todayWeekday + 6) % 7);

  const hasTasks = input.enabledModules.has("tasks");
  const hasProjects = input.enabledModules.has("projects");
  const hasDocs = input.enabledModules.has("docs");
  const liveTask = and(
    eq(tasks.organizationId, organizationId),
    isNull(tasks.deletedAt),
    isNull(tasks.archivedAt),
    tasksVisible,
  );
  const isOpen = sql`${tasks.status} <> 'done'`;
  const isOverdue = sql`${tasks.status} <> 'done' and ${tasks.dueAt} < now()`;
  // Raw SQL gets dates as UTC text: the driver would send server-local time,
  // and these columns hold UTC wall time.
  const at = (date: Date) => sql`${date.toISOString()}::timestamp`;
  const doneSince = (from: Date) =>
    sql`${tasks.status} = 'done' and ${tasks.completedAt} >= ${at(from)}`;
  const n = (expression: ReturnType<typeof sql>) =>
    sql<number>`count(*) filter (where ${expression})`.mapWith(Number);

  const [taskTotals, docTotals, peopleRows, activeRows, teamList] =
    await Promise.all([
      hasTasks
        ? db
            .select({
              open: n(isOpen),
              openSinceMonday: n(
                sql`${isOpen} and ${tasks.createdAt} >= ${at(monday)}`,
              ),
              overdue: n(isOverdue),
              overdueSinceMonday: n(
                sql`${isOverdue} and ${tasks.dueAt} >= ${at(monday)}`,
              ),
              doneWeek: n(doneSince(weekStart)),
              donePrevWeek: n(
                sql`${tasks.status} = 'done' and ${tasks.completedAt} >= ${at(prevWeekStart)} and ${tasks.completedAt} < ${at(weekStart)}`,
              ),
            })
            .from(tasks)
            .where(liveTask)
        : [],
      hasDocs
        ? db
            .select({
              week: sql<number>`count(*) filter (where ${docs.updatedAt} >= ${at(weekStart)})`.mapWith(
                Number,
              ),
              prev: sql<number>`count(*) filter (where ${docs.updatedAt} >= ${at(prevWeekStart)} and ${docs.updatedAt} < ${at(weekStart)})`.mapWith(
                Number,
              ),
            })
            .from(docs)
            .where(
              and(
                eq(docs.organizationId, organizationId),
                isNull(docs.deletedAt),
                docsVisible,
              ),
            )
        : [],
      seesPeople
        ? db
            .select({ userId: members.userId })
            .from(members)
            .where(eq(members.organizationId, organizationId))
        : [],
      seesPeople
        ? db
            .select({
              week: countDistinct(
                sql`case when ${sessions.updatedAt} >= ${at(weekStart)} then ${sessions.userId} end`,
              ),
              prev: countDistinct(
                sql`case when ${sessions.updatedAt} >= ${at(prevWeekStart)} and ${sessions.updatedAt} < ${at(weekStart)} then ${sessions.userId} end`,
              ),
            })
            .from(sessions)
            .innerJoin(
              members,
              and(
                eq(members.userId, sessions.userId),
                eq(members.organizationId, organizationId),
              ),
            )
            .where(
              and(
                eq(sessions.activeOrganizationId, organizationId),
                gte(sessions.updatedAt, prevWeekStart),
              ),
            )
        : [],
      seesTeams
        ? db
            .select({ id: teams.id, name: teams.name })
            .from(teams)
            .where(
              and(
                eq(teams.organizationId, organizationId),
                isNull(teams.archivedAt),
              ),
            )
            .orderBy(asc(teams.name))
        : [],
    ]);

  const breakdown = (column: typeof tasks.projectId | typeof tasks.teamId) =>
    db
      .select({
        id: column,
        open: n(isOpen),
        overdue: n(isOverdue),
        doneWeek: n(doneSince(weekStart)),
        total: sql<number>`count(*)`.mapWith(Number),
        done: n(sql`${tasks.status} = 'done'`),
      })
      .from(tasks)
      .where(liveTask)
      .groupBy(column);

  const [projectList, byProject, byTeam, doneDays] = await Promise.all([
    hasProjects
      ? db
          .select({
            id: projects.id,
            name: projects.name,
            slug: projects.slug,
          })
          .from(projects)
          .where(
            and(
              eq(projects.organizationId, organizationId),
              isNull(projects.deletedAt),
              isNull(projects.archivedAt),
              projectsVisible,
            ),
          )
          .orderBy(asc(projects.name))
      : [],
    hasTasks ? breakdown(tasks.projectId) : [],
    hasTasks ? breakdown(tasks.teamId) : [],
    hasTasks
      ? db
          .select({
            teamId: tasks.teamId,
            day: sql<string>`to_char((${tasks.completedAt} at time zone 'UTC') at time zone ${timeZone}, 'YYYY-MM-DD')`,
            count: sql<number>`count(*)`.mapWith(Number),
          })
          .from(tasks)
          .where(
            and(
              liveTask,
              eq(tasks.status, "done"),
              gte(tasks.completedAt, weekStart),
              lt(tasks.completedAt, tomorrowStart),
            ),
          )
          .groupBy(tasks.teamId, sql`2`)
      : [],
  ]);

  const days = Array.from({ length: 7 }, (_, index) => {
    // Calendar arithmetic only: a UTC date stands in for the viewer's date.
    const date = new Date(
      Date.UTC(today.year, today.month - 1, today.day - 6 + index),
    );

    return {
      key: date.toISOString().slice(0, 10),
      letter: weekdayLetters[date.getUTCDay()]!,
      today: index === 6,
    };
  });
  const rowFor = (teamId: string | null) =>
    days.map(
      (day) =>
        doneDays.find((row) => row.teamId === teamId && row.day === day.key)
          ?.count ?? 0,
    );
  const heatmap = teamList.map((team) => {
    const counts = rowFor(team.id);

    return {
      id: team.id,
      name: team.name,
      counts,
      total: counts.reduce((sum, value) => sum + value, 0),
    };
  });
  const loose = rowFor(null);

  if (loose.some(Boolean)) {
    heatmap.push({
      id: "none",
      name: "No team",
      counts: loose,
      total: loose.reduce((sum, value) => sum + value, 0),
    });
  }

  const zero = { open: 0, overdue: 0, doneWeek: 0, total: 0, done: 0 };
  const memberIds = peopleRows.map((row) => row.userId);
  const totals = taskTotals[0];

  return {
    visibility: {
      tasks: hasTasks,
      projects: hasProjects,
      docs: hasDocs,
      people: seesPeople,
      teams: seesTeams,
    },
    kpis: {
      doneWeek: totals?.doneWeek ?? 0,
      donePrevWeek: totals?.donePrevWeek ?? 0,
      open: totals?.open ?? 0,
      openSinceMonday: totals?.openSinceMonday ?? 0,
      overdue: totals?.overdue ?? 0,
      overdueSinceMonday: totals?.overdueSinceMonday ?? 0,
      docsWeek: docTotals[0]?.week ?? 0,
      docsPrevWeek: docTotals[0]?.prev ?? 0,
      activePeople: memberIds.length ? Number(activeRows[0]?.week ?? 0) : 0,
      activePrevWeek: memberIds.length ? Number(activeRows[0]?.prev ?? 0) : 0,
      people: memberIds.length,
    },
    days,
    heatmap,
    projects: projectList.map((project) => ({
      ...zero,
      ...byProject.find((row) => row.id === project.id),
      id: project.id,
      name: project.name,
      href: `/projects/${project.slug}`,
    })),
    teams: teamList.map((team) => ({
      ...zero,
      ...byTeam.find((row) => row.id === team.id),
      id: team.id,
      name: team.name,
      href: `/settings/organization/teams/${team.id}`,
    })),
  };
}

/** Shared loader for both `/dashboard?tab=workspace` and `/overview`. */
export async function loadWorkspaceOverview(input: {
  organizationId: string;
  userId: string;
  enabledModules: Set<string>;
  timeZone: string;
  snapshot: PermissionSnapshot;
  projectRows?: readonly ProjectAccessInfo[];
}) {
  const [activity, overview, starter] = await Promise.all([
    getRecentActivity({
      organizationId: input.organizationId,
      userId: input.userId,
      enabledModules: input.enabledModules,
      timeZone: input.timeZone,
    }),
    getOverviewData({
      organizationId: input.organizationId,
      enabledModules: input.enabledModules,
      timeZone: input.timeZone,
      snapshot: input.snapshot,
      projectRows: input.projectRows,
    }),
    getStarterProgress(input.organizationId),
  ]);

  return { activity, overview, starter };
}
