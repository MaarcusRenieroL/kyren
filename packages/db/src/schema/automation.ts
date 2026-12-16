import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { members, organizations } from "./auth";
import { projects } from "./project";

export const automations = pgTable(
  "automation",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    projectId: uuid("projectId").references(() => projects.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    description: text("description"),
    enabled: boolean("enabled").notNull().default(true),
    triggerEvent: text("triggerEvent").notNull(),
    triggerConfig: jsonb("triggerConfig")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    actionType: text("actionType").notNull(),
    actionConfig: jsonb("actionConfig")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    runCount: integer("runCount").notNull().default(0),
    lastRunAt: timestamp("lastRunAt"),
    createdByMemberId: uuid("createdByMemberId").references(() => members.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    updatedAt: timestamp("updatedAt")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("automation_organization_idx").on(table.organizationId),
    index("automation_project_idx").on(table.projectId),
    index("automation_org_trigger_enabled_idx").on(
      table.organizationId,
      table.triggerEvent,
      table.enabled,
    ),
  ],
);

export type Automation = typeof automations.$inferSelect;
export type NewAutomation = typeof automations.$inferInsert;
