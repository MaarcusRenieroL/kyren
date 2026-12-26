import { TRPCError } from "@trpc/server";
import { and, eq } from "@kyren/db/drizzle";
import { members, users } from "@kyren/db/schema";
import { z } from "zod";

import { currentMemberId } from "../chat";
import { eraseMember, exportMemberData } from "../privacy";
import {
  assertRecentSignIn,
  permissionProcedure,
  protectedProcedure,
  router,
  type OrganizationContext,
} from "../trpc";

const procedure = (audit?: string[]) =>
  permissionProcedure("admin.manage_privacy", undefined, {
    module: "admin",
    audit,
  });

/** Only an owner may erase an owner or an admin. */
async function assertMayEraseMember(
  ctx: OrganizationContext,
  memberId: string,
) {
  const [target] = await ctx.db
    .select({ role: members.role })
    .from(members)
    .where(
      and(
        eq(members.id, memberId),
        eq(members.organizationId, ctx.activeOrganization.id),
      ),
    )
    .limit(1);

  const targetRoles = (target?.role ?? "").split(",").map((r) => r.trim());
  if (!targetRoles.includes("owner") && !targetRoles.includes("admin")) return;

  const [self] = await ctx.db
    .select({ role: members.role })
    .from(members)
    .where(
      and(
        eq(members.id, await currentMemberId(ctx)),
        eq(members.organizationId, ctx.activeOrganization.id),
      ),
    )
    .limit(1);

  const selfRoles = (self?.role ?? "").split(",").map((r) => r.trim());
  if (!selfRoles.includes("owner")) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Only an owner can erase an owner or admin.",
    });
  }
}

const memberLabel = async (ctx: OrganizationContext, memberId: string) => {
  const [row] = await ctx.db
    .select({ name: users.name })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(
      and(
        eq(members.id, memberId),
        eq(members.organizationId, ctx.activeOrganization.id),
      ),
    )
    .limit(1);

  if (!row) throw new TRPCError({ code: "NOT_FOUND" });

  return row.name;
};

export const privacyRouter = router({
  /** A person's own data in the active organization. */
  exportMine: protectedProcedure.query(async ({ ctx }) =>
    exportMemberData(ctx.db, {
      organizationId: ctx.activeOrganization!.id,
      memberId: await currentMemberId(ctx as OrganizationContext),
    }),
  ),

  /** An administrator's export of one member's data. */
  exportMember: procedure(["privacy.exported"])
    .input(z.object({ memberId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const label = await memberLabel(ctx, input.memberId);
      const data = await exportMemberData(ctx.db, {
        organizationId: ctx.activeOrganization.id,
        memberId: input.memberId,
      });

      await ctx.audit.record(ctx.db, {
        action: "privacy.exported",
        target: { id: input.memberId, label },
      });

      return data;
    }),

  /** An administrator removes a member and their personal data. */
  erase: permissionProcedure("admin.manage_privacy", undefined, {
    module: "admin",
    audit: ["privacy.erased"],
    // Erasing cannot be undone, so a long-open session must sign in again.
    fresh: true,
  })
    .input(
      z.object({
        memberId: z.string().uuid(),
        redactContent: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertMayEraseMember(ctx, input.memberId);

      await memberLabel(ctx, input.memberId);
      return eraseMember(ctx.db, {
        organizationId: ctx.activeOrganization.id,
        memberId: input.memberId,
        redactContent: input.redactContent,
        onAfterErase: async (tx, result) => {
          await ctx.audit.record(tx, {
            action: "privacy.erased",
            target: { id: input.memberId, label: "Erased member" },
            metadata: {
              redactContent: input.redactContent,
              accountErased: result.accountErased,
            },
          });
        },
      });
    }),

  /** A person asks to be erased. They must type their own email to confirm and have a recent sign-in. */
  eraseMine: protectedProcedure
    .meta({ audit: ["privacy.erased"] })
    .input(z.object({ confirmEmail: z.string().trim().max(320) }))
    .mutation(async ({ ctx, input }) => {
      assertRecentSignIn(ctx.session?.session.createdAt);

      if (input.confirmEmail.toLowerCase() !== ctx.user.email.toLowerCase()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Type your email address to confirm.",
        });
      }

      const memberId = await currentMemberId(ctx as OrganizationContext);
      return eraseMember(ctx.db, {
        organizationId: ctx.activeOrganization!.id,
        memberId,
        redactContent: false,
        onAfterErase: async (tx, result) => {
          await ctx.audit.record(tx, {
            action: "privacy.erased",
            target: { id: memberId, label: "themselves" },
            metadata: { accountErased: result.accountErased },
          });
        },
      });
    }),
});
