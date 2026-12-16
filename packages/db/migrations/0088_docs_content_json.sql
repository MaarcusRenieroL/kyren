ALTER TABLE "doc" ADD COLUMN IF NOT EXISTS "contentJson" jsonb;
--> statement-breakpoint
ALTER TABLE "docVersion" ADD COLUMN IF NOT EXISTS "contentJson" jsonb;
