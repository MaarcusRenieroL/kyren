import { actorName, describeEvent } from "@kyren/audit";
import { and, count, desc, eq, gt, isNull, lt, sql } from "@kyren/db/drizzle";
import {
  activityEvents,
  docs,
  files,
  invitations,
  members,
  organizations,
  permissionOverrides,
  projects,
  roleAssignments,
  roles,
  tasks,
  teamMembers,
  teams,
  users,
} from "@kyren/db/schema";

import { visibleActivityCondition } from "../activity";
import { permissionProcedure, router } from "../trpc";

const procedure = (permission: string) =>
  permissionProcedure(permission, undefined, { module: "admin" });

const day = 864e5;

export const adminRouter = router({
  /** Setup progress, seat and storage totals, and the latest admin actions. */
  overview: procedure("admin.view").query(async ({ ctx }) => {
    const organizationId = ctx.activeOrganization.id;
    const one = async <T>(query: Promise<T[]>) => (await query)[0];

    const [organization, memberRow, teamRow, projectRow, invitationRow] =
      await Promise.all([
        one(
          ctx.db
            .select({ logo: organizations.logo })
            .from(organizations)
            .where(eq(organizations.id, organizationId)),
        ),
        one(
          ctx.db
            .select({ value: count() })
            .from(members)
            .where(eq(members.organizationId, organizationId)),
        ),
        one(
          ctx.db
            .select({ value: count() })
            .from(teams)
            .where(
              and(
                eq(teams.organizationId, organizationId),
                isNull(teams.archivedAt),
              ),
            ),
        ),
        one(
          ctx.db
            .select({ value: count() })
            .from(projects)
            .where(
              and(
                eq(projects.organizationId, organizationId),
                isNull(projects.deletedAt),
              ),
            ),
        ),
        one(
          ctx.db
            .select({ value: count() })
            .from(invitations)
            .where(
              and(
                eq(invitations.organizationId, organizationId),
                eq(invitations.status, "pending"),
              ),
            ),
        ),
      ]);

    const [[storage], canSeeAudit, visibleCondition] = await Promise.all([
      ctx.db
        .select({
          bytes: sql<number>`coalesce(sum(${files.size}), 0)::bigint`.mapWith(
            Number,
          ),
          files: count(),
        })
        .from(files)
        .where(
          and(
            eq(files.organizationId, organizationId),
            isNull(files.deletedAt),
          ),
        ),
      ctx.permissions.can("audit_logs.view"),
      ctx
        .enabledModules()
        .then((enabled) => visibleActivityCondition(ctx.permissions, enabled)),
    ]);

    const recent = await ctx.db
      .select({ event: activityEvents, name: users.name, email: users.email })
      .from(activityEvents)
      .leftJoin(users, eq(users.id, activityEvents.actorUserId))
      .where(
        and(
          eq(activityEvents.organizationId, organizationId),
          canSeeAudit
            ? undefined
            : and(eq(activityEvents.auditOnly, false), visibleCondition),
        ),
      )
      .orderBy(desc(activityEvents.createdAt))
      .limit(8);

    const memberCount = memberRow?.value ?? 0;
    const teamCount = teamRow?.value ?? 0;
    const projectCount = projectRow?.value ?? 0;
    const pendingInvites = invitationRow?.value ?? 0;

    return {
      members: memberCount,
      pendingInvites,
      teams: teamCount,
      projects: projectCount,
      storageBytes: storage?.bytes ?? 0,
      fileCount: storage?.files ?? 0,
      setup: [
        {
          id: "logo",
          label: "Add an organization logo",
          done: Boolean(organization?.logo),
          href: "/settings/organization/general",
        },
        {
          id: "people",
          label: "Invite your team",
          done: memberCount > 1 || pendingInvites > 0,
          href: "/settings/organization/invitations",
        },
        {
          id: "teams",
          label: "Create a team",
          done: teamCount > 0,
          href: "/settings/organization/teams",
        },
        {
          id: "projects",
          label: "Start a project",
          done: projectCount > 0,
          href: "/projects",
        },
      ],
      recent: recent.map(({ event, name, email }) => ({
        id: event.id,
        text: describeEvent(
          event,
          actorName(name || email ? { name, email } : null, event.actorUserId),
        ),
        at: event.createdAt.toISOString(),
      })),
    };
  }),

  /** What the organization stores and who adds the most. */
  usage: procedure("admin.view").query(async ({ ctx }) => {
    const organizationId = ctx.activeOrganization.id;

    const perUploader = await ctx.db
      .select({
        userId: users.id,
        name: users.name,
        bytes: sql<number>`coalesce(sum(${files.size}), 0)::bigint`.mapWith(
          Number,
        ),
        files: count(),
      })
      .from(files)
      .leftJoin(members, eq(members.id, files.uploadedByMemberId))
      .leftJoin(users, eq(users.id, members.userId))
      .where(
        and(eq(files.organizationId, organizationId), isNull(files.deletedAt)),
      )
      .groupBy(users.id, users.name)
      .orderBy(desc(sql`coalesce(sum(${files.size}), 0)`))
      .limit(10);

    const [taskRow] = await ctx.db
      .select({ value: count() })
      .from(tasks)
      .where(
        and(eq(tasks.organizationId, organizationId), isNull(tasks.deletedAt)),
      );
    const [docRow] = await ctx.db
      .select({ value: count() })
      .from(docs)
      .where(
        and(eq(docs.organizationId, organizationId), isNull(docs.deletedAt)),
      );

    return {
      tasks: taskRow?.value ?? 0,
      docs: docRow?.value ?? 0,
      uploaders: perUploader.map((row) => ({
        userId: row.userId ?? "former",
        name: row.name ?? "Former member",
        bytes: row.bytes,
        files: row.files,
      })),
    };
  }),

  /** Who holds the keys, which invitations linger, and recent failed sign-ins. */
  security: procedure("admin.view").query(async ({ ctx }) => {
    const organizationId = ctx.activeOrganization.id;

    const [allMembers, orgRoles, assignments, memberships, overrides] =
      await Promise.all([
        ctx.db
          .select({
            id: members.id,
            userId: members.userId,
            name: users.name,
            email: users.email,
            role: members.role,
            emailVerified: users.emailVerified,
          })
          .from(members)
          .innerJoin(users, eq(users.id, members.userId))
          .where(eq(members.organizationId, organizationId))
          .limit(500),
        ctx.db
          .select({
            id: roles.id,
            permissions: roles.permissions,
          })
          .from(roles)
          .where(eq(roles.organizationId, organizationId))
          .limit(500),
        ctx.db
          .select({
            roleId: roleAssignments.roleId,
            principalType: roleAssignments.principalType,
            principalId: roleAssignments.principalId,
          })
          .from(roleAssignments)
          .where(eq(roleAssignments.organizationId, organizationId))
          .limit(500),
        ctx.db
          .select({
            memberId: teamMembers.memberId,
            teamId: teamMembers.teamId,
          })
          .from(teamMembers)
          .innerJoin(teams, eq(teams.id, teamMembers.teamId))
          .where(
            and(
              eq(teams.organizationId, organizationId),
              isNull(teams.archivedAt),
            ),
          )
          .limit(500),
        ctx.db
          .select({
            userId: permissionOverrides.userId,
            permission: permissionOverrides.permission,
            effect: permissionOverrides.effect,
          })
          .from(permissionOverrides)
          .where(eq(permissionOverrides.organizationId, organizationId))
          .limit(500),
      ]);

    const adminRolePermsById = new Map<string, string[]>();
    for (const r of orgRoles) {
      const adminPerms = r.permissions.filter((p) => p.startsWith("admin."));
      if (adminPerms.length > 0) {
        adminRolePermsById.set(r.id, adminPerms);
      }
    }

    const teamsByMember = new Map<string, Set<string>>();
    for (const tm of memberships) {
      let set = teamsByMember.get(tm.memberId);
      if (!set) {
        set = new Set();
        teamsByMember.set(tm.memberId, set);
      }
      set.add(tm.teamId);
    }

    const userAdminRoleIds = new Map<string, Set<string>>();
    const teamAdminRoleIds = new Map<string, Set<string>>();
    for (const a of assignments) {
      if (!adminRolePermsById.has(a.roleId)) continue;
      const target =
        a.principalType === "user"
          ? userAdminRoleIds
          : a.principalType === "team"
            ? teamAdminRoleIds
            : null;
      if (!target) continue;
      let set = target.get(a.principalId);
      if (!set) {
        set = new Set();
        target.set(a.principalId, set);
      }
      set.add(a.roleId);
    }

    const userOverrides = new Map<
      string,
      { allows: Set<string>; denies: Set<string> }
    >();
    for (const o of overrides) {
      if (!o.permission.startsWith("admin.")) continue;
      let entry = userOverrides.get(o.userId);
      if (!entry) {
        entry = { allows: new Set(), denies: new Set() };
        userOverrides.set(o.userId, entry);
      }
      if (o.effect === "allow") entry.allows.add(o.permission);
      else if (o.effect === "deny") entry.denies.add(o.permission);
    }

    const privileged = allMembers.filter((m) => {
      const baseRoles = m.role
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean);
      if (baseRoles.includes("owner") || baseRoles.includes("admin")) {
        return true;
      }

      const ov = userOverrides.get(m.userId);
      if (ov) {
        for (const perm of ov.allows) {
          if (!ov.denies.has(perm)) return true;
        }
      }

      const checkRole = (roleId: string) => {
        const perms = adminRolePermsById.get(roleId);
        if (!perms) return false;
        return perms.some((perm) => !ov?.denies.has(perm));
      };

      const directRoles = userAdminRoleIds.get(m.userId);
      if (directRoles) {
        for (const roleId of directRoles) {
          if (checkRole(roleId)) return true;
        }
      }

      const memberTeams = teamsByMember.get(m.id);
      if (memberTeams) {
        for (const teamId of memberTeams) {
          const teamRoles = teamAdminRoleIds.get(teamId);
          if (teamRoles) {
            for (const roleId of teamRoles) {
              if (checkRole(roleId)) return true;
            }
          }
        }
      }

      return false;
    });

    const [stale, [failed], [policy], [coverage]] = await Promise.all([
      ctx.db
        .select({
          id: invitations.id,
          email: invitations.email,
          role: invitations.role,
          createdAt: invitations.createdAt,
        })
        .from(invitations)
        .where(
          and(
            eq(invitations.organizationId, organizationId),
            eq(invitations.status, "pending"),
            lt(invitations.createdAt, new Date(Date.now() - 7 * day)),
          ),
        )
        .orderBy(invitations.createdAt)
        .limit(500),
      ctx.db
        .select({ value: count() })
        .from(activityEvents)
        .where(
          and(
            eq(activityEvents.organizationId, organizationId),
            eq(activityEvents.action, "auth.sign_in_failed"),
            gt(activityEvents.createdAt, new Date(Date.now() - 7 * day)),
          ),
        ),
      ctx.db
        .select({
          required: organizations.requireTwoFactor,
          aiEnabled: organizations.aiEnabled,
        })
        .from(organizations)
        .where(eq(organizations.id, organizationId)),
      ctx.db
        .select({
          total: count(),
          withTwoFactor:
            sql<number>`count(*) filter (where ${users.twoFactorEnabled})`.mapWith(
              Number,
            ),
        })
        .from(members)
        .innerJoin(users, eq(users.id, members.userId))
        .where(eq(members.organizationId, organizationId)),
    ]);

    return {
      requireTwoFactor: policy?.required ?? false,
      aiEnabled: policy?.aiEnabled ?? false,
      memberCount: coverage?.total ?? 0,
      withTwoFactor: coverage?.withTwoFactor ?? 0,
      privileged: privileged.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        verified: Boolean(row.emailVerified),
      })),
      staleInvitations: stale.map((row) => ({
        id: row.id,
        email: row.email,
        role: row.role,
        createdAt: row.createdAt.toISOString(),
      })),
      failedSignIns: failed?.value ?? 0,
    };
  }),
});
