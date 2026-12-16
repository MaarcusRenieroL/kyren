import { TRPCError } from "@trpc/server";
import { and, desc, eq } from "@kyren/db/drizzle";
import { projectMilestones, projectStatusUpdates } from "@kyren/db/schema";
import { z } from "zod";

import { currentMemberId } from "../../chat";
import { projectFromInput } from "../../resources";
import { permissionProcedure } from "../../trpc";

const uuid = z.string().uuid();

export const projectMilestonesProcedures = {
  milestonesList: permissionProcedure("projects.view", projectFromInput, {
    module: "projects",
  })
    .input(z.object({ projectId: uuid }))
    .query(async ({ ctx, input }) => {
      return ctx.db
        .select()
        .from(projectMilestones)
        .where(
          and(
            eq(projectMilestones.organizationId, ctx.activeOrganization.id),
            eq(projectMilestones.projectId, input.projectId),
          ),
        )
        .orderBy(projectMilestones.dueAt, projectMilestones.createdAt);
    }),

  milestoneCreate: permissionProcedure("projects.update", projectFromInput, {
    module: "projects",
    audit: ["project.milestone_created"],
  })
    .input(
      z.object({
        projectId: uuid,
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().max(2000).optional(),
        dueAt: z.coerce.date().nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);

      return ctx.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(projectMilestones)
          .values({
            organizationId: ctx.activeOrganization.id,
            projectId: input.projectId,
            title: input.title,
            description: input.description ?? null,
            dueAt: input.dueAt ?? null,
            createdByMemberId: memberId,
          })
          .returning();

        await ctx.audit.record(tx, {
          action: "project.milestone_created",
          target: { id: created!.id, label: created!.title },
          projectId: input.projectId,
        });

        return created!;
      });
    }),

  milestoneUpdate: permissionProcedure("projects.update", projectFromInput, {
    module: "projects",
    audit: ["project.milestone_updated"],
  })
    .input(
      z.object({
        projectId: uuid,
        id: uuid,
        title: z.string().trim().min(1).max(160).optional(),
        status: z.enum(["planned", "completed", "missed"]).optional(),
        dueAt: z.coerce.date().nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.transaction(async (tx) => {
        const [updated] = await tx
          .update(projectMilestones)
          .set({
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.dueAt !== undefined ? { dueAt: input.dueAt } : {}),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(projectMilestones.id, input.id),
              eq(projectMilestones.projectId, input.projectId),
              eq(projectMilestones.organizationId, ctx.activeOrganization.id),
            ),
          )
          .returning();

        if (!updated) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Milestone not found.",
          });
        }

        await ctx.audit.record(tx, {
          action: "project.milestone_updated",
          target: { id: updated.id, label: updated.title },
          projectId: input.projectId,
        });

        return updated;
      });
    }),

  milestoneDelete: permissionProcedure("projects.update", projectFromInput, {
    module: "projects",
    audit: ["project.milestone_deleted"],
  })
    .input(z.object({ projectId: uuid, id: uuid }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.transaction(async (tx) => {
        const [deleted] = await tx
          .delete(projectMilestones)
          .where(
            and(
              eq(projectMilestones.id, input.id),
              eq(projectMilestones.projectId, input.projectId),
              eq(projectMilestones.organizationId, ctx.activeOrganization.id),
            ),
          )
          .returning();

        if (!deleted) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Milestone not found.",
          });
        }

        await ctx.audit.record(tx, {
          action: "project.milestone_deleted",
          target: { id: deleted.id, label: deleted.title },
          projectId: input.projectId,
        });

        return { id: deleted.id };
      });
    }),

  statusUpdatesList: permissionProcedure("projects.view", projectFromInput, {
    module: "projects",
  })
    .input(z.object({ projectId: uuid }))
    .query(async ({ ctx, input }) => {
      return ctx.db
        .select()
        .from(projectStatusUpdates)
        .where(
          and(
            eq(projectStatusUpdates.organizationId, ctx.activeOrganization.id),
            eq(projectStatusUpdates.projectId, input.projectId),
          ),
        )
        .orderBy(desc(projectStatusUpdates.createdAt))
        .limit(50);
    }),

  statusUpdateCreate: permissionProcedure("projects.update", projectFromInput, {
    module: "projects",
    audit: ["project.status_updated"],
  })
    .input(
      z.object({
        projectId: uuid,
        health: z.enum(["on_track", "at_risk", "off_track"]),
        body: z.string().trim().min(1).max(4000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);

      return ctx.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(projectStatusUpdates)
          .values({
            organizationId: ctx.activeOrganization.id,
            projectId: input.projectId,
            health: input.health,
            body: input.body,
            authorMemberId: memberId,
          })
          .returning();

        await ctx.audit.record(tx, {
          action: "project.status_updated",
          target: { id: input.projectId, label: input.health },
          projectId: input.projectId,
        });

        return created!;
      });
    }),
};
