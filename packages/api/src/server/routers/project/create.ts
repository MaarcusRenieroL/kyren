import { TRPCError } from "@trpc/server";
import { and, eq } from "@kyren/db/drizzle";
import { projects, teams } from "@kyren/db/schema";

import {
  checkSlugSchema,
  createProjectSchema,
} from "../../../types/zod-schema";
import { assignCreatorLeadRole } from "../../access";
import { createProjectChannel } from "../../chat-events";
import { invalidatePermissionCache } from "../../permissions";
import { permissionProcedure } from "../../trpc";
import { createUniqueTaskKeyPrefix } from "./helpers";

export const projectCreateProcedures = {
  createProject: permissionProcedure("projects.create", undefined, {
    module: "projects",
    audit: ["project.created"],
  })
    .input(createProjectSchema)
    .mutation(async ({ ctx, input }) => {
      const { name, slug, description } = input;
      const { db, user, activeOrganization } = ctx;
      const visibility = input.visibility ?? "organization";
      let teamId = input.teamId ?? null;

      if (teamId) {
        const [team] = await db
          .select({ id: teams.id })
          .from(teams)
          .where(
            and(
              eq(teams.id, teamId),
              eq(teams.organizationId, activeOrganization.id),
            ),
          )
          .limit(1);

        if (!team) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Team not found",
          });
        }

        teamId = team.id;
      }

      if (visibility === "team" && !teamId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Choose the team that can see this project.",
        });
      }

      let project;
      try {
        project = await db.transaction(async (tx) => {
          const taskKeyPrefix = await createUniqueTaskKeyPrefix({
            db: tx,
            organizationId: activeOrganization.id,
            slug,
          });

          const [created] = await tx
            .insert(projects)
            .values({
              name,
              slug,
              taskKeyPrefix,
              description: description || null,
              teamId,
              visibility,
              organizationId: activeOrganization.id,
              createdById: user.id,
              status: "active",
            })
            .returning();

          if (!created) {
            throw new TRPCError({
              code: "INTERNAL_SERVER_ERROR",
              message: "Failed to create project",
            });
          }

          await ctx.audit.record(tx, {
            action: "project.created",
            target: { id: created.id, label: created.name },
            projectId: created.id,
            teamId: created.teamId,
            metadata: { slug: created.slug },
          });

          // Whoever creates a project leads it.
          await assignCreatorLeadRole(tx, ctx.audit, {
            organizationId: activeOrganization.id,
            userId: user.id,
            systemKey: "project_lead",
            scopeType: "project",
            scopeId: created.id,
            scopeName: created.name,
          });

          return created;
        });
      } catch (err) {
        const code =
          typeof err === "object" && err !== null
            ? ((err as { code?: unknown }).code ??
              (err as { cause?: { code?: unknown } }).cause?.code)
            : undefined;
        if (code === "23505") {
          throw new TRPCError({
            code: "CONFLICT",
            message: "A project with this slug already exists.",
          });
        }
        throw err;
      }

      await invalidatePermissionCache(activeOrganization.id);

      // A project starts with somewhere to talk, when chat is on.
      if ((await ctx.enabledModules()).has("chat")) {
        try {
          await createProjectChannel(db, {
            organizationId: activeOrganization.id,
            userId: user.id,
            project: { id: project.id, slug: project.slug, name: project.name },
          });
        } catch (err) {
          console.error("Failed to create initial project channel:", err);
        }
      }

      return project;
    }),

  checkSlug: permissionProcedure("projects.create", undefined, {
    module: "projects",
  })
    .input(checkSlugSchema)
    .query(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;

      const [project] = await db
        .select({
          id: projects.id,
        })
        .from(projects)
        .where(
          and(
            eq(projects.organizationId, activeOrganization.id),
            eq(projects.slug, input.slug),
          ),
        )
        .limit(1);

      return {
        available: !project,
      };
    }),
};
