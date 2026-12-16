ALTER TABLE "roleAssignment" DROP CONSTRAINT IF EXISTS "roleAssignment_roleId_role_id_fk";
--> statement-breakpoint
ALTER TABLE "roleAssignment" ADD CONSTRAINT "roleAssignment_roleId_role_id_fk" FOREIGN KEY ("roleId") REFERENCES "public"."role"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
DELETE FROM "chatAttachment" WHERE NOT EXISTS (SELECT 1 FROM "chatMessage" WHERE "id" = "chatAttachment"."messageId");
--> statement-breakpoint
ALTER TABLE "chatAttachment" ADD CONSTRAINT "chatAttachment_messageId_chatMessage_id_fk" FOREIGN KEY ("messageId") REFERENCES "public"."chatMessage"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
DELETE FROM "chatEmoji" WHERE NOT EXISTS (SELECT 1 FROM "file" WHERE "id" = "chatEmoji"."fileId");
--> statement-breakpoint
ALTER TABLE "chatEmoji" ADD CONSTRAINT "chatEmoji_fileId_file_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."file"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_emoji_file_idx" ON "chatEmoji" USING btree ("fileId");
--> statement-breakpoint
UPDATE "chatMessage" SET "parentId" = NULL WHERE "parentId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "chatMessage" AS p WHERE p."id" = "chatMessage"."parentId");
--> statement-breakpoint
UPDATE "chatMessage" SET "forwardedFromId" = NULL WHERE "forwardedFromId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "chatMessage" AS p WHERE p."id" = "chatMessage"."forwardedFromId");
--> statement-breakpoint
ALTER TABLE "chatMessage" ADD CONSTRAINT "chatMessage_parentId_chatMessage_id_fk" FOREIGN KEY ("parentId") REFERENCES "public"."chatMessage"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "chatMessage" ADD CONSTRAINT "chatMessage_forwardedFromId_chatMessage_id_fk" FOREIGN KEY ("forwardedFromId") REFERENCES "public"."chatMessage"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_message_forwarded_idx" ON "chatMessage" USING btree ("forwardedFromId");
--> statement-breakpoint
UPDATE "automation" SET "triggerConfig" = '{}'::jsonb WHERE "triggerConfig" IS NULL;
--> statement-breakpoint
UPDATE "automation" SET "actionConfig" = '{}'::jsonb WHERE "actionConfig" IS NULL;
--> statement-breakpoint
ALTER TABLE "automation" ALTER COLUMN "triggerConfig" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "automation" ALTER COLUMN "actionConfig" SET NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "automation_organization_idx" ON "automation" USING btree ("organizationId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "automation_project_idx" ON "automation" USING btree ("projectId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "automation_org_trigger_enabled_idx" ON "automation" USING btree ("organizationId","triggerEvent","enabled");
--> statement-breakpoint
UPDATE "user" SET "twoFactorEnabled" = false WHERE "twoFactorEnabled" IS NULL;
--> statement-breakpoint
ALTER TABLE "user" ALTER COLUMN "twoFactorEnabled" SET NOT NULL;
--> statement-breakpoint
UPDATE "twoFactor" SET "verified" = true WHERE "verified" IS NULL;
--> statement-breakpoint
ALTER TABLE "twoFactor" ALTER COLUMN "verified" SET NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "two_factor_user_idx" ON "twoFactor" USING btree ("userId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification" USING btree ("identifier");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "verification_expires_idx" ON "verification" USING btree ("expiresAt");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_message_org_idx" ON "chatMessage" USING btree ("organizationId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_message_author_idx" ON "chatMessage" USING btree ("authorMemberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_scheduled_org_idx" ON "chatScheduled" USING btree ("organizationId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_scheduled_member_idx" ON "chatScheduled" USING btree ("memberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_scheduled_channel_idx" ON "chatScheduled" USING btree ("channelId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ticket_creator_idx" ON "ticket" USING btree ("createdByMemberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ticket_linked_task_idx" ON "ticket" USING btree ("linkedTaskId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ticket_message_org_idx" ON "ticketMessage" USING btree ("organizationId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ticket_message_author_idx" ON "ticketMessage" USING btree ("authorMemberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ticket_inbound_ticket_idx" ON "ticketInbound" USING btree ("ticketId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "compensation_organization_idx" ON "compensation" USING btree ("organizationId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "compensation_change_organization_idx" ON "compensationChange" USING btree ("organizationId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "compensation_change_changed_by_idx" ON "compensationChange" USING btree ("changedByMemberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pay_run_created_by_idx" ON "payRun" USING btree ("createdByMemberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pay_run_approved_by_idx" ON "payRun" USING btree ("approvedByMemberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payslip_organization_idx" ON "payslip" USING btree ("organizationId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payslip_bonus_set_by_idx" ON "payslip" USING btree ("bonusSetByMemberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "objective_owner_idx" ON "objective" USING btree ("ownerMemberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "keyResult_organization_idx" ON "keyResult" USING btree ("organizationId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "keyResult_owner_idx" ON "keyResult" USING btree ("ownerMemberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "keyResultTask_task_idx" ON "keyResultTask" USING btree ("taskId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "webhook_delivery_org_idx" ON "webhookDelivery" USING btree ("organizationId","createdAt");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "doc_version_organization_idx" ON "docVersion" USING btree ("organizationId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "doc_version_author_idx" ON "docVersion" USING btree ("authorMemberId");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "running_timer_task_idx" ON "runningTimer" USING btree ("taskId");
--> statement-breakpoint
UPDATE "taskActivityEvent" SET "commentId" = NULL WHERE "commentId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "taskComment" WHERE "id" = "taskActivityEvent"."commentId");
--> statement-breakpoint
ALTER TABLE "taskActivityEvent" ADD CONSTRAINT "taskActivityEvent_commentId_taskComment_id_fk" FOREIGN KEY ("commentId") REFERENCES "public"."taskComment"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
DELETE FROM "mailRecipient" a USING "mailRecipient" b WHERE a."ctid" > b."ctid" AND a."messageId" = b."messageId" AND a."memberId" = b."memberId" AND a."kind" = b."kind";
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "mail_recipient_unique_idx" ON "mailRecipient" USING btree ("messageId","memberId","kind");
