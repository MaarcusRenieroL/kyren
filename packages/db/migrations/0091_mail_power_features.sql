ALTER TABLE "mailMessage" ADD COLUMN IF NOT EXISTS "scheduledFor" timestamp;
--> statement-breakpoint
ALTER TABLE "mailMessage" ADD COLUMN IF NOT EXISTS "isAutoReply" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mailTemplate" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizationId" uuid NOT NULL,
	"memberId" uuid NOT NULL,
	"name" text NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mailAutoResponder" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizationId" uuid NOT NULL,
	"memberId" uuid NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"subject" text DEFAULT 'Out of office' NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"startsAt" timestamp,
	"endsAt" timestamp,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailTemplate" ADD CONSTRAINT "mailTemplate_organizationId_organization_id_fk" FOREIGN KEY ("organizationId") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailTemplate" ADD CONSTRAINT "mailTemplate_memberId_member_id_fk" FOREIGN KEY ("memberId") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailAutoResponder" ADD CONSTRAINT "mailAutoResponder_organizationId_organization_id_fk" FOREIGN KEY ("organizationId") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailAutoResponder" ADD CONSTRAINT "mailAutoResponder_memberId_member_id_fk" FOREIGN KEY ("memberId") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mail_template_member_idx" ON "mailTemplate" USING btree ("memberId");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "mail_auto_responder_org_member_idx" ON "mailAutoResponder" USING btree ("organizationId","memberId");
