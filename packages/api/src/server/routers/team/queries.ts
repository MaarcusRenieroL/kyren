import { TRPCError } from "@trpc/server";
import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  sql,
} from "@kyren/db/drizzle";
import {
  docs,
  members,
  projects,
  tasks,
  teamMembers,
  teams,
  users,
} from "@kyren/db/schema";

import { getTeamByIdSchema } from "../../../types/zod-schema";
import { visibleDocsCondition } from "../../access";
import { loadEnabledModules } from "../../modules";
import {
  denialFor,
  listProcedure,
  permissionProcedure,
  protectedProcedure,
} from "../../trpc";
import { teamById } from "../../resources";

export const teamQueriesProcedures = {
  // Everyone who can view teams organization-wide sees all of them. A role
  // given on a single team shows only that team.
  getAll: listProcedure("teams.view").query(async ({ ctx }) => {
    const { activeOrganization, db } = ctx;
    const everywhere = await ctx.permissions.can("teams.view");
    const visibleTeamIds = everywhere
      ? null
      : await ctx.permissions.teamIdsWith("teams.view");

    if (visibleTeamIds && !visibleTeamIds.length) {
      throw denialFor({ allowed: false, reasons: [] });
    }

    const teamRows = await db
      .select({
        id: teams.id,
        name: teams.name,
        description: teams.description,
        color: teams.color,
        createdByMemberId: teams.createdByMemberId,
        createdAt: teams.createdAt,
        updatedAt: teams.updatedAt,
      })
      .from(teams)
      .where(
        and(
          eq(teams.organizationId, activeOrganization.id),
          isNull(teams.archivedAt),
          visibleTeamIds ? inArray(teams.id, visibleTeamIds) : undefined,
        ),
      )
      .orderBy(asc(teams.name));

    if (!teamRows.length) {
      return [];
    }

    const memberships = await db
      .select({
        id: teamMembers.id,
        teamId: teamMembers.teamId,
        memberId: members.id,
        role: members.role,
        userId: users.id,
        name: users.name,
        email: users.email,
        image: users.image,
        createdAt: teamMembers.createdAt,
      })
      .from(teamMembers)
      .innerJoin(members, eq(members.id, teamMembers.memberId))
      .innerJoin(users, eq(users.id, members.userId))
      .where(
        and(
          eq(teamMembers.organizationId, activeOrganization.id),
          inArray(
            teamMembers.teamId,
            teamRows.map((team) => team.id),
          ),
        ),
      )
      .orderBy(asc(users.name), asc(users.email));

    return teamRows.map((team) => ({
      ...team,
      members: memberships.filter(
        (membership) => membership.teamId === team.id,
      ),
    }));
  }),

  getById: permissionProcedure("teams.view", teamById("id"))
    .input(getTeamByIdSchema)
    .query(async ({ ctx, input }) => {
      const { activeOrganization, db } = ctx;

      const [team] = await db
        .select({
          id: teams.id,
          name: teams.name,
          description: teams.description,
          color: teams.color,
          createdByMemberId: teams.createdByMemberId,
          createdAt: teams.createdAt,
          updatedAt: teams.updatedAt,
        })
        .from(teams)
        .where(
          and(
            eq(teams.id, input.id),
            eq(teams.organizationId, activeOrganization.id),
            isNull(teams.archivedAt),
          ),
        )
        .limit(1);

      if (!team) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Team not found.",
        });
      }

      const memberships = await db
        .select({
          id: teamMembers.id,
          teamId: teamMembers.teamId,
          memberId: members.id,
          role: members.role,
          userId: users.id,
          name: users.name,
          email: users.email,
          image: users.image,
          createdAt: teamMembers.createdAt,
        })
        .from(teamMembers)
        .innerJoin(members, eq(members.id, teamMembers.memberId))
        .innerJoin(users, eq(users.id, members.userId))
        .where(
          and(
            eq(teamMembers.organizationId, activeOrganization.id),
            eq(teamMembers.teamId, team.id),
          ),
        )
        .orderBy(asc(users.name), asc(users.email));

      return {
        ...team,
        members: memberships,
      };
    }),

  getScopeCounts: listProcedure("teams.view").query(async ({ ctx }) => {
    const { activeOrganization, db } = ctx;
    const enabled = await loadEnabledModules(db, activeOrganization.id);
    const [visibleProjectIds, visibleTaskProjectIds, docsCondition] =
      await Promise.all([
        enabled.has("projects")
          ? ctx.permissions.viewableProjectIds("projects.view")
          : Promise.resolve([]),
        enabled.has("tasks")
          ? ctx.permissions.viewableProjectIds("tasks.view")
          : Promise.resolve([]),
        enabled.has("docs")
          ? visibleDocsCondition(ctx.permissions, "docs.view")
          : Promise.resolve(null),
      ]);

    const [projectRows, taskRows, docRows] = await Promise.all([
      visibleProjectIds.length
        ? db
            .select({
              teamId: projects.teamId,
              total: sql<number>`count(*)::int`,
              archived: sql<number>`count(*) filter (where ${projects.archivedAt} is not null)::int`,
            })
            .from(projects)
            .where(
              and(
                eq(projects.organizationId, activeOrganization.id),
                inArray(projects.id, visibleProjectIds),
                isNotNull(projects.teamId),
                isNull(projects.deletedAt),
              ),
            )
            .groupBy(projects.teamId)
        : Promise.resolve([]),
      visibleTaskProjectIds.length
        ? db
            .select({
              teamId: tasks.teamId,
              total: sql<number>`count(*)::int`,
            })
            .from(tasks)
            .where(
              and(
                eq(tasks.organizationId, activeOrganization.id),
                inArray(tasks.projectId, visibleTaskProjectIds),
                isNotNull(tasks.teamId),
                ne(tasks.status, "done"),
                isNull(tasks.deletedAt),
                isNull(tasks.archivedAt),
              ),
            )
            .groupBy(tasks.teamId)
        : Promise.resolve([]),
      docsCondition
        ? db
            .select({
              teamId: docs.teamId,
              total: sql<number>`count(*)::int`,
            })
            .from(docs)
            .where(
              and(
                eq(docs.organizationId, activeOrganization.id),
                docsCondition,
                isNotNull(docs.teamId),
                isNull(docs.deletedAt),
              ),
            )
            .groupBy(docs.teamId)
        : Promise.resolve([]),
    ]);

    const counts: Record<
      string,
      { projects: number; archived: number; tasks: number; docs: number }
    > = {};
    const ensure = (teamId: string) =>
      (counts[teamId] ??= { projects: 0, archived: 0, tasks: 0, docs: 0 });

    for (const row of projectRows) {
      if (!row.teamId) continue;
      const entry = ensure(row.teamId);
      entry.projects = row.total;
      entry.archived = row.archived;
    }
    for (const row of taskRows) {
      if (!row.teamId) continue;
      ensure(row.teamId).tasks = row.total;
    }
    for (const row of docRows) {
      if (!row.teamId) continue;
      ensure(row.teamId).docs = row.total;
    }

    return counts;
  }),

  // The people a team can be given: needed to view teams, or by a team lead
  // who adds people to their own team.
  getAvailableMembers: protectedProcedure
    .meta({ permissions: ["teams.view", "teams.members.manage"] })
    .query(async ({ ctx }) => {
      const { activeOrganization, db } = ctx;

      if (
        !(await ctx.permissions.can("teams.view")) &&
        !(await ctx.permissions.teamIdsWith("teams.members.manage")).length
      ) {
        throw denialFor({ allowed: false, reasons: [] });
      }

      return db
        .select({
          id: members.id,
          role: members.role,
          userId: users.id,
          name: users.name,
          email: users.email,
          image: users.image,
        })
        .from(members)
        .innerJoin(users, eq(users.id, members.userId))
        .where(eq(members.organizationId, activeOrganization.id))
        .orderBy(asc(users.name), asc(users.email));
    }),
};
