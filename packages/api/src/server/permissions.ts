import { ensureSystemRoles } from "@kyren/auth";
import type { db as database } from "@kyren/db";
import { and, eq, isNull } from "@kyren/db/drizzle";
import {
  members,
  permissionOverrides,
  projects,
  roleAssignments,
  roles,
  teamMembers,
} from "@kyren/db/schema";
import {
  can as engineCan,
  check as engineCheck,
  reachablePermissions,
  type BaseRole,
  type Decision,
  type PermissionSnapshot,
  type ProjectAccessInfo,
  type ResourceContext,
} from "@kyren/permissions";

import { cacheDel, cacheDelPrefix, cacheGet, cacheSet } from "./redis";

const SNAPSHOT_TTL_SECONDS = 30;

function snapshotCacheKey(organizationId: string, userId: string): string {
  return `perm:snap:${organizationId}:${userId}`;
}

/** Invalidates cached permission snapshots for one user or an entire organization. */
export async function invalidatePermissionCache(
  organizationId: string,
  userId?: string,
): Promise<void> {
  if (userId) {
    await cacheDel(snapshotCacheKey(organizationId, userId));

    return;
  }

  await cacheDelPrefix(`perm:snap:${organizationId}:`);
}

type Database = typeof database;

function toBaseRole(value: string | null | undefined): BaseRole | null {
  if (!value) {
    return null;
  }

  const parts = value.split(",").map((part) => part.trim());

  if (parts.includes("owner")) return "owner";
  if (parts.includes("admin")) return "admin";

  return "member";
}

/** Reads everything the engine needs about one user in one organization. */
export async function loadPermissionSnapshot(
  db: Database,
  organizationId: string,
  userId: string,
): Promise<PermissionSnapshot> {
  const cacheKey = snapshotCacheKey(organizationId, userId);
  const cached = await cacheGet<PermissionSnapshot>(cacheKey);

  if (cached) {
    return cached;
  }

  const [member] = await db
    .select({ id: members.id, role: members.role })
    .from(members)
    .where(
      and(
        eq(members.organizationId, organizationId),
        eq(members.userId, userId),
      ),
    )
    .limit(1);

  if (member) {
    await ensureSystemRoles(db, organizationId);
  }

  const [teamRows, roleRows, assignmentRows, overrideRows] = await Promise.all([
    member
      ? db
          .select({ teamId: teamMembers.teamId })
          .from(teamMembers)
          .where(eq(teamMembers.memberId, member.id))
      : Promise.resolve([]),
    db.select().from(roles).where(eq(roles.organizationId, organizationId)),
    db
      .select()
      .from(roleAssignments)
      .where(eq(roleAssignments.organizationId, organizationId)),
    db
      .select()
      .from(permissionOverrides)
      .where(
        and(
          eq(permissionOverrides.organizationId, organizationId),
          eq(permissionOverrides.userId, userId),
        ),
      ),
  ]);

  const teamIds = teamRows.map((row) => row.teamId);

  const snapshot: PermissionSnapshot = {
    organizationId,
    userId,
    baseRole: toBaseRole(member?.role),
    roles: roleRows.map((role) => ({
      id: role.id,
      name: role.name,
      scope: role.scope,
      systemKey: role.systemKey,
      permissions: role.permissions,
    })),
    assignments: assignmentRows
      .filter(
        (assignment) =>
          (assignment.principalType === "user" &&
            assignment.principalId === userId) ||
          (assignment.principalType === "team" &&
            teamIds.includes(assignment.principalId)),
      )
      .map((assignment) => ({
        roleId: assignment.roleId,
        principalType: assignment.principalType,
        principalId: assignment.principalId,
        scopeType: assignment.scopeType,
        scopeId: assignment.scopeId,
      })),
    teamIds,
    overrides: overrideRows.map((override) => ({
      permission: override.permission,
      effect: override.effect,
      scopeType: override.scopeType,
      scopeId: override.scopeId,
      reason: override.reason,
    })),
  };

  await cacheSet(cacheKey, snapshot, SNAPSHOT_TTL_SECONDS);

  return snapshot;
}

export type PermissionContext = {
  snapshot(): Promise<PermissionSnapshot>;
  check(key: string, resource?: ResourceContext): Promise<Decision>;
  can(key: string, resource?: ResourceContext): Promise<boolean>;
  /** Access info of every live project in the organization. */
  projects(): Promise<ProjectAccessInfo[]>;
  /** Ids of the projects where the caller holds `key` (and may see the project). */
  viewableProjectIds(key: string): Promise<string[]>;
  /** Ids of the teams where the caller holds `key` through a team-scope role. */
  teamIdsWith(key: string): Promise<string[]>;
  /** Whether `key` is held organization-wide, or in any project or team. */
  reachable(keys: readonly string[]): Promise<Record<string, boolean>>;
};

/** Loads the caller's snapshot once per request and answers checks from it. */
export function createPermissionContext(
  db: Database,
  organizationId: string | null,
  userId: string | null,
): PermissionContext {
  let snapshotPromise: Promise<PermissionSnapshot> | undefined;
  let projectsPromise: Promise<ProjectAccessInfo[]> | undefined;

  const snapshot = () => {
    if (!organizationId || !userId) {
      return Promise.reject(new Error("No organization or user in context."));
    }

    snapshotPromise ??= loadPermissionSnapshot(db, organizationId, userId);

    return snapshotPromise;
  };

  const projectList = () => {
    if (!organizationId) {
      return Promise.resolve([]);
    }

    projectsPromise ??= db
      .select({
        id: projects.id,
        teamId: projects.teamId,
        visibility: projects.visibility,
      })
      .from(projects)
      .where(
        and(
          eq(projects.organizationId, organizationId),
          isNull(projects.deletedAt),
        ),
      );

    return projectsPromise;
  };

  return {
    snapshot,
    projects: projectList,
    async check(key, resource) {
      return engineCheck(await snapshot(), key, resource);
    },
    async can(key, resource) {
      return engineCan(await snapshot(), key, resource);
    },
    async viewableProjectIds(key) {
      const current = await snapshot();

      return (await projectList())
        .filter((project) => engineCan(current, key, { project }))
        .map((project) => project.id);
    },
    async teamIdsWith(key) {
      const current = await snapshot();
      const teamIds = new Set(
        current.assignments
          .filter((assignment) => assignment.scopeType === "team")
          .map((assignment) => assignment.scopeId),
      );

      return [...teamIds].filter((teamId) =>
        engineCan(current, key, { teamId }),
      );
    },
    async reachable(keys) {
      return reachablePermissions(await snapshot(), await projectList(), keys);
    },
  };
}
