import {
  alias,
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from "@kyren/db/drizzle";
import {
  members,
  projects,
  tasks,
  taskTimeLogs,
  teams,
  users,
  workLinks,
} from "@kyren/db/schema";

import {
  getTaskByKeySchema,
  getTasksSchema,
  listTasksSchema,
} from "../../../types/schemas/task";
import { denialFor, listProcedure, moduleProcedure } from "../../trpc";
import { taskByKey } from "../../resources";
import { runChatJobsLazily } from "../../chat-jobs";

const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export const taskQueryProcedures = {
  getTasksByOrgId: listProcedure("tasks.view", "tasks")
    .input(getTasksSchema.optional().default({}))
    .query(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;

      const viewableProjectIds =
        await ctx.permissions.viewableProjectIds("tasks.view");

      if (!viewableProjectIds.length) {
        return [];
      }

      const conditions = [
        eq(tasks.organizationId, activeOrganization.id),
        isNull(tasks.deletedAt),
        inArray(tasks.projectId, viewableProjectIds),
      ];

      if (input.projectId) {
        conditions.push(eq(tasks.projectId, input.projectId));
      }

      if (input.teamId) {
        conditions.push(eq(tasks.teamId, input.teamId));
      }

      const allTasks = await db
        .select({
          id: tasks.id,
          key: tasks.key,
          name: tasks.name,
          description: tasks.description,
          project: projects.name,
          projectSlug: projects.slug,
          teamId: tasks.teamId,
          teamName: teams.name,
          teamColor: teams.color,
          status: tasks.status,
          priority: tasks.priority,
          assignee: users.name,
          assigneeUserId: users.id,
          due: tasks.dueAt,
          parentTaskId: tasks.parentTaskId,
          estimatePoints: tasks.estimatePoints,
          timeSpentMinutes: tasks.timeSpentMinutes,
          projectId: tasks.projectId,
          sprintId: tasks.sprintId,
          createdAt: tasks.createdAt,
        })
        .from(tasks)
        .innerJoin(projects, eq(projects.id, tasks.projectId))
        .leftJoin(teams, eq(teams.id, tasks.teamId))
        .leftJoin(members, eq(members.id, tasks.assignedToMemberId))
        .leftJoin(users, eq(users.id, members.userId))
        .where(and(...conditions))
        .orderBy(desc(tasks.createdAt), desc(tasks.id))
        .limit(input.limit ?? 500)
        .offset(input.offset ?? 0);

      const ids = allTasks.map((task) => task.id);
      const [blockers, subtaskCounts] = await Promise.all([
        ids.length
          ? db
              .select({ targetId: workLinks.targetId, key: tasks.key })
              .from(workLinks)
              .innerJoin(tasks, eq(tasks.id, workLinks.sourceId))
              .where(
                and(
                  eq(workLinks.organizationId, activeOrganization.id),
                  eq(workLinks.kind, "blocks"),
                  eq(workLinks.sourceType, "task"),
                  eq(workLinks.targetType, "task"),
                  inArray(workLinks.targetId, ids),
                  ne(tasks.status, "done"),
                  isNull(tasks.deletedAt),
                  inArray(tasks.projectId, viewableProjectIds),
                ),
              )
          : [],
        ids.length
          ? db
              .select({
                parentTaskId: tasks.parentTaskId,
                total: count(),
                done: sql<number>`count(*) filter (where ${tasks.status} = 'done')`,
              })
              .from(tasks)
              .where(
                and(
                  eq(tasks.organizationId, activeOrganization.id),
                  inArray(tasks.parentTaskId, ids),
                  isNull(tasks.deletedAt),
                ),
              )
              .groupBy(tasks.parentTaskId)
          : [],
      ]);

      const subtaskCountByParent = new Map<
        string,
        { total: number; done: number }
      >();
      for (const row of subtaskCounts) {
        if (row.parentTaskId) {
          subtaskCountByParent.set(row.parentTaskId, {
            total: Number(row.total),
            done: Number(row.done),
          });
        }
      }

      const blockersByTarget = new Map<string, string[]>();
      for (const row of blockers) {
        const list = blockersByTarget.get(row.targetId) ?? [];
        list.push(row.key);
        blockersByTarget.set(row.targetId, list);
      }

      return allTasks.map((task) => ({
        ...task,
        subtaskCount: subtaskCountByParent.get(task.id) ?? null,
        blockedBy: blockersByTarget.get(task.id) ?? [],
      }));
    }),

  list: listProcedure("tasks.view", "tasks")
    .input(
      listTasksSchema
        .optional()
        .default({ sort: "created", limit: 100, offset: 0 }),
    )
    .query(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      void runChatJobsLazily(db, activeOrganization.id);
      const viewableProjectIds =
        await ctx.permissions.viewableProjectIds("tasks.view");

      if (!viewableProjectIds.length) {
        return { items: [], total: 0, hasMore: false };
      }

      const conditions = [
        eq(tasks.organizationId, activeOrganization.id),
        isNull(tasks.deletedAt),
        inArray(tasks.projectId, viewableProjectIds),
      ];

      if (input.projectId)
        conditions.push(eq(tasks.projectId, input.projectId));
      if (input.projectSlug)
        conditions.push(eq(projects.slug, input.projectSlug));
      if (input.teamId) conditions.push(eq(tasks.teamId, input.teamId));
      if (input.teamFilter && input.teamFilter !== "all") {
        if (input.teamFilter === "workspace") {
          conditions.push(isNull(tasks.teamId));
        } else {
          conditions.push(eq(tasks.teamId, input.teamFilter));
        }
      }
      if (input.status) conditions.push(eq(tasks.status, input.status));
      if (input.priority) conditions.push(eq(tasks.priority, input.priority));
      if (input.assigneeUserId && input.assigneeUserId !== "all") {
        if (input.assigneeUserId === "unassigned") {
          conditions.push(isNull(tasks.assignedToMemberId));
        } else {
          conditions.push(eq(users.id, input.assigneeUserId));
        }
      }
      if (input.search) {
        const pattern = likePattern(input.search);
        conditions.push(
          or(ilike(tasks.name, pattern), ilike(tasks.key, pattern))!,
        );
      }

      const whereClause = and(...conditions);
      const orderBy =
        input.sort === "due"
          ? [sql`${tasks.dueAt} asc nulls last`, desc(tasks.id)]
          : input.sort === "priority"
            ? [
                sql`case ${tasks.priority} when 'high' then 0 when 'medium' then 1 else 2 end asc`,
                desc(tasks.id),
              ]
            : input.sort === "key"
              ? [
                  asc(projects.taskKeyPrefix),
                  asc(tasks.taskNumber),
                  asc(tasks.id),
                ]
              : input.sort === "title"
                ? [asc(sql`lower(${tasks.name})`), asc(tasks.id)]
                : [desc(tasks.createdAt), desc(tasks.id)];

      const [totalRow, rows] = await Promise.all([
        db
          .select({ total: count() })
          .from(tasks)
          .innerJoin(projects, eq(projects.id, tasks.projectId))
          .leftJoin(members, eq(members.id, tasks.assignedToMemberId))
          .leftJoin(users, eq(users.id, members.userId))
          .where(whereClause)
          .then(([r]) => Number(r?.total ?? 0)),
        db
          .select({
            id: tasks.id,
            key: tasks.key,
            name: tasks.name,
            description: tasks.description,
            project: projects.name,
            projectSlug: projects.slug,
            teamId: tasks.teamId,
            teamName: teams.name,
            teamColor: teams.color,
            status: tasks.status,
            priority: tasks.priority,
            assignee: users.name,
            assigneeUserId: users.id,
            due: tasks.dueAt,
            parentTaskId: tasks.parentTaskId,
            estimatePoints: tasks.estimatePoints,
            timeSpentMinutes: tasks.timeSpentMinutes,
            projectId: tasks.projectId,
            sprintId: tasks.sprintId,
            createdAt: tasks.createdAt,
          })
          .from(tasks)
          .innerJoin(projects, eq(projects.id, tasks.projectId))
          .leftJoin(teams, eq(teams.id, tasks.teamId))
          .leftJoin(members, eq(members.id, tasks.assignedToMemberId))
          .leftJoin(users, eq(users.id, members.userId))
          .where(whereClause)
          .orderBy(...orderBy)
          .limit(input.limit)
          .offset(input.offset),
      ]);

      const ids = rows.map((t) => t.id);
      const [blockers, subtaskCounts] = await Promise.all([
        ids.length
          ? db
              .select({ targetId: workLinks.targetId, key: tasks.key })
              .from(workLinks)
              .innerJoin(tasks, eq(tasks.id, workLinks.sourceId))
              .where(
                and(
                  eq(workLinks.organizationId, activeOrganization.id),
                  eq(workLinks.kind, "blocks"),
                  eq(workLinks.sourceType, "task"),
                  eq(workLinks.targetType, "task"),
                  inArray(workLinks.targetId, ids),
                  ne(tasks.status, "done"),
                  isNull(tasks.deletedAt),
                  inArray(tasks.projectId, viewableProjectIds),
                ),
              )
          : [],
        ids.length
          ? db
              .select({
                parentTaskId: tasks.parentTaskId,
                total: count(),
                done: sql<number>`count(*) filter (where ${tasks.status} = 'done')`,
              })
              .from(tasks)
              .where(
                and(
                  eq(tasks.organizationId, activeOrganization.id),
                  inArray(tasks.parentTaskId, ids),
                  isNull(tasks.deletedAt),
                ),
              )
              .groupBy(tasks.parentTaskId)
          : [],
      ]);

      const subtaskCountByParent = new Map<
        string,
        { total: number; done: number }
      >();
      for (const row of subtaskCounts) {
        if (row.parentTaskId) {
          subtaskCountByParent.set(row.parentTaskId, {
            total: Number(row.total),
            done: Number(row.done),
          });
        }
      }
      const blockersByTarget = new Map<string, string[]>();
      for (const row of blockers) {
        const list = blockersByTarget.get(row.targetId) ?? [];
        list.push(row.key);
        blockersByTarget.set(row.targetId, list);
      }

      const items = rows.map((task) => ({
        ...task,
        subtaskCount: subtaskCountByParent.get(task.id) ?? null,
        blockedBy: blockersByTarget.get(task.id) ?? [],
      }));

      return {
        items,
        total: totalRow,
        hasMore: input.offset + items.length < totalRow,
      };
    }),

  getTaskByKey: moduleProcedure("tasks")
    .meta({ permissions: ["tasks.view"] })
    .input(getTaskByKeySchema)
    .query(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      const { key } = input;
      const decision = await ctx.permissions.check(
        "tasks.view",
        await taskByKey("key")({ ctx, input }),
      );

      if (!decision.allowed) {
        const denial = denialFor(decision);

        if (denial.code === "NOT_FOUND") {
          return undefined;
        }

        throw denial;
      }

      const [task] = await db
        .select({
          id: tasks.id,
          key: tasks.key,
          taskNumber: tasks.taskNumber,
          name: tasks.name,
          description: tasks.description,
          projectId: projects.id,
          projectName: projects.name,
          projectSlug: projects.slug,
          teamId: tasks.teamId,
          teamName: teams.name,
          teamColor: teams.color,
          status: tasks.status,
          priority: tasks.priority,
          parentTaskId: tasks.parentTaskId,
          estimatePoints: tasks.estimatePoints,
          timeSpentMinutes: tasks.timeSpentMinutes,
          assignedToMemberId: tasks.assignedToMemberId,
          createdByMemberId: tasks.createdByMemberId,
          assignee: users.name,
          due: tasks.dueAt,
          completedAt: tasks.completedAt,
          sprintId: tasks.sprintId,
          createdAt: tasks.createdAt,
          updatedAt: tasks.updatedAt,
        })
        .from(tasks)
        .innerJoin(projects, eq(projects.id, tasks.projectId))
        .leftJoin(teams, eq(teams.id, tasks.teamId))
        .leftJoin(members, eq(members.id, tasks.assignedToMemberId))
        .leftJoin(users, eq(users.id, members.userId))
        .where(
          and(
            eq(tasks.key, key),
            eq(tasks.organizationId, activeOrganization.id),
            isNull(tasks.deletedAt),
            isNull(projects.deletedAt),
          ),
        )
        .limit(1);

      if (!task) {
        return task;
      }

      const [reporter, subtasks, parentTask, timeLogs] = await Promise.all([
        task.createdByMemberId
          ? db
              .select({
                name: users.name,
                email: users.email,
                userId: members.userId,
              })
              .from(members)
              .innerJoin(users, eq(users.id, members.userId))
              .where(
                and(
                  eq(members.id, task.createdByMemberId),
                  eq(members.organizationId, activeOrganization.id),
                ),
              )
              .limit(1)
              .then(([r]) => r ?? null)
          : Promise.resolve(null),
        (() => {
          const creatorMember = alias(members, "subtask_creator_member");
          return db
            .select({
              id: tasks.id,
              key: tasks.key,
              taskNumber: tasks.taskNumber,
              name: tasks.name,
              status: tasks.status,
              priority: tasks.priority,
              assignee: users.name,
              createdByUserId: creatorMember.userId,
              due: tasks.dueAt,
              createdAt: tasks.createdAt,
            })
            .from(tasks)
            .leftJoin(members, eq(members.id, tasks.assignedToMemberId))
            .leftJoin(users, eq(users.id, members.userId))
            .leftJoin(
              creatorMember,
              eq(creatorMember.id, tasks.createdByMemberId),
            )
            .where(
              and(
                eq(tasks.parentTaskId, task.id),
                eq(tasks.organizationId, activeOrganization.id),
                isNull(tasks.deletedAt),
              ),
            )
            .orderBy(asc(tasks.taskNumber));
        })(),
        task.parentTaskId
          ? db
              .select({
                id: tasks.id,
                key: tasks.key,
                name: tasks.name,
              })
              .from(tasks)
              .where(
                and(
                  eq(tasks.id, task.parentTaskId),
                  eq(tasks.organizationId, activeOrganization.id),
                  isNull(tasks.deletedAt),
                ),
              )
              .limit(1)
              .then(([p]) => p ?? null)
          : Promise.resolve(null),
        db
          .select({
            id: taskTimeLogs.id,
            durationMinutes: taskTimeLogs.durationMinutes,
            note: taskTimeLogs.note,
            createdAt: taskTimeLogs.createdAt,
            userName: users.name,
          })
          .from(taskTimeLogs)
          .leftJoin(members, eq(members.id, taskTimeLogs.memberId))
          .leftJoin(users, eq(users.id, members.userId))
          .where(eq(taskTimeLogs.taskId, task.id))
          .orderBy(desc(taskTimeLogs.createdAt)),
      ]);

      return {
        ...task,
        reporter: reporter?.name ?? reporter?.email ?? null,
        createdByUserId: reporter?.userId ?? null,
        subtasks,
        parentTask,
        timeLogs,
      };
    }),
};
