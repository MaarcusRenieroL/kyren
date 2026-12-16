import { getCatalog, engineEnforcedKeys } from "@kyren/permissions";
import { describe, expect, it } from "vitest";

import { appRouter } from "../src/server/root";

type Meta = { permissions?: string[]; platform?: boolean } | undefined;

const procedures = Object.entries(appRouter._def.procedures).map(
  ([path, procedure]) => ({
    path,
    permissions: ((procedure as { _def: { meta?: Meta } })._def.meta
      ?.permissions ?? []) as string[],
    platform:
      (procedure as { _def: { meta?: Meta } })._def.meta?.platform === true,
  }),
);

// Procedures that do not enforce a catalog permission, each with the reason.
// A new procedure must declare permission keys (use permissionProcedure or
// listProcedure) or be added here on purpose; the test fails otherwise.
const unmanaged: Record<string, string> = {
  health: "Public liveness probe; returns a static payload.",
  "organization.flags":
    "Any member reads the feature flags set for their own organization; they hold nothing secret.",
  "announcement.active":
    "Any signed-in user reads the notices the platform has published for everyone.",
  "organization.getInviteDetails":
    "Authenticated only; returns an invitation to the user it was sent to.",
  "user.listPendingInvites":
    "Authenticated only; lists the signed-in user's own invitations.",
  "user.exportMyData":
    "Signed-in members export what they wrote or created; each source is limited to the projects, docs and channels they can already see.",
  "user.reportPlatformIssue":
    "Signed-in members submit a Kyren product issue into the platform support queue; rate-limited to 10/hour per user.",
  "privacy.exportMine":
    "Signed-in members export their own data in the active organization; nothing about anyone else.",
  "privacy.eraseMine":
    "Signed-in members erase themselves after typing their own email; the last owner is refused.",
  "permissions.me":
    "Signed-in members read their own permissions; nothing about anyone else.",
  "permissions.check":
    "Signed-in members read their own permissions for one project or team.",
  "favorite.list":
    "Signed-in members read their own stars; each one is filtered by the view permission it needs.",
  "favorite.toggle":
    "Signed-in members star what they can already view; the handler checks that view permission.",
  "notification.list":
    "Signed-in members read their own inbox; each source is filtered by the task and doc permissions they already hold.",
  "notification.markRead": "Signed-in members mark their own inbox items read.",
  "notification.markAllRead": "Signed-in members mark their own inbox read.",
  "notification.getPreferences":
    "Signed-in members read their own notification settings.",
  "notification.setPreferences":
    "Signed-in members change their own notification settings.",
};

// Procedures whose permission is checked in the handler (scope depends on the
// input) rather than by permissionProcedure. They still declare `meta`.
const metaOnly = new Set([
  "link.remove",
  "permissions.assignments.assign",
  "permissions.assignments.unassign",
  "permissions.overrides.set",
  "permissions.overrides.remove",
]);

const catalogKeys = new Set(getCatalog().map((entry) => entry.key));

describe("permission coverage", () => {
  it("enumerates the router's procedures", () => {
    expect(procedures.length).toBeGreaterThan(60);
  });

  it("only allowlists real procedures", () => {
    const paths = new Set(procedures.map((procedure) => procedure.path));

    for (const path of Object.keys(unmanaged)) {
      expect(paths.has(path), path).toBe(true);
    }
  });

  for (const { path, permissions, platform } of procedures) {
    if (path.startsWith("platform.")) {
      it(`${path} is guarded by platformProcedure`, () => {
        expect(platform, `${path} must be built on platformProcedure`).toBe(
          true,
        );
      });

      continue;
    }

    if (path in unmanaged && !metaOnly.has(path)) {
      it(`${path} is an allowlisted unmanaged procedure`, () => {
        expect(
          permissions,
          `${path} declares keys and needs no allowlist entry`,
        ).toEqual([]);
      });

      continue;
    }

    it(`${path} declares permission keys from the catalog`, () => {
      expect(permissions.length, `${path} has no permission`).toBeGreaterThan(
        0,
      );

      for (const key of permissions) {
        expect(catalogKeys.has(key), `${path}: ${key}`).toBe(true);
      }
    });
  }

  it("uses every catalog key in a procedure, or marks it uiOnly with a reason", () => {
    const used = new Set(
      procedures.flatMap((procedure) => procedure.permissions),
    );

    for (const key of engineEnforcedKeys) {
      used.add(key);
    }

    for (const entry of getCatalog()) {
      const counterpart = entry.key.endsWith("_any")
        ? entry.key.replace(/_any$/, "_own")
        : entry.key;

      if (used.has(entry.key) || used.has(counterpart)) {
        continue;
      }

      expect(
        entry.uiOnly,
        `${entry.key} is not enforced by any procedure and is not marked uiOnly`,
      ).toBeTruthy();
    }
  });

  it("does not mark an enforced key as uiOnly", () => {
    const used = new Set(
      procedures.flatMap((procedure) => procedure.permissions),
    );

    for (const entry of getCatalog()) {
      if (entry.uiOnly) {
        expect(
          used.has(entry.key),
          `${entry.key} is enforced but marked uiOnly`,
        ).toBe(false);
      }
    }
  });
});
