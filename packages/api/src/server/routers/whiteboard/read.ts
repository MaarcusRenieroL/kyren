import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, isNotNull, isNull } from "@kyren/db/drizzle";
import { members, projects, tasks, users, whiteboards } from "@kyren/db/schema";
import { z } from "zod";
import { holdsOwn } from "../../access";
import { currentMemberId } from "../../chat";
import {
  permissionProcedure,
  router,
  type OrganizationContext,
} from "../../trpc";

const uuid = z.string().uuid();

const procedure = (permission: string, audit?: string[], also?: string[]) =>
  permissionProcedure(permission, undefined, {
    module: "whiteboards",
    audit,
    also,
  });

import { boardElement, num } from "./schema";
import { updatePresence } from "./presence";

export const whiteboardReadProcedures = {
  presence: procedure("whiteboards.view")
    .input(
      z.object({
        id: uuid,
        /** Where this person's pointer is on the board, if over it. */
        cursor: z.object({ x: num, y: num }).nullable().default(null),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [board] = await ctx.db
        .select({ id: whiteboards.id })
        .from(whiteboards)
        .where(
          and(
            eq(whiteboards.id, input.id),
            eq(whiteboards.organizationId, ctx.activeOrganization.id),
            isNull(whiteboards.deletedAt),
          ),
        )
        .limit(1);

      if (!board) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Board not found." });
      }

      const memberId = await currentMemberId(ctx);
      return updatePresence(
        board.id,
        memberId,
        ctx.user.name || ctx.user.email,
        input.cursor,
      );
    }),

  list: procedure("whiteboards.view", undefined, [
    "whiteboards.delete_own",
    "whiteboards.delete_any",
  ]).query(async ({ ctx }) => {
    const memberId = await currentMemberId(ctx);
    const any = await ctx.permissions.can("whiteboards.delete_any");
    const own = await holdsOwn(ctx, "whiteboards.delete_own");

    const rows = await ctx.db
      .select({
        id: whiteboards.id,
        title: whiteboards.title,
        updatedAt: whiteboards.updatedAt,
        createdByMemberId: whiteboards.createdByMemberId,
        creator: users.name,
      })
      .from(whiteboards)
      .leftJoin(members, eq(members.id, whiteboards.createdByMemberId))
      .leftJoin(users, eq(users.id, members.userId))
      .where(
        and(
          eq(whiteboards.organizationId, ctx.activeOrganization.id),
          isNull(whiteboards.deletedAt),
        ),
      )
      .orderBy(desc(whiteboards.updatedAt))
      .limit(200);

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      updatedAt: row.updatedAt.toISOString(),
      createdBy: row.creator ?? null,
      canManage: any || (own && row.createdByMemberId === memberId),
    }));
  }),

  /**
   * When the drawing last changed. Open editors ask this every few seconds
   * and fetch the whole board only when it moved.
   */
  version: procedure("whiteboards.view")
    .input(z.object({ id: uuid }))
    .query(async ({ ctx, input }) => {
      const [board] = await ctx.db
        .select({ updatedAt: whiteboards.updatedAt })
        .from(whiteboards)
        .where(
          and(
            eq(whiteboards.id, input.id),
            eq(whiteboards.organizationId, ctx.activeOrganization.id),
            isNull(whiteboards.deletedAt),
          ),
        )
        .limit(1);

      if (!board) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Board not found." });
      }

      return { updatedAt: board.updatedAt.toISOString() };
    }),

  get: procedure("whiteboards.view")
    .input(z.object({ id: uuid }))
    .query(async ({ ctx, input }) => {
      const [board] = await ctx.db
        .select()
        .from(whiteboards)
        .where(
          and(
            eq(whiteboards.id, input.id),
            eq(whiteboards.organizationId, ctx.activeOrganization.id),
            isNull(whiteboards.deletedAt),
          ),
        )
        .limit(1);

      if (!board) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Board not found." });
      }

      // An unreadable drawing must not open as a blank board: the next
      // autosave would overwrite what is still stored.
      const parsed = z.array(boardElement).safeParse(board.elements);

      if (!parsed.success) {
        console.error(`Whiteboard ${board.id} holds unreadable data`);

        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message:
            "This board's data couldn't be read. It has not been changed.",
        });
      }

      const taskKeys = [
        ...new Set(
          parsed.data
            .filter(
              (el): el is (typeof parsed.data)[number] & { taskKey: string } =>
                el.type === "task" &&
                typeof el.taskKey === "string" &&
                el.taskKey.length > 0,
            )
            .map((el) => el.taskKey),
        ),
      ];
      let visibleTaskKeys = new Set<string>();
      if (taskKeys.length > 0) {
        const enabled = await ctx.enabledModules();
        const viewable = enabled.has("tasks")
          ? await ctx.permissions.viewableProjectIds("tasks.view")
          : [];
        if (viewable.length > 0) {
          const rows = await ctx.db
            .select({ key: tasks.key })
            .from(tasks)
            .innerJoin(
              projects,
              and(eq(projects.id, tasks.projectId), isNull(projects.deletedAt)),
            )
            .where(
              and(
                eq(tasks.organizationId, ctx.activeOrganization.id),
                inArray(tasks.key, taskKeys),
                inArray(tasks.projectId, viewable),
                isNull(tasks.deletedAt),
              ),
            );
          visibleTaskKeys = new Set(rows.map((r) => r.key));
        }
      }

      const elements = parsed.data.map((el) => {
        if (
          el.type !== "task" ||
          (el.taskKey && visibleTaskKeys.has(el.taskKey))
        ) {
          return el;
        }
        return {
          ...el,
          taskKey: "PRIVATE",
          taskTitle: "Private task",
          taskStatus: "backlog" as const,
        };
      });

      return {
        id: board.id,
        title: board.title,
        elements,
        updatedAt: board.updatedAt.toISOString(),
        canEdit: await ctx.permissions.can("whiteboards.edit"),
        /** The viewer's own name, for the comments they pin. */
        viewerName: ctx.user.name || ctx.user.email,
      };
    }),
};
