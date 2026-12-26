import z from "zod";

export const orgInviteDetailsSchema = z.object({
  invitationId: z.string(),
});

export const joinOrganizationListSchema = z.object({
  id: z.string(),
  orgName: z.string(),
  orgSlug: z.string(),
  invitedBy: z.string(),
  role: z.string(),
});

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters.")
    .max(80, "Project name must be 80 characters or less."),
  slug: z
    .string()
    .trim()
    .min(2, "Slug must be at least 2 characters.")
    .max(80, "Slug must be 80 characters or less.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers, and hyphens only.",
    ),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or less.")
    .optional()
    .or(z.literal("")),
  teamId: z.string().uuid().optional().nullable(),
  visibility: z.enum(["organization", "team", "private"]).optional(),
});

export const checkSlugSchema = z.object({
  slug: z.string().trim().min(2),
});

export const getProjectBySlugSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2, "Project slug is required.")
    .max(80, "Project slug must be 80 characters or less."),
});

export const updateProjectBySlugSchema = z.object({
  currentSlug: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters.")
    .max(80, "Project name must be 80 characters or less."),
  slug: z
    .string()
    .trim()
    .min(2, "Slug must be at least 2 characters.")
    .max(80, "Slug must be 80 characters or less.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers, and hyphens only.",
    ),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or less.")
    .optional()
    .or(z.literal("")),
  teamId: z.string().uuid().optional().nullable(),
  visibility: z.enum(["organization", "team", "private"]).optional(),
});

export const archiveProjectBySlugSchema = z.object({
  slug: z.string().trim().min(2),
});

export const deleteProjectBySlugSchema = z.object({
  slug: z.string().trim().min(2),
});

export const teamColorSchema = z.enum([
  "slate",
  "red",
  "orange",
  "amber",
  "green",
  "blue",
  "purple",
  "pink",
]);

export const createTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters.")
    .max(80, "Team name must be 80 characters or less."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or less.")
    .optional()
    .or(z.literal("")),
  color: teamColorSchema.default("slate"),
  memberIds: z.array(z.string().uuid()).optional().default([]),
});

export const updateTeamSchema = z.object({
  id: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters.")
    .max(80, "Team name must be 80 characters or less."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or less.")
    .optional()
    .or(z.literal("")),
  color: teamColorSchema,
});

export const deleteTeamSchema = z.object({
  id: z.string().uuid(),
});

export const getTeamByIdSchema = z.object({
  id: z.string().uuid(),
});

export const updateTeamMembersSchema = z.object({
  teamId: z.string().uuid(),
  memberIds: z.array(z.string().uuid()),
});
