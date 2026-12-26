ALTER TABLE "mailMessage" ADD COLUMN IF NOT EXISTS "senderArchivedAt" timestamp;
--> statement-breakpoint
ALTER TABLE "mailMessage" ADD COLUMN IF NOT EXISTS "externalFromEmail" text;
--> statement-breakpoint
ALTER TABLE "mailMessage" ADD COLUMN IF NOT EXISTS "externalFromName" text;
--> statement-breakpoint
ALTER TABLE "mailMessage" ADD COLUMN IF NOT EXISTS "externalMessageId" text;
--> statement-breakpoint
ALTER TABLE "mailMessage" ADD COLUMN IF NOT EXISTS "externalTo" text[] DEFAULT '{}'::text[] NOT NULL;
--> statement-breakpoint
ALTER TABLE "mailMessage" ADD COLUMN IF NOT EXISTS "externalCc" text[] DEFAULT '{}'::text[] NOT NULL;
--> statement-breakpoint
ALTER TABLE "mailMessage" ADD COLUMN IF NOT EXISTS "externalBcc" text[] DEFAULT '{}'::text[] NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mail_message_ext_id_idx" ON "mailMessage" USING btree ("organizationId","externalMessageId");
--> statement-breakpoint
ALTER TABLE "mailRecipient" ADD COLUMN IF NOT EXISTS "archivedAt" timestamp;
--> statement-breakpoint
ALTER TABLE "mailRecipient" ADD COLUMN IF NOT EXISTS "snoozedUntil" timestamp;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mailLabel" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizationId" uuid NOT NULL,
	"memberId" uuid NOT NULL,
	"name" text NOT NULL,
	"color" text DEFAULT 'gray' NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mailMessageLabel" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"messageId" uuid NOT NULL,
	"labelId" uuid NOT NULL,
	"memberId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mailSignature" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizationId" uuid NOT NULL,
	"memberId" uuid NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mailInbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizationId" uuid NOT NULL,
	"token" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"defaultMemberId" uuid,
	"replyToAddress" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "mailInbox_organizationId_unique" UNIQUE("organizationId"),
	CONSTRAINT "mailInbox_token_unique" UNIQUE("token")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailLabel" ADD CONSTRAINT "mailLabel_organizationId_organization_id_fk" FOREIGN KEY ("organizationId") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailLabel" ADD CONSTRAINT "mailLabel_memberId_member_id_fk" FOREIGN KEY ("memberId") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailMessageLabel" ADD CONSTRAINT "mailMessageLabel_messageId_mailMessage_id_fk" FOREIGN KEY ("messageId") REFERENCES "public"."mailMessage"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailMessageLabel" ADD CONSTRAINT "mailMessageLabel_labelId_mailLabel_id_fk" FOREIGN KEY ("labelId") REFERENCES "public"."mailLabel"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailMessageLabel" ADD CONSTRAINT "mailMessageLabel_memberId_member_id_fk" FOREIGN KEY ("memberId") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailSignature" ADD CONSTRAINT "mailSignature_organizationId_organization_id_fk" FOREIGN KEY ("organizationId") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailSignature" ADD CONSTRAINT "mailSignature_memberId_member_id_fk" FOREIGN KEY ("memberId") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailInbox" ADD CONSTRAINT "mailInbox_organizationId_organization_id_fk" FOREIGN KEY ("organizationId") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mailInbox" ADD CONSTRAINT "mailInbox_defaultMemberId_member_id_fk" FOREIGN KEY ("defaultMemberId") REFERENCES "public"."member"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mail_label_member_idx" ON "mailLabel" USING btree ("memberId");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "mail_label_member_name_idx" ON "mailLabel" USING btree ("memberId","name");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mail_message_label_msg_idx" ON "mailMessageLabel" USING btree ("messageId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mail_message_label_lbl_idx" ON "mailMessageLabel" USING btree ("labelId");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "mail_message_label_unique_idx" ON "mailMessageLabel" USING btree ("messageId","labelId");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "mail_signature_org_member_idx" ON "mailSignature" USING btree ("organizationId","memberId");
