import { TRPCError } from "@trpc/server";
import { and, count, eq, isNull, ne, sql } from "@kyren/db/drizzle";
import {
  members,
  projects,
  taskTimeLogs,
  tasks,
  users,
  workLinks,
  type Task,
} from "@kyren/db/schema";
import type { AuditHandle } from "@kyren/audit/server";
import type { TRPCContext } from "../../../types";
import { runTaskAutomations } from "../../automations/engine";

export async function getCurrentMember(
  ctx: TRPCContext,
  handle: Pick<TRPCContext["db"], "select"> = ctx.db,
) {
  const { user, activeOrganization } = ctx;

  if (!user?.id || !activeOrganization?.id) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    });
  }

  const [member] = await handle
    .select({ id: members.id })
    .from(members)
    .where(
      and(
        eq(members.userId, user.id),
        eq(members.organizationId, activeOrganization.id),
      ),
    )
    .limit(1);

  if (!member) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Member not found in active organization.",
    });
  }

  return member;
}

export async function getTaskForActiveOrganization(
  ctx: TRPCContext,
  key: string,
) {
  const { db, activeOrganization } = ctx;

  if (!activeOrganization?.id) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "No active organization selected",
    });
  }

  const [row] = await db
    .select({ task: tasks })
    .from(tasks)
    .innerJoin(
      projects,
      and(eq(projects.id, tasks.projectId), isNull(projects.deletedAt)),
    )
    .where(
      and(
        eq(tasks.key, key),
        eq(tasks.organizationId, activeOrganization.id),
        isNull(tasks.deletedAt),
      ),
    )
    .limit(1);

  if (!row) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Task not found.",
    });
  }

  return row.task;
}
