import { TRPCError } from "@trpc/server";
import {
  and,
  count,
  desc,
  eq,
  gt,
  ilike,
  isNull,
  lte,
  or,
  sql,
} from "@kyren/db/drizzle";
import {
  emailSuppressions,
  files,
  jobs,
  members,
  organizations,
  platformAnnouncements,
  platformAuditEvents,
  platformIpAllowlist,
  platformSettings,
  sessions,
  users,
} from "@kyren/db/schema";
import { z } from "zod";

import { clientIp } from "../../client-ip";
import { isValidCidr } from "../../ip-policy";
import { recordPlatformAudit } from "../../platform-audit";
import {
  forgetMaintenance,
  forgetPlatformIpPolicy,
  maintenanceState,
} from "../../platform-policy";
import { ipMatches } from "../../ip-policy";
import { platformProcedure, router } from "../../trpc";

const idInput = z.object({ id: z.string().uuid() });

export const platformHealthRouter = router({
  overview: platformProcedure.query(async ({ ctx }) => {
    const started = Date.now();

    await ctx.db.execute(sql`select 1`);

    const databaseMs = Date.now() - started;
    const byKind = await ctx.db
      .select({
        kind: jobs.kind,
        status: jobs.status,
        total: count(),
        oldest: sql<Date | null>`min(${jobs.runAt})`,
      })
      .from(jobs)
      .groupBy(jobs.kind, jobs.status)
      .orderBy(jobs.kind);
    const [deadTotalRow] = await ctx.db
      .select({ total: count() })
      .from(jobs)
      .where(eq(jobs.status, "dead"));
    const dead = await ctx.db
      .select()
      .from(jobs)
      .where(eq(jobs.status, "dead"))
      .orderBy(desc(jobs.createdAt))
      .limit(50);
    const [tenants] = await ctx.db
      .select({
        total: count(),
        suspended: sql<number>`count(${organizations.suspendedAt})::int`,
      })
      .from(organizations);
    const [people] = await ctx.db.select({ total: count() }).from(users);

    return {
      databaseMs,
      jobs: byKind,
      deadTotal: deadTotalRow?.total ?? 0,
      dead: dead.map((job) => ({
        id: job.id,
        kind: job.kind,
        attempts: job.attempts,
        lastError: job.lastError,
        createdAt: job.createdAt,
      })),
      tenants: tenants?.total ?? 0,
      suspendedTenants: tenants?.suspended ?? 0,
      users: people?.total ?? 0,
    };
  }),

  executiveSummary: platformProcedure.query(async ({ ctx }) => {
    const started = Date.now();
    await ctx.db.execute(sql`select 1`);
    const databaseMs = Date.now() - started;

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      [orgStats],
      [userStats],
      [sessionStats],
      [fileStats],
      [jobStats],
      topOrgs,
      recentEvents,
      maintenance,
    ] = await Promise.all([
      ctx.db
        .select({
          total: count(),
          suspended: sql<number>`count(${organizations.suspendedAt})::int`,
        })
        .from(organizations),
      ctx.db
        .select({
          total: count(),
          recent7d: sql<number>`count(*) filter (where ${users.createdAt} >= ${sevenDaysAgo})::int`,
        })
        .from(users),
      ctx.db
        .select({
          active24h: sql<number>`count(distinct ${sessions.userId})::int`,
        })
        .from(sessions)
        .where(gt(sessions.updatedAt, oneDayAgo)),
      ctx.db
        .select({
          count: count(),
          bytes: sql<number>`coalesce(sum(${files.size}), 0)::bigint`,
        })
        .from(files)
        .where(isNull(files.deletedAt)),
      ctx.db
        .select({
          pending: sql<number>`count(*) filter (where ${jobs.status} = 'pending')::int`,
          dead: sql<number>`count(*) filter (where ${jobs.status} = 'dead')::int`,
        })
        .from(jobs),
      ctx.db
        .select({
          id: organizations.id,
          name: organizations.name,
          slug: organizations.slug,
          membersCount: sql<number>`(select count(*)::int from ${members} where ${members.organizationId} = ${organizations.id})`,
          storageBytes: sql<number>`(select coalesce(sum(${files.size}), 0)::bigint from ${files} where ${files.organizationId} = ${organizations.id} and ${files.deletedAt} is null)`,
        })
        .from(organizations)
        .orderBy(
          desc(
            sql`(select coalesce(sum(${files.size}), 0) from ${files} where ${files.organizationId} = ${organizations.id} and ${files.deletedAt} is null)`,
          ),
        )
        .limit(5),
      ctx.db
        .select({
          id: platformAuditEvents.id,
          action: platformAuditEvents.action,
          actorEmail: platformAuditEvents.actorEmail,
          label: platformAuditEvents.label,
          createdAt: platformAuditEvents.createdAt,
        })
        .from(platformAuditEvents)
        .orderBy(desc(platformAuditEvents.createdAt))
        .limit(10),
      maintenanceState(ctx.db),
    ]);

    const totalOrgs = orgStats?.total ?? 0;
    const suspendedOrgs = orgStats?.suspended ?? 0;

    return {
      growth: {
        totalOrgs,
        activeOrgs: totalOrgs - suspendedOrgs,
        suspendedOrgs,
        totalUsers: userStats?.total ?? 0,
        signups7d: userStats?.recent7d ?? 0,
        activeUsers24h: sessionStats?.active24h ?? 0,
      },
      resources: {
        totalFiles: fileStats?.count ?? 0,
        totalStorageBytes: Number(fileStats?.bytes ?? 0),
        topOrgs: topOrgs.map((org) => ({
          ...org,
          storageBytes: Number(org.storageBytes ?? 0),
        })),
      },
      health: {
        databaseMs,
        pendingJobs: jobStats?.pending ?? 0,
        deadJobs: jobStats?.dead ?? 0,
        maintenanceEnabled: maintenance.enabled,
      },
      recentEvents,
    };
  }),

  retryJob: platformProcedure
    .input(idInput)
    .mutation(async ({ ctx, input }) => {
      const [job] = await ctx.db
        .update(jobs)
        .set({ status: "pending", attempts: 0, runAt: new Date() })
        .where(and(eq(jobs.id, input.id), eq(jobs.status, "dead")))
        .returning({ id: jobs.id, kind: jobs.kind });

      if (!job) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "No such failed job.",
        });
      }

      await recordPlatformAudit(ctx, {
        action: "job.retried",
        targetType: "job",
        targetId: job.id,
        label: job.kind,
      });

      return job;
    }),

  discardJob: platformProcedure
    .input(idInput)
    .mutation(async ({ ctx, input }) => {
      const [job] = await ctx.db
        .delete(jobs)
        .where(and(eq(jobs.id, input.id), eq(jobs.status, "dead")))
        .returning({ id: jobs.id, kind: jobs.kind });

      if (!job) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "No such failed job.",
        });
      }

      await recordPlatformAudit(ctx, {
        action: "job.discarded",
        targetType: "job",
        targetId: job.id,
        label: job.kind,
      });

      return job;
    }),
});

export const platformAuditRouter = router({
  list: platformProcedure
    .input(
      z.object({
        organizationId: z.string().uuid().optional(),
        search: z.string().trim().max(100).optional(),
        page: z.number().int().min(1).max(10_000).default(1),
      }),
    )
    .query(async ({ ctx, input }) => {
      const pageSize = 50;
      const term = input.search?.replace(/[%_\\]/g, "\\$&");
      const where = and(
        input.organizationId
          ? eq(platformAuditEvents.organizationId, input.organizationId)
          : undefined,
        term
          ? or(
              ilike(platformAuditEvents.action, `%${term}%`),
              ilike(platformAuditEvents.actorEmail, `%${term}%`),
              ilike(platformAuditEvents.label, `%${term}%`),
            )
          : undefined,
      );
      const [rows, total] = await Promise.all([
        ctx.db
          .select()
          .from(platformAuditEvents)
          .where(where)
          .orderBy(desc(platformAuditEvents.createdAt))
          .limit(pageSize)
          .offset((input.page - 1) * pageSize),
        ctx.db
          .select({ value: count() })
          .from(platformAuditEvents)
          .where(where),
      ]);

      return { rows, total: total[0]?.value ?? 0, page: input.page, pageSize };
    }),
});

export const platformEmailRouter = router({
  list: platformProcedure
    .input(
      z
        .object({
          search: z.string().trim().max(120).optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const term = input?.search?.replace(/[%_\\]/g, "\\$&");
      const rows = await ctx.db
        .select()
        .from(emailSuppressions)
        .where(term ? ilike(emailSuppressions.email, `%${term}%`) : undefined)
        .orderBy(desc(emailSuppressions.createdAt))
        .limit(100);

      return rows;
    }),

  remove: platformProcedure
    .input(z.object({ email: z.string().email() }))
    .mutation(async ({ ctx, input }) => {
      const address = input.email.toLowerCase();

      await ctx.db
        .delete(emailSuppressions)
        .where(eq(emailSuppressions.email, address));
      await recordPlatformAudit(ctx, {
        action: "platform.email_suppression_removed",
        targetType: "email",
        label: address,
      });

      return { email: address };
    }),
});
