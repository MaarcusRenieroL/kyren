import { TRPCError } from "@trpc/server";
import { desc, eq } from "@kyren/db/drizzle";
import { platformFeatureFlags, platformSupportTickets } from "@kyren/db/schema";
import { z } from "zod";

import { recordPlatformAudit } from "../../platform-audit";
import { platformProcedure, router } from "../../trpc";

export const platformFlagsRouter = router({
  list: platformProcedure.query(async ({ ctx }) => {
    return ctx.db
      .select()
      .from(platformFeatureFlags)
      .orderBy(platformFeatureFlags.key);
  }),

  upsert: platformProcedure
    .input(
      z.object({
        key: z
          .string()
          .trim()
          .min(2)
          .max(80)
          .regex(/^[a-z0-9._-]+$/i),
        description: z.string().trim().max(300).default(""),
        defaultEnabled: z.boolean(),
        rolloutPercent: z.number().int().min(0).max(100).default(0),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [row] = await ctx.db
        .insert(platformFeatureFlags)
        .values({
          key: input.key,
          description: input.description,
          defaultEnabled: input.defaultEnabled,
          rolloutPercent: input.rolloutPercent,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: platformFeatureFlags.key,
          set: {
            description: input.description,
            defaultEnabled: input.defaultEnabled,
            rolloutPercent: input.rolloutPercent,
            updatedAt: new Date(),
          },
        })
        .returning();

      await recordPlatformAudit(ctx, {
        action: "platform.feature_flag_saved",
        targetType: "feature_flag",
        label: input.key,
      });

      return row!;
    }),

  remove: platformProcedure
    .input(z.object({ key: z.string().trim().min(1) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(platformFeatureFlags)
        .where(eq(platformFeatureFlags.key, input.key));

      await recordPlatformAudit(ctx, {
        action: "platform.feature_flag_deleted",
        targetType: "feature_flag",
        label: input.key,
      });

      return { key: input.key };
    }),
});

export const platformSupportRouter = router({
  list: platformProcedure
    .input(
      z
        .object({
          status: z.enum(["open", "in_progress", "resolved"]).optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      return ctx.db
        .select()
        .from(platformSupportTickets)
        .where(
          input?.status
            ? eq(platformSupportTickets.status, input.status)
            : undefined,
        )
        .orderBy(desc(platformSupportTickets.createdAt))
        .limit(100);
    }),

  updateStatus: platformProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        status: z.enum(["open", "in_progress", "resolved"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [updated] = await ctx.db
        .update(platformSupportTickets)
        .set({ status: input.status, updatedAt: new Date() })
        .where(eq(platformSupportTickets.id, input.id))
        .returning();

      if (!updated) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Support ticket not found.",
        });
      }

      await recordPlatformAudit(ctx, {
        action: "platform.support_ticket_updated",
        targetType: "support_ticket",
        targetId: updated.id,
        label: `${updated.subject} -> ${input.status}`,
      });

      return updated;
    }),
});
