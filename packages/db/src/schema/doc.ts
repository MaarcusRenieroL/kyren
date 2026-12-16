import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { members, organizations } from "./auth";
import { projects } from "./project";
import { teams } from "./team";

export const docs = pgTable(
  "doc",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),

    projectId: uuid("projectId").references(() => projects.id, {
      onDelete: "set null",
    }),

    parentDocId: uuid("parentDocId"),

    teamId: uuid("teamId").references(() => teams.id, {
      onDelete: "set null",
    }),

    title: text("title").notNull().default("Untitled"),
    content: text("content").notNull().default(""),
    contentJson: jsonb("contentJson").$type<Record<string, unknown> | null>(),

    slug: text("slug").notNull(),

    createdByMemberId: uuid("createdByMemberId").references(() => members.id, {
      onDelete: "set null",
    }),

    /** A secret for the read-only public link; null when not shared. */
    shareToken: text("shareToken"),
    sharedAt: timestamp("sharedAt"),
    shareExpiresAt: timestamp("shareExpiresAt"),
    sharedByMemberId: uuid("sharedByMemberId").references(() => members.id, {
      onDelete: "set null",
    }),
    archivedAt: timestamp("archivedAt"),
    deletedAt: timestamp("deletedAt"),

    createdAt: timestamp("createdAt").notNull().defaultNow(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("doc_share_token_idx").on(table.shareToken),
    index("doc_organization_deleted_at_idx").on(
      table.organizationId,
      table.deletedAt,
    ),
    index("doc_organization_project_idx").on(
      table.organizationId,
      table.projectId,
    ),
    index("doc_organization_team_idx").on(table.organizationId, table.teamId),
    index("doc_created_by_member_idx").on(table.createdByMemberId),
    index("doc_updated_at_idx").on(table.updatedAt),
    uniqueIndex("doc_organization_slug_unique").on(
      table.organizationId,
      table.slug,
    ),
  ],
);

export type Doc = typeof docs.$inferSelect;
export type NewDoc = typeof docs.$inferInsert;
