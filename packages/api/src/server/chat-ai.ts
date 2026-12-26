import { eq } from "@kyren/db/drizzle";
import type { db as Database } from "@kyren/db";
import { organizations } from "@kyren/db/schema";

import { completeWithAi, resolveAiConfig } from "./ai-provider";
import type { AuditContext } from "./audit";

/**
 * Summaries and translations. They call the configured AI provider only when
 * credentials are present AND the organization has turned AI on, because
 * using it sends workplace text to a third party. Each use is audited by
 * feature name only, never by content.
 */
const MODEL = process.env.CHAT_AI_MODEL ?? "claude-sonnet-5-5";

export type AiContext = {
  db: typeof Database;
  activeOrganization: { id: string; name: string };
  audit: AuditContext;
};

export async function aiAvailable(db: typeof Database, organizationId: string) {
  const cfg = resolveAiConfig();

  if (!cfg.configured) return false;

  const [row] = await db
    .select({ enabled: organizations.aiEnabled })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);

  return row?.enabled ?? false;
}

/**
 * Asks the model one question. Returns null, without sending anything, when
 * AI is not configured or the organization has it switched off.
 * `feature` is a short label such as "summarize a chat", shown in the audit log.
 */
export async function askClaude(
  ctx: AiContext,
  feature: string,
  system: string,
  prompt: string,
) {
  if (!(await aiAvailable(ctx.db, ctx.activeOrganization.id))) {
    ctx.audit.skipped("ai.used");

    return null;
  }

  await ctx.audit.record(ctx.db, {
    action: "ai.used",
    target: { id: ctx.activeOrganization.id, label: feature },
  });

  try {
    const result = await completeWithAi({
      system,
      prompt,
      maxTokens: 700,
      model: process.env.AI_MODEL ?? MODEL,
    });

    return result?.text.trim() || null;
  } catch {
    // A slow or unreachable model must not break the feature; callers fall back.
    return null;
  }
}
