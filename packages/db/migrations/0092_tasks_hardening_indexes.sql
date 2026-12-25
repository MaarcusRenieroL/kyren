CREATE INDEX IF NOT EXISTS "task_org_deleted_created_idx" ON "task" USING btree ("organizationId","deletedAt","createdAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "task_org_due_at_idx" ON "task" USING btree ("organizationId","dueAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "task_created_by_member_idx" ON "task" USING btree ("createdByMemberId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "task_time_log_org_created_idx" ON "taskTimeLog" USING btree ("organizationId","createdAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "task_time_log_member_created_idx" ON "taskTimeLog" USING btree ("memberId","createdAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "task_comment_org_created_idx" ON "taskComment" USING btree ("organizationId","createdAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "work_link_org_kind_created_idx" ON "workLink" USING btree ("organizationId","kind","createdAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "taskRecurrence_org_idx" ON "taskRecurrence" USING btree ("organizationId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "task_view_org_shared_idx" ON "taskView" USING btree ("organizationId","shared");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sprint_project_status_completed_idx" ON "sprint" USING btree ("projectId","status","completedAt");
