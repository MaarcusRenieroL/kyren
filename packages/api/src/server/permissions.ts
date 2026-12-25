import { ensureSystemRoles } from "@kyren/auth";
import type { db as database } from "@kyren/db";
import { and, eq, inArray, isNull, or } from "@kyren/db/drizzle";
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
  getSystemRoleDefinitions,
  reachablePermissions,
  type BaseRole,
  type Decision,
  type PermissionSnapshot,
  type ProjectAccessInfo,
  type ResourceContext,
} from "@kyren/permissions";

import { publishOrgEvent } from "./event-bus";

import {
  cacheDel,
  cacheDelPrefix,
  cacheGet,
  cacheSet,
  getRedis,
  redisIncr,
} from "./redis";

const SNAPSHOT_TTL_SECONDS = 30;

function orgEpochKey(organizationId: string): string {
  return `perm:org-ver:${organizationId}`;
}

async function getOrgEpoch(organizationId: string): Promise<string> {
  const redis = getRedis();

  if (!redis) {
    return "0";
  }

  try {
    return (await redis.get(orgEpochKey(organizationId))) ?? "0";
  } catch {
    return "0";
  }
}

function snapshotCacheKey(
  organizationId: string,
  userId: string,
  epoch: string,
): string {
  return `perm:snap:${organizationId}:v${epoch}:${userId}`;
}

function projectsCacheKey(organizationId: string): string {
  return `perm:projects:${organizationId}`;
}

/** Invalidates cached permission snapshots for one user or an entire organization. */
export async function invalidatePermissionCache(
  organizationId: string,
  userId?: string,
): Promise<void> {
  if (userId) {
    const epoch = await getOrgEpoch(organizationId);

    await cacheDel(snapshotCacheKey(organizationId, userId, epoch));
    void publishOrgEvent(organizationId, { type: "access.changed", userId });

    return;
  }

  const nextEpoch = await redisIncr(orgEpochKey(organizationId));

  if (nextEpoch === null) {
    await cacheDelPrefix(`perm:snap:${organizationId}:`);
  }

  await cacheDel(projectsCacheKey(organizationId));
  void publishOrgEvent(organizationId, { type: "access.changed" });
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

const systemRoleDefinitions = getSystemRoleDefinitions();
const defaultTrackedRoles = new Set(["owner", "admin", "member"]);

/** Returns true when system roles are missing or lack newly added default keys. */
export function systemRolesNeedSync(
  roleRows: ReadonlyArray<{
    kind: string;
    systemKey: string | null;
    appliedDefaults: string[];
  }>,
): boolean {
  const systemRows = roleRows.filter((row) => row.kind === "system");

  if (systemRows.length < systemRoleDefinitions.length) {
    return true;
  }

  for (const definition of systemRoleDefinitions) {
    if (!defaultTrackedRoles.has(definition.systemKey)) {
      continue;
    }

    const row = systemRows.find(
      (item) => item.systemKey === definition.systemKey,
    );

    if (!row) {
      return true;
    }

    if (
      definition.permissions.some((key) => !row.appliedDefaults.includes(key))
    ) {
      return true;
    }
  }

  return false;
}

/** Reads everything the engine needs about one user in one organization. */
export async function loadPermissionSnapshot(
  db: Database,
  organizationId: string,
  userId: string,
): Promise<PermissionSnapshot> {
  const epoch = await getOrgEpoch(organizationId);
  const cacheKey = snapshotCacheKey(organizationId, userId, epoch);
  const cached = await cacheGet<PermissionSnapshot>(cacheKey);

  if (cached) {
    return cached;
  }

  const [memberRows, initialRoleRows, overrideRows] = await Promise.all([
    db
      .select({ id: members.id, role: members.role })
      .from(members)
      .where(
        and(
          eq(members.organizationId, organizationId),
          eq(members.userId, userId),
        ),
      )
      .limit(1),
    db.select().from(roles).where(eq(roles.organizationId, organizationId)),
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

  const member = memberRows[0];
  let roleRows = initialRoleRows;

  if (member && systemRolesNeedSync(roleRows)) {
    await ensureSystemRoles(db, organizationId);
    roleRows = await db
      .select()
      .from(roles)
      .where(eq(roles.organizationId, organizationId));
  }

  const teamRows = member
    ? await db
        .select({ teamId: teamMembers.teamId })
        .from(teamMembers)
        .where(eq(teamMembers.memberId, member.id))
    : [];

  const teamIds = teamRows.map((row) => row.teamId);

  const principalFilter =
    teamIds.length > 0
      ? or(
          and(
            eq(roleAssignments.principalType, "user"),
            eq(roleAssignments.principalId, userId),
          ),
          and(
            eq(roleAssignments.principalType, "team"),
            inArray(roleAssignments.principalId, teamIds),
          ),
        )
      : and(
          eq(roleAssignments.principalType, "user"),
          eq(roleAssignments.principalId, userId),
        );

  const assignmentRows = await db
    .select()
    .from(roleAssignments)
    .where(
      and(eq(roleAssignments.organizationId, organizationId), principalFilter),
    );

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
    assignments: assignmentRows.map((assignment) => ({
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

export async function loadOrgProjects(
  db: Database,
  organizationId: string,
): Promise<ProjectAccessInfo[]> {
  const key = projectsCacheKey(organizationId);
  const cached = await cacheGet<ProjectAccessInfo[]>(key);

  if (cached !== null) {
    return cached;
  }

  const rows = await db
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

  await cacheSet(key, rows, SNAPSHOT_TTL_SECONDS);

  return rows;
}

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

    projectsPromise ??= loadOrgProjects(db, organizationId);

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
