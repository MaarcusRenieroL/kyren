CREATE INDEX IF NOT EXISTS "task_fts_idx" ON "task" USING gin (to_tsvector('english', coalesce("name", '') || ' ' || coalesce("description", '')));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "doc_fts_idx" ON "doc" USING gin (to_tsvector('english', coalesce("title", '') || ' ' || coalesce("content", '')));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_message_fts_idx" ON "chatMessage" USING gin (to_tsvector('english', coalesce("body", '')));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ticket_fts_idx" ON "ticket" USING gin (to_tsvector('english', coalesce("subject", '') || ' ' || coalesce("description", '')));
