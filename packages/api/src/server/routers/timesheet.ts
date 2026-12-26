import { TRPCError } from "@trpc/server";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  ne,
  sql,
} from "@kyren/db/drizzle";
import {
  members,
  projects,
  runningTimers,
  taskTimeLogs,
  tasks,
  users,
} from "@kyren/db/schema";
import { z } from "zod";

import type { DbHandle } from "../access";
import { safeTimeZone, zonedDay, zonedDayStart } from "../../time-zone";
import { taskByKey } from "../resources";
import { listProcedure, permissionProcedure, router } from "../trpc";
import { isoDate } from "../zod-common";
import { addTimeLog } from "./task-helpers";

const MAX_ENTRY_MINUTES = 24 * 60;
const MAX_RANGE_DAYS = 93;
const DAY = 86_400_000;

const viewer = () => listProcedure("tasks.view", "tasks");
// Running a timer logs time, so it needs what logging time by hand needs.
const onTask = () =>
  permissionProcedure("tasks.update_own", taskByKey("key"), {
    module: "tasks",
  });

const range = z.object({
  from: isoDate,
  to: isoDate,
  /** The viewer's IANA zone; days start at their midnight. UTC when missing. */
  timeZone: z.string().max(64).optional(),
});

/** The range as instants: from the start of `from` up to the end of `to`. */
function bounds(input: { from: string; to: string; timeZone?: string }) {
  const zone = safeTimeZone(input.timeZone);
  const next = new Date(Date.parse(`${input.to}T00:00:00Z`) + DAY);
  const start = zonedDayStart(input.from, zone);
  const end = zonedDayStart(next.toISOString().slice(0, 10), zone);
  const days = (next.getTime() - Date.parse(`${input.from}T00:00:00Z`)) / DAY;

  if (days < 1) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "The end date is before the start date.",
    });
  }

  if (days > MAX_RANGE_DAYS) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Pick a range of up to ${MAX_RANGE_DAYS} days.`,
    });
  }

  return { start, end, zone };
}

export const timesheetRouter = router({
  /** The person's running timer, with the task it is on. */
  running: viewer().query(async ({ ctx }) => {
    const [row] = await ctx.db
      .select({
        timerId: runningTimers.id,
        startedAt: runningTimers.startedAt,
        taskKey: tasks.key,
        taskName: tasks.name,
        projectId: tasks.projectId,
        projectStatus: projects.status,
        taskDeletedAt: tasks.deletedAt,
        projectDeletedAt: projects.deletedAt,
      })
      .from(runningTimers)
      .leftJoin(tasks, eq(tasks.id, runningTimers.taskId))
      .leftJoin(projects, eq(projects.id, tasks.projectId))
      .where(
        and(
          eq(runningTimers.organizationId, ctx.activeOrganization.id),
          eq(runningTimers.userId, ctx.user.id),
        ),
      )
      .limit(1);

    if (!row) return null;

    const viewable =
      row.projectId !== null
        ? await ctx.permissions.viewableProjectIds("tasks.view")
        : [];
    if (
      !row.taskKey ||
      !row.projectId ||
      row.taskDeletedAt !== null ||
      row.projectDeletedAt !== null ||
      row.projectStatus === "archived" ||
      !viewable.includes(row.projectId)
    ) {
      await ctx.db
        .delete(runningTimers)
        .where(eq(runningTimers.id, row.timerId));
      return null;
    }

    return {
      startedAt: row.startedAt,
      taskKey: row.taskKey,
      taskName: row.taskName!,
    };
  }),

  /** Starts a timer on a task. A timer already running is stopped and logged first. */
  start: onTask()
    .input(z.object({ key: z.string().trim().min(1).max(40) }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.transaction(async (tx) => {
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${`timer:${ctx.user.id}`}, 0))`,
        );
        await finish(
          tx,
          ctx.activeOrganization.id,
          ctx.user.id,
          ctx.permissions,
        );

        const [task] = await tx
          .select({ id: tasks.id })
          .from(tasks)
          .innerJoin(
            projects,
            and(
              eq(projects.id, tasks.projectId),
              isNull(projects.deletedAt),
              ne(projects.status, "archived"),
            ),
          )
          .where(
            and(
              eq(tasks.key, input.key),
              eq(tasks.organizationId, ctx.activeOrganization.id),
              isNull(tasks.deletedAt),
            ),
          )
          .limit(1);

        if (!task) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found.",
          });
        }

        await tx.insert(runningTimers).values({
          organizationId: ctx.activeOrganization.id,
          userId: ctx.user.id,
          taskId: task.id,
        });

        return { ok: true };
      });
    }),

  /** Stops the timer and logs the time on its task. Null when none was running. */
  stop: viewer().mutation(async ({ ctx }) => {
    const result = await ctx.db.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${`timer:${ctx.user.id}`}, 0))`,
      );

      return finish(
        tx,
        ctx.activeOrganization.id,
        ctx.user.id,
        ctx.permissions,
      );
    });

    if (result === "orphaned") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Cannot log time for a deleted or archived task.",
      });
    }

    return result;
  }),

  /** The person's own time logs in a range, newest first. */
  mine: viewer()
    .input(range)
    .query(async ({ ctx, input }) => {
      const { start, end, zone } = bounds(input);
      const visibleProjects =
        await ctx.permissions.viewableProjectIds("tasks.view");

      if (!visibleProjects.length) {
        return { entries: [], totalMinutes: 0 };
      }

      const rows = await ctx.db
        .select({
          id: taskTimeLogs.id,
          at: taskTimeLogs.createdAt,
          minutes: taskTimeLogs.durationMinutes,
          note: taskTimeLogs.note,
          taskKey: tasks.key,
          taskName: tasks.name,
        })
        .from(taskTimeLogs)
        .innerJoin(members, eq(members.id, taskTimeLogs.memberId))
        .innerJoin(tasks, eq(tasks.id, taskTimeLogs.taskId))
        .where(
          and(
            eq(taskTimeLogs.organizationId, ctx.activeOrganization.id),
            eq(members.userId, ctx.user.id),
            inArray(tasks.projectId, visibleProjects),
            isNull(tasks.deletedAt),
            gte(taskTimeLogs.createdAt, start),
            lt(taskTimeLogs.createdAt, end),
          ),
        )
        .orderBy(desc(taskTimeLogs.createdAt))
        .limit(1000);

      return {
        entries: rows.map((r) => ({
          ...r,
          day: zonedDay(r.at, zone),
        })),
        totalMinutes: rows.reduce((sum, r) => sum + r.minutes, 0),
      };
    }),

  /** Minutes per person and per task across the organization. */
  report: permissionProcedure("time.view_report", undefined, {
    module: "tasks",
  })
    .input(range)
    .query(async ({ ctx, input }) => {
      const { start, end } = bounds(input);
      const visibleProjects =
        await ctx.permissions.viewableProjectIds("tasks.view");
      const base = and(
        eq(taskTimeLogs.organizationId, ctx.activeOrganization.id),
        gte(taskTimeLogs.createdAt, start),
        lt(taskTimeLogs.createdAt, end),
      );
      const people = await ctx.db
        .select({
          name: sql<string>`coalesce(${users.name}, 'Former member')`,
          minutes: sql<number>`sum(${taskTimeLogs.durationMinutes})::int`,
        })
        .from(taskTimeLogs)
        .innerJoin(tasks, eq(tasks.id, taskTimeLogs.taskId))
        .innerJoin(projects, eq(projects.id, tasks.projectId))
        .leftJoin(members, eq(members.id, taskTimeLogs.memberId))
        .leftJoin(users, eq(users.id, members.userId))
        .where(and(base, isNull(tasks.deletedAt), isNull(projects.deletedAt)))
        .groupBy(users.id, users.name)
        .orderBy(asc(sql`coalesce(${users.name}, 'Former member')`));
      const byTask = await ctx.db
        .select({
          key: tasks.key,
          name: tasks.name,
          minutes: sql<number>`sum(${taskTimeLogs.durationMinutes})::int`,
        })
        .from(taskTimeLogs)
        .innerJoin(tasks, eq(tasks.id, taskTimeLogs.taskId))
        .innerJoin(projects, eq(projects.id, tasks.projectId))
        .where(
          and(
            base,
            // Totals per person count all time; task names only show for
            // tasks the viewer may open.
            visibleProjects.length
              ? inArray(tasks.projectId, visibleProjects)
              : sql`false`,
            isNull(tasks.deletedAt),
            isNull(projects.deletedAt),
          ),
        )
        .groupBy(tasks.id, tasks.key, tasks.name)
        .orderBy(desc(sql`sum(${taskTimeLogs.durationMinutes})`))
        .limit(50);

      return {
        people,
        tasks: byTask,
        totalMinutes: people.reduce((sum, p) => sum + p.minutes, 0),
      };
    }),
});

/** Turns a person's running timer into a time log. At least a minute, at most a day. */
async function finish(
  tx: DbHandle,
  organizationId: string,
  userId: string,
  permissions: {
    check: (
      key: string,
      resource?: {
        projectId?: string;
        teamId?: string;
        project?: {
          id: string;
          teamId: string | null;
          visibility: "organization" | "team" | "private";
        };
        ownerUserId?: string | null;
      },
    ) => Promise<{ allowed: boolean }>;
  },
) {
  const [timer] = await tx
    .select()
    .from(runningTimers)
    .where(
      and(
        eq(runningTimers.organizationId, organizationId),
        eq(runningTimers.userId, userId),
      ),
    )
    .for("update");

  if (!timer) return null;

  const [task] = await tx
    .select({
      id: tasks.id,
      projectId: tasks.projectId,
      teamId: tasks.teamId,
      projectTeamId: projects.teamId,
      projectVisibility: projects.visibility,
      createdByUserId: members.userId,
    })
    .from(tasks)
    .innerJoin(
      projects,
      and(
        eq(projects.id, tasks.projectId),
        isNull(projects.deletedAt),
        ne(projects.status, "archived"),
      ),
    )
    .leftJoin(members, eq(members.id, tasks.createdByMemberId))
    .where(
      and(
        eq(tasks.id, timer.taskId),
        eq(tasks.organizationId, organizationId),
        isNull(tasks.deletedAt),
      ),
    )
    .limit(1);

  await tx.delete(runningTimers).where(eq(runningTimers.id, timer.id));

  if (!task) {
    return "orphaned" as const;
  }

  const canLog = await permissions.check("tasks.update_own", {
    projectId: task.projectId,
    teamId: task.teamId ?? undefined,
    project: {
      id: task.projectId,
      teamId: task.projectTeamId,
      visibility: task.projectVisibility,
    },
    ownerUserId: task.createdByUserId,
  });
  if (!canLog.allowed) {
    return "orphaned" as const;
  }

  const [member] = await tx
    .select({ id: members.id })
    .from(members)
    .where(
      and(
        eq(members.userId, userId),
        eq(members.organizationId, organizationId),
      ),
    )
    .limit(1);
  const minutes = Math.min(
    MAX_ENTRY_MINUTES,
    Math.max(1, Math.ceil((Date.now() - timer.startedAt.getTime()) / 60_000)),
  );
  const { totalTimeSpentMinutes } = await addTimeLog(tx, {
    organizationId,
    taskId: timer.taskId,
    memberId: member?.id ?? null,
    durationMinutes: minutes,
    note: "Timer",
  });

  return { minutes, totalTimeSpentMinutes };
}
