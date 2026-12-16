CREATE TABLE IF NOT EXISTS "userOnboarding" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "userId" uuid NOT NULL REFERENCES "user"("id") ON DELETE cascade,
  "organizationId" uuid NOT NULL REFERENCES "organization"("id") ON DELETE cascade,
  "track" text DEFAULT 'creator' NOT NULL,
  "currentStep" integer DEFAULT 1 NOT NULL,
  "completedSteps" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "skippedSteps" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "completedAt" timestamp,
  "sampleSeededAt" timestamp,
  "createdAt" timestamp DEFAULT now() NOT NULL,
  "updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_onboarding_user_org_unique" ON "userOnboarding" ("userId", "organizationId");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "projectMilestone" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organizationId" uuid NOT NULL REFERENCES "organization"("id") ON DELETE cascade,
  "projectId" uuid NOT NULL REFERENCES "project"("id") ON DELETE cascade,
  "title" text NOT NULL,
  "description" text,
  "dueAt" timestamp,
  "status" text DEFAULT 'planned' NOT NULL,
  "createdByMemberId" uuid REFERENCES "member"("id") ON DELETE set null,
  "createdAt" timestamp DEFAULT now() NOT NULL,
  "updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "project_milestone_org_project_idx" ON "projectMilestone" ("organizationId", "projectId");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "projectStatusUpdate" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organizationId" uuid NOT NULL REFERENCES "organization"("id") ON DELETE cascade,
  "projectId" uuid NOT NULL REFERENCES "project"("id") ON DELETE cascade,
  "health" text DEFAULT 'on_track' NOT NULL,
  "body" text NOT NULL,
  "authorMemberId" uuid REFERENCES "member"("id") ON DELETE set null,
  "createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "project_status_update_project_created_idx" ON "projectStatusUpdate" ("projectId", "createdAt");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "platformFeatureFlag" (
  "key" text PRIMARY KEY NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "defaultEnabled" boolean DEFAULT false NOT NULL,
  "rolloutPercent" integer DEFAULT 0 NOT NULL,
  "updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "platformSupportTicket" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organizationId" uuid REFERENCES "organization"("id") ON DELETE set null,
  "userId" uuid REFERENCES "user"("id") ON DELETE set null,
  "reporterEmail" text NOT NULL,
  "subject" text NOT NULL,
  "body" text NOT NULL,
  "status" text DEFAULT 'open' NOT NULL,
  "priority" text DEFAULT 'normal' NOT NULL,
  "createdAt" timestamp DEFAULT now() NOT NULL,
  "updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "platform_support_ticket_status_created_idx" ON "platformSupportTicket" ("status", "createdAt");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "employeeBankDetails" (
  "employeeId" uuid PRIMARY KEY NOT NULL REFERENCES "employee"("id") ON DELETE cascade,
  "organizationId" uuid NOT NULL REFERENCES "organization"("id") ON DELETE cascade,
  "accountHolder" text NOT NULL,
  "bankName" text NOT NULL,
  "encryptedAccountNumber" text NOT NULL,
  "encryptedRoutingCode" text NOT NULL,
  "last4" text NOT NULL,
  "currency" text DEFAULT 'USD' NOT NULL,
  "updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hrChecklist" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organizationId" uuid NOT NULL REFERENCES "organization"("id") ON DELETE cascade,
  "employeeId" uuid NOT NULL REFERENCES "employee"("id") ON DELETE cascade,
  "kind" text DEFAULT 'onboarding' NOT NULL,
  "title" text NOT NULL,
  "completedAt" timestamp,
  "dueAt" timestamp,
  "createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hr_checklist_org_employee_idx" ON "hrChecklist" ("organizationId", "employeeId");
--> statement-breakpoint
ALTER TABLE "doc" ADD COLUMN IF NOT EXISTS "parentDocId" uuid;
--> statement-breakpoint
ALTER TABLE "doc" ADD COLUMN IF NOT EXISTS "shareExpiresAt" timestamp;
--> statement-breakpoint
ALTER TABLE "fileFolder" ADD COLUMN IF NOT EXISTS "parentFolderId" uuid;
