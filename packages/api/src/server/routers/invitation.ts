import { TRPCError } from "@trpc/server";
import { auth } from "@kyren/auth";
import { and, count, desc, eq } from "@kyren/db/drizzle";
import { invitations, members, roles, users } from "@kyren/db/schema";
import { z } from "zod";

import { assertHoldsAll } from "../access";
import { callAuth } from "../auth-calls";
import { organizationLimits } from "../platform-policy";
import { enforceRateLimit } from "../rate-limit";
import { permissionProcedure, router, type OrganizationContext } from "../trpc";

const invitationIdSchema = z.object({ invitationId: z.string().uuid() });

/** Inviting someone as admin hands them everything admins can do. */
async function assertMayGrantRole(ctx: OrganizationContext, roleKey: string) {
  const [role] = await ctx.db
    .select({ permissions: roles.permissions })
    .from(roles)
    .where(
      and(
        eq(roles.organizationId, ctx.activeOrganization.id),
        eq(roles.systemKey, roleKey),
      ),
    )
    .limit(1);

  await assertHoldsAll(ctx.permissions, role?.permissions ?? []);
}

const HOUR = 60 * 60 * 1000;

/**
 * Invitations send email, so they are capped: per organization (a hijacked
 * admin can't spam the world) and per address across every organization (no
 * one's inbox can be flooded with invites).
 */
async function limitInvitationEmail(ctx: OrganizationContext, email: string) {
  await enforceRateLimit(ctx.db, `invite:org:${ctx.activeOrganization.id}`, {
    max: 100,
    windowMs: HOUR,
  });
  await enforceRateLimit(ctx.db, `invite:to:${email.toLowerCase()}`, {
    max: 3,
    windowMs: 24 * HOUR,
  });
}

/** A seat ceiling set by a platform operator counts members and open invitations. */
async function assertSeatLimit(
  db: OrganizationContext["db"],
  organizationId: string,
  includeNewInvite: boolean,
) {
  const { members: seats } = await organizationLimits(db, organizationId);

  if (!seats) return;

  const [joined] = await db
    .select({ value: count() })
    .from(members)
    .where(eq(members.organizationId, organizationId));
  const [waiting] = await db
    .select({ value: count() })
    .from(invitations)
    .where(
      and(
        eq(invitations.organizationId, organizationId),
        eq(invitations.status, "pending"),
      ),
    );

  const total = (joined?.value ?? 0) + (waiting?.value ?? 0);

  if (includeNewInvite ? total >= seats : total > seats) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `Your plan allows ${seats} members. Contact support to add more.`,
    });
  }
}

export const invitationRouter = router({
  list: permissionProcedure("invitations.view").query(async ({ ctx }) => {
    return ctx.db
      .select({
        id: invitations.id,
        email: invitations.email,
        role: invitations.role,
        status: invitations.status,
        expiresAt: invitations.expiresAt,
        createdAt: invitations.createdAt,
        inviterName: users.name,
      })
      .from(invitations)
      .leftJoin(users, eq(users.id, invitations.inviterId))
      .where(eq(invitations.organizationId, ctx.activeOrganization.id))
      .orderBy(desc(invitations.createdAt));
  }),

  invite: permissionProcedure("members.invite", undefined, {
    audit: ["invitation.sent"],
  })
    .input(
      z.object({
        email: z.string().trim().email(),
        role: z.enum(["admin", "member"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db, user, activeOrganization } = ctx;

      await assertMayGrantRole(ctx, input.role);
      await limitInvitationEmail(ctx, input.email);
      await assertSeatLimit(db, activeOrganization.id, true);

      const invitation = await callAuth(() =>
        auth.api.createInvitation({
          headers: ctx.headers,
          body: {
            email: input.email,
            role: input.role,
            organizationId: activeOrganization.id,
          },
        }),
      );

      await ctx.audit.record(db, {
        action: "invitation.sent",
        target: { id: invitation.id, label: input.email },
        metadata: { role: input.role },
      });

      return invitation;
    }),

  resend: permissionProcedure("invitations.resend", undefined, {
    audit: ["invitation.resent"],
  })
    .input(invitationIdSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      const [invitation] = await db
        .select()
        .from(invitations)
        .where(
          and(
            eq(invitations.id, input.invitationId),
            eq(invitations.organizationId, activeOrganization.id),
          ),
        )
        .limit(1);

      if (!invitation) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Invitation not found.",
        });
      }

      // Only an invitation still waiting can go out again; an answered or
      // canceled one would be brought back to life.
      if (invitation.status !== "pending") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "This invitation was already answered or canceled. Send a new one instead.",
        });
      }

      if (invitation.expiresAt && invitation.expiresAt.getTime() < Date.now()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This invitation has expired. Send a new one instead.",
        });
      }

      await limitInvitationEmail(ctx, invitation.email);

      // Resending hands out the role again, so the same rule as inviting.
      await assertMayGrantRole(ctx, invitation.role);
      await assertSeatLimit(db, activeOrganization.id, false);

      const resent = await callAuth(() =>
        auth.api.createInvitation({
          headers: ctx.headers,
          body: {
            email: invitation.email,
            role: invitation.role as "admin" | "member",
            organizationId: activeOrganization.id,
            resend: true,
          },
        }),
      );

      await ctx.audit.record(db, {
        action: "invitation.resent",
        target: { id: invitation.id, label: invitation.email },
        metadata: { role: invitation.role },
      });

      return resent;
    }),

  cancel: permissionProcedure("invitations.cancel", undefined, {
    audit: ["invitation.cancelled"],
  })
    .input(invitationIdSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, user, activeOrganization } = ctx;
      const [invitation] = await db
        .select({ id: invitations.id, email: invitations.email })
        .from(invitations)
        .where(
          and(
            eq(invitations.id, input.invitationId),
            eq(invitations.organizationId, activeOrganization.id),
          ),
        )
        .limit(1);

      if (!invitation) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Invitation not found.",
        });
      }

      await callAuth(() =>
        auth.api.cancelInvitation({
          headers: ctx.headers,
          body: { invitationId: invitation.id },
        }),
      );

      await ctx.audit.record(db, {
        action: "invitation.cancelled",
        target: { id: invitation.id, label: invitation.email },
      });

      return { invitationId: invitation.id };
    }),
});
