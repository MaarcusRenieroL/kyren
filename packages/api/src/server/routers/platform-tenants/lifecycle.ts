import { TRPCError } from "@trpc/server";
import {
  and,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  isNull,
  or,
  sql,
  sum,
} from "@kyren/db/drizzle";
import {
  activityEvents,
  files,
  invitations,
  members,
  organizationModules,
  organizations,
  platformAuditEvents,
  projects,
  tasks,
  users,
} from "@kyren/db/schema";
import type { db as Database } from "@kyren/db";
import { z } from "zod";

import { recordPlatformAudit } from "../../platform-audit";
import { forgetOrganizationStatus } from "../../platform-policy";
import { platformProcedure, router } from "../../trpc";

/** How long a deleted organization can still be brought back. */
export const DELETION_GRACE_DAYS = 14;
export const DELETION_REASON = "Scheduled for deletion";

const idInput = z.object({ id: z.string().uuid() });
const reasonText = z.string().trim().min(3).max(300);
const flagName = z.string().regex(/^[a-z][a-z0-9_.-]{0,39}$/);

// Tables that hold secrets stay out of an export.
const exportSkips =
  /api_?key|webhook|secret|token|session|account|verification/i;

// So do secret columns in ordinary tables: the links behind an inbox, an
// intake form or a customer portal work for whoever holds them.
const secretColumn = /token|secret|password|hash|storagekey/i;
const maxExportRowsPerTable = 10_000;

function withoutSecrets(rows: unknown, table: string) {
  return Array.isArray(rows)
    ? rows.map((row) =>
        Object.fromEntries(
          Object.entries(row as Record<string, unknown>).filter(
            ([column]) =>
              !secretColumn.test(column) &&
              !(table === "invitation" && column === "id"),
          ),
        ),
      )
    : [];
}

async function findOrganization(db: typeof Database, id: string) {
  const [organization] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, id))
    .limit(1);

  if (!organization) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "No such organization.",
    });
  }

  return organization;
}

export const platformTenantsLifecycleProcedures = {
  setFlags: platformProcedure
    .input(
      idInput.extend({
        flags: z
          .record(flagName, z.boolean())
          .refine(
            (flags) => Object.keys(flags).length <= 50,
            "At most 50 flags.",
          ),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organization = await findOrganization(ctx.db, input.id);

      await ctx.db
        .update(organizations)
        .set({ featureFlags: input.flags })
        .where(eq(organizations.id, input.id));
      await recordPlatformAudit(ctx, {
        action: "tenant.flags_changed",
        organizationId: input.id,
        targetType: "organization",
        targetId: input.id,
        label: organization.name,
        detail: { before: organization.featureFlags, after: input.flags },
      });

      return { id: input.id };
    }),

  setLimits: platformProcedure
    .input(
      idInput.extend({
        members: z.number().int().min(1).max(1_000_000).nullable(),
        storageMb: z.number().int().min(1).max(100_000_000).nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organization = await findOrganization(ctx.db, input.id);
      const limits = {
        ...(input.members === null ? {} : { members: input.members }),
        ...(input.storageMb === null ? {} : { storageMb: input.storageMb }),
      };

      await ctx.db
        .update(organizations)
        .set({ limits })
        .where(eq(organizations.id, input.id));
      await recordPlatformAudit(ctx, {
        action: "tenant.limits_changed",
        organizationId: input.id,
        targetType: "organization",
        targetId: input.id,
        label: organization.name,
        detail: { before: organization.limits, after: limits },
      });

      return { id: input.id };
    }),

  /** Everything the organization holds, as one JSON document, minus secrets. */
  export: platformProcedure
    .input(idInput.extend({ reason: reasonText }))
    .mutation(async ({ ctx, input }) => {
      const organization = await findOrganization(ctx.db, input.id);
      const tables = (await ctx.db.execute(
        sql`select table_name from information_schema.columns
            where table_schema = 'public' and column_name = 'organizationId'
            order by table_name`,
      )) as unknown as { rows: { table_name: string }[] };
      const data: Record<string, unknown> = {};

      for (const { table_name: table } of tables.rows) {
        if (exportSkips.test(table)) continue;

        const result = (await ctx.db.execute(
          sql`select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) as rows
              from (
                select * from ${sql.identifier(table)}
                where "organizationId" = ${input.id}
                limit ${maxExportRowsPerTable}
              ) t`,
        )) as unknown as { rows: { rows: unknown }[] };

        data[table] = withoutSecrets(result.rows[0]?.rows, table);
      }

      const people = await ctx.db
        .select({ name: users.name, email: users.email, role: members.role })
        .from(members)
        .innerJoin(users, eq(users.id, members.userId))
        .where(eq(members.organizationId, input.id));

      await recordPlatformAudit(ctx, {
        action: "tenant.exported",
        organizationId: input.id,
        targetType: "organization",
        targetId: input.id,
        label: organization.name,
        detail: { reason: input.reason, tables: Object.keys(data).length },
      });

      return {
        exportedAt: new Date().toISOString(),
        organization: {
          id: organization.id,
          name: organization.name,
          slug: organization.slug,
          createdAt: organization.createdAt,
        },
        people,
        data,
      };
    }),

  /** Suspends the organization and schedules its data for deletion after a grace period. */
  requestDeletion: platformProcedure
    .input(idInput.extend({ confirmSlug: z.string().trim().min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      const organization = await findOrganization(ctx.db, input.id);

      if (organization.deletionScheduledFor) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Deletion is already scheduled for this organization.",
        });
      }

      if (input.confirmSlug !== organization.slug) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Type the organization's slug to confirm.",
        });
      }

      const scheduledFor = new Date(
        Date.now() + DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000,
      );

      await ctx.db
        .update(organizations)
        .set({
          deletionScheduledFor: scheduledFor,
          suspendedAt: organization.suspendedAt ?? new Date(),
          suspendedReason: DELETION_REASON,
        })
        .where(eq(organizations.id, input.id));
      forgetOrganizationStatus(input.id);
      await recordPlatformAudit(ctx, {
        action: "tenant.deletion_requested",
        organizationId: input.id,
        targetType: "organization",
        targetId: input.id,
        label: organization.name,
        detail: { scheduledFor: scheduledFor.toISOString() },
      });

      return { id: input.id, scheduledFor };
    }),

  cancelDeletion: platformProcedure
    .input(idInput)
    .mutation(async ({ ctx, input }) => {
      const organization = await findOrganization(ctx.db, input.id);

      if (!organization.deletionScheduledFor) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No deletion is scheduled.",
        });
      }

      await ctx.db
        .update(organizations)
        .set({
          deletionScheduledFor: null,
          suspendedAt: null,
          suspendedReason: null,
        })
        .where(eq(organizations.id, input.id));
      forgetOrganizationStatus(input.id);
      await recordPlatformAudit(ctx, {
        action: "tenant.deletion_canceled",
        organizationId: input.id,
        targetType: "organization",
        targetId: input.id,
        label: organization.name,
      });

      return { id: input.id };
    }),
};
