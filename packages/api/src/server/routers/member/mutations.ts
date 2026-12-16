import { TRPCError } from "@trpc/server";
import { auth } from "@kyren/auth";
import { and, asc, desc, eq, gte, lte, sql } from "@kyren/db/drizzle";
import {
  activityEvents,
  employees,
  leaveRequests,
  members,
  roles,
  users,
} from "@kyren/db/schema";
import { z } from "zod";

import { assertHoldsAll } from "../../access";
import { awayUntilByMember } from "../../away";
import { callAuth } from "../../auth-calls";
import { invalidatePermissionCache } from "../../permissions";
import {
  permissionProcedure,
  router,
  type OrganizationContext,
} from "../../trpc";
import { isoDate } from "../../zod-common";

const memberIdSchema = z.object({ memberId: z.string().uuid() });

async function loadTargetMember(
  ctx: {
    db: typeof import("@kyren/db").db;
    activeOrganization: { id: string };
  },
  memberId: string,
) {
  const [target] = await ctx.db
    .select({ id: members.id, userId: members.userId, role: members.role })
    .from(members)
    .where(
      and(
        eq(members.id, memberId),
        eq(members.organizationId, ctx.activeOrganization.id),
      ),
    )
    .limit(1);

  if (!target) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Member not found." });
  }

  return target;
}

async function userLabel(
  ctx: { db: typeof import("@kyren/db").db },
  userId: string,
) {
  const [row] = await ctx.db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return row ? row.name || row.email : null;
}

const isOwner = (role: string) =>
  role
    .split(",")
    .map((part) => part.trim())
    .includes("owner");

/** When the target is an admin, only an owner may act on them. */
async function assertOwnerForAdmin(
  ctx: OrganizationContext,
  targetRole: string,
  message: string,
) {
  const isAdmin = targetRole
    .split(",")
    .map((part) => part.trim())
    .includes("admin");

  if (!isAdmin) return;

  const caller = await ctx.permissions.snapshot();

  if (!caller.baseRole || !isOwner(caller.baseRole)) {
    throw new TRPCError({ code: "FORBIDDEN", message });
  }
}

export const memberMutationsProcedures = {
  updateRole: permissionProcedure("members.role.update", undefined, {
    audit: ["member.role_updated"],
  })
    .input(memberIdSchema.extend({ role: z.enum(["admin", "member"]) }))
    .mutation(async ({ ctx, input }) => {
      const { db, user, activeOrganization } = ctx;
      const target = await loadTargetMember(ctx, input.memberId);

      if (isOwner(target.role)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            "An owner's role can only change through an ownership transfer.",
        });
      }

      if (target.userId === user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You cannot change your own role.",
        });
      }

      // Admins don't demote or promote each other; an owner does.
      await assertOwnerForAdmin(
        ctx,
        target.role,
        "Only an owner can change another admin's role.",
      );

      // Promoting someone to a role is giving them everything it grants.
      const [role] = await db
        .select({ permissions: roles.permissions })
        .from(roles)
        .where(
          and(
            eq(roles.organizationId, activeOrganization.id),
            eq(roles.systemKey, input.role),
          ),
        )
        .limit(1);

      await assertHoldsAll(ctx.permissions, role?.permissions ?? []);

      await callAuth(() =>
        auth.api.updateMemberRole({
          headers: ctx.headers,
          body: {
            memberId: target.id,
            role: input.role,
            organizationId: activeOrganization.id,
          },
        }),
      );

      await ctx.audit.record(db, {
        action: "member.role_updated",
        target: { id: target.id, label: await userLabel(ctx, target.userId) },
        changes: [{ field: "role", from: target.role, to: input.role }],
        metadata: {
          userId: target.userId,
          before: { role: target.role },
          after: { role: input.role },
        },
      });

      await invalidatePermissionCache(activeOrganization.id, target.userId);

      return { memberId: target.id, role: input.role };
    }),

  remove: permissionProcedure("members.remove", undefined, {
    audit: ["member.removed"],
  })
    .input(memberIdSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, user, activeOrganization } = ctx;
      const target = await loadTargetMember(ctx, input.memberId);

      if (isOwner(target.role)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "An owner cannot be removed.",
        });
      }

      if (target.userId === user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Leave the organization instead of removing yourself.",
        });
      }

      // Admins don't remove each other either; an owner does.
      await assertOwnerForAdmin(
        ctx,
        target.role,
        "Only an owner can remove an admin.",
      );

      const label = await userLabel(ctx, target.userId);

      await callAuth(() =>
        auth.api.removeMember({
          headers: ctx.headers,
          body: {
            memberIdOrEmail: target.id,
            organizationId: activeOrganization.id,
          },
        }),
      );

      await ctx.audit.record(db, {
        action: "member.removed",
        target: { id: target.id, label },
        metadata: {
          userId: target.userId,
          before: { userId: target.userId, role: target.role },
        },
      });

      await invalidatePermissionCache(activeOrganization.id, target.userId);

      return { memberId: target.id };
    }),

  // Owner only: the target becomes an owner and the caller steps down to admin.
  transferOwnership: permissionProcedure("org.ownership.transfer", undefined, {
    audit: ["org.ownership_transferred"],
    fresh: true,
  })
    .input(memberIdSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, user, activeOrganization } = ctx;
      const target = await loadTargetMember(ctx, input.memberId);

      if (target.userId === user.id) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "You already own this organization.",
        });
      }

      const label = await userLabel(ctx, target.userId);

      await db.transaction(async (tx) => {
        // Step down first, and only while still the owner: a second transfer
        // submitted at the same moment finds nothing to demote and stops.
        const stepped = await tx
          .update(members)
          .set({ role: "admin" })
          .where(
            and(
              eq(members.userId, user.id),
              eq(members.organizationId, activeOrganization.id),
              sql`'owner' = any(string_to_array(replace(${members.role}, ' ', ''), ','))`,
            ),
          )
          .returning({ id: members.id });

        if (!stepped.length) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Ownership has already been transferred.",
          });
        }

        await tx
          .update(members)
          .set({ role: "owner" })
          .where(eq(members.id, target.id));

        await ctx.audit.record(tx, {
          action: "org.ownership_transferred",
          target: { id: target.id, label },
          metadata: {
            userId: target.userId,
            before: { ownerUserId: user.id },
            after: { ownerUserId: target.userId },
          },
        });
      });

      await invalidatePermissionCache(activeOrganization.id, target.userId);

      await invalidatePermissionCache(activeOrganization.id);

      return { memberId: target.id };
    }),
};
