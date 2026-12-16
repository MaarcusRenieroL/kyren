import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { members, organizations, users } from "./auth";
import { employees } from "./hr";
import { projects } from "./project";

/** Tracks per-user, per-org onboarding progress across Creator & Member tracks. */
export const userOnboarding = pgTable(
  "userOnboarding",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    track: text("track").notNull().default("creator"),
    currentStep: integer("currentStep").notNull().default(1),
    completedSteps: jsonb("completedSteps")
      .$type<string[]>()
      .notNull()
      .default([]),
    skippedSteps: jsonb("skippedSteps").$type<string[]>().notNull().default([]),
    completedAt: timestamp("completedAt"),
    sampleSeededAt: timestamp("sampleSeededAt"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("user_onboarding_user_org_unique").on(
      table.userId,
      table.organizationId,
    ),
  ],
);

/** Dated project milestones rendered on Gantt timelines and portfolio views. */
export const projectMilestones = pgTable(
  "projectMilestone",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    projectId: uuid("projectId")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    dueAt: timestamp("dueAt"),
    status: text("status").notNull().default("planned"),
    createdByMemberId: uuid("createdByMemberId").references(() => members.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [
    index("project_milestone_org_project_idx").on(
      table.organizationId,
      table.projectId,
    ),
  ],
);

/** Weekly project health check-ins (on_track / at_risk / off_track). */
export const projectStatusUpdates = pgTable(
  "projectStatusUpdate",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    projectId: uuid("projectId")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    health: text("health").notNull().default("on_track"),
    body: text("body").notNull(),
    authorMemberId: uuid("authorMemberId").references(() => members.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
  },
  (table) => [
    index("project_status_update_project_created_idx").on(
      table.projectId,
      table.createdAt,
    ),
  ],
);

/** Global typed feature flag registry managed from the /platform console. */
export const platformFeatureFlags = pgTable("platformFeatureFlag", {
  key: text("key").primaryKey(),
  description: text("description").notNull().default(""),
  defaultEnabled: boolean("defaultEnabled").notNull().default(false),
  rolloutPercent: integer("rolloutPercent").notNull().default(0),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
});

/** Kyren product-support tickets submitted from workspaces to /platform/support. */
export const platformSupportTickets = pgTable(
  "platformSupportTicket",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organizationId").references(() => organizations.id, {
      onDelete: "set null",
    }),
    userId: uuid("userId").references(() => users.id, {
      onDelete: "set null",
    }),
    reporterEmail: text("reporterEmail").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: text("status").notNull().default("open"),
    priority: text("priority").notNull().default("normal"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [
    index("platform_support_ticket_status_created_idx").on(
      table.status,
      table.createdAt,
    ),
  ],
);

/** Encrypted employee bank details (enc:v1:) for NACHA / SEPA / NEFT payouts. */
export const employeeBankDetails = pgTable("employeeBankDetails", {
  employeeId: uuid("employeeId")
    .primaryKey()
    .references(() => employees.id, { onDelete: "cascade" }),
  organizationId: uuid("organizationId")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  accountHolder: text("accountHolder").notNull(),
  bankName: text("bankName").notNull(),
  encryptedAccountNumber: text("encryptedAccountNumber").notNull(),
  encryptedRoutingCode: text("encryptedRoutingCode").notNull(),
  last4: text("last4").notNull(),
  currency: text("currency").notNull().default("USD"),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
});

/** Employee onboarding / offboarding checklist items. */
export const hrChecklists = pgTable(
  "hrChecklist",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    employeeId: uuid("employeeId")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("onboarding"),
    title: text("title").notNull(),
    completedAt: timestamp("completedAt"),
    dueAt: timestamp("dueAt"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
  },
  (table) => [
    index("hr_checklist_org_employee_idx").on(
      table.organizationId,
      table.employeeId,
    ),
  ],
);
