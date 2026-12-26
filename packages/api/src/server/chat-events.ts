import { and, eq, isNull, ne, or, sql } from "@kyren/db/drizzle";
import {
  chatChannels,
  chatFeedRules,
  chatMembers,
  chatMessages,
  members,
  projects,
  tasks,
  users,
  workLinks,
} from "@kyren/db/schema";

import type { DbHandle } from "./access";
import { normalizeChannelName } from "./chat";
import { postChatMessage } from "./chat-post";
import { loadEnabledModules } from "./modules";
import { organizationStatus } from "./platform-policy";

export type TaskEvent = "created" | "done" | "assigned" | "overdue";

type Handle = DbHandle & {
  transaction: <T>(
    run: (
      tx: DbHandle & {
        execute?: (query: ReturnType<typeof sql>) => Promise<unknown>;
      },
    ) => Promise<T>,
  ) => Promise<T>;
};

/**
 * Tells chat about something that happened to a task: it posts to project
 * channels that opted into that event, and replies in the thread of any chat
 * message the task was created from. Never throws; chat must not break a task
 * update.
 */
export async function postTaskEvent(
  db: DbHandle,
  input: {
    organizationId: string;
    actorMemberId: string | null;
    event: TaskEvent;
    task: { id: string; key: string; name: string; projectId: string };
    assigneeName?: string | null;
  },
) {
  try {
    const enabled = await loadEnabledModules(db as never, input.organizationId);
    if (!enabled.has("chat") || !enabled.has("tasks")) return;

    const { task, event } = input;
    const [project] = await db
      .select({ visibility: projects.visibility })
      .from(projects)
      .where(
        and(
          eq(projects.id, task.projectId),
          eq(projects.organizationId, input.organizationId),
          isNull(projects.deletedAt),
        ),
      )
      .limit(1);
    if (!project) return;
    const isWorkspaceProject = project.visibility === "organization";
    const text =
      event === "created"
        ? `created ${task.key} · ${task.name}`
        : event === "done"
          ? `marked ${task.key} as done`
          : event === "assigned"
            ? `assigned ${task.key} to ${input.assigneeName ?? "someone"}`
            : `${task.key} is overdue · ${task.name}`;
    const meta = { event, taskId: task.id };

    if (input.actorMemberId) {
      const feeds = await db
        .select({ channelId: chatChannels.id })
        .from(chatFeedRules)
        .innerJoin(chatChannels, eq(chatChannels.id, chatFeedRules.channelId))
        .where(
          and(
            eq(chatChannels.organizationId, input.organizationId),
            eq(chatChannels.linkType, "project"),
            eq(chatChannels.linkId, task.projectId),
            isNull(chatChannels.archivedAt),
            eq(chatFeedRules.enabled, true),
            sql`${chatFeedRules.events} ? ${event}`,
            isWorkspaceProject
              ? undefined
              : ne(chatChannels.visibility, "public"),
          ),
        );

      for (const feed of feeds) {
        await postChatMessage(db, {
          organizationId: input.organizationId,
          channelId: feed.channelId,
          memberId: input.actorMemberId,
          body: text,
          kind: "event",
          meta,
        });
      }
    }

    // Close the loop in the conversation the task came from.
    if (input.actorMemberId && (event === "done" || event === "assigned")) {
      const origins = await db
        .select({
          id: chatMessages.id,
          parentId: chatMessages.parentId,
          channelId: chatMessages.channelId,
        })
        .from(workLinks)
        .innerJoin(chatMessages, eq(chatMessages.id, workLinks.sourceId))
        .innerJoin(chatChannels, eq(chatChannels.id, chatMessages.channelId))
        .where(
          and(
            eq(workLinks.organizationId, input.organizationId),
            eq(workLinks.sourceType, "message"),
            eq(workLinks.targetType, "task"),
            eq(workLinks.targetId, task.id),
            eq(workLinks.kind, "relates"),
            isNull(chatMessages.deletedAt),
            isNull(chatChannels.archivedAt),
            isWorkspaceProject
              ? undefined
              : ne(chatChannels.visibility, "public"),
          ),
        );

      for (const origin of origins) {
        await postChatMessage(db, {
          organizationId: input.organizationId,
          channelId: origin.channelId,
          memberId: input.actorMemberId,
          parentId: origin.parentId ?? origin.id,
          body: text,
          kind: "event",
          meta,
        });
      }
    }
  } catch (error) {
    console.error("[chat] could not post a task event", error);
  }
}

/** Posts an overdue notice once per task to project channels that asked. */
export async function postOverdueEvents(db: DbHandle & Handle) {
  const rules = await db
    .select({
      channelId: chatChannels.id,
      organizationId: chatChannels.organizationId,
      projectId: chatChannels.linkId,
      createdBy: chatChannels.createdByMemberId,
    })
    .from(chatFeedRules)
    .innerJoin(chatChannels, eq(chatChannels.id, chatFeedRules.channelId))
    .innerJoin(projects, eq(projects.id, chatChannels.linkId))
    .where(
      and(
        eq(chatChannels.linkType, "project"),
        isNull(chatChannels.archivedAt),
        isNull(projects.deletedAt),
        ne(projects.status, "archived"),
        eq(chatFeedRules.enabled, true),
        sql`${chatFeedRules.events} ? 'overdue'`,
        or(
          eq(projects.visibility, "organization"),
          ne(chatChannels.visibility, "public"),
        ),
      ),
    );
  let posted = 0;
  const orgAllowed = new Map<string, boolean>();

  for (const rule of rules) {
    if (!rule.projectId) continue;

    let allowed = orgAllowed.get(rule.organizationId);

    if (allowed === undefined) {
      const status = await organizationStatus(db as never, rule.organizationId);
      const enabled = status.suspended
        ? new Set<string>()
        : await loadEnabledModules(db as never, rule.organizationId);

      allowed =
        !status.suspended && enabled.has("chat") && enabled.has("tasks");
      orgAllowed.set(rule.organizationId, allowed);
    }

    if (!allowed) continue;

    // Someone to post as: the channel's creator if still in the channel, else any channel member.
    const [creatorStillIn] = rule.createdBy
      ? await db
          .select({ id: chatMembers.memberId })
          .from(chatMembers)
          .where(
            and(
              eq(chatMembers.channelId, rule.channelId),
              eq(chatMembers.memberId, rule.createdBy),
            ),
          )
          .limit(1)
      : [];
    const [poster] = creatorStillIn
      ? [creatorStillIn]
      : await db
          .select({ id: chatMembers.memberId })
          .from(chatMembers)
          .where(eq(chatMembers.channelId, rule.channelId))
          .limit(1);

    if (!poster) continue;

    const due = await db
      .select({ id: tasks.id, key: tasks.key, name: tasks.name })
      .from(tasks)
      .where(
        and(
          eq(tasks.projectId, rule.projectId),
          isNull(tasks.deletedAt),
          isNull(tasks.archivedAt),
          sql`${tasks.status} <> 'done'`,
          sql`${tasks.dueAt} < now()`,
          sql`not exists (select 1 from ${chatMessages} m where m."channelId" = ${rule.channelId} and m.kind = 'event' and m.meta->>'event' = 'overdue' and m.meta->>'taskId' = ${tasks.id}::text)`,
        ),
      )
      .limit(20);

    for (const task of due) {
      const didPost = await db.transaction(async (tx) => {
        if (tx.execute) {
          await tx.execute(
            sql`select pg_advisory_xact_lock(hashtext('chat_overdue:' || ${rule.channelId} || ':' || ${task.id}))`,
          );
        }

        const [already] = await tx
          .select({ id: chatMessages.id })
          .from(chatMessages)
          .where(
            and(
              eq(chatMessages.channelId, rule.channelId),
              eq(chatMessages.kind, "event"),
              sql`${chatMessages.meta}->>'event' = 'overdue'`,
              sql`${chatMessages.meta}->>'taskId' = ${task.id}`,
            ),
          )
          .limit(1);

        if (already) return false;

        await postChatMessage(tx, {
          organizationId: rule.organizationId,
          channelId: rule.channelId,
          memberId: poster.id,
          body: `${task.key} is overdue · ${task.name}`,
          kind: "event",
          meta: { event: "overdue", taskId: task.id },
        });

        return true;
      });

      if (didPost) posted += 1;
    }
  }

  return posted;
}

/** The display name of a member, for event text. */
export async function memberName(db: DbHandle, memberId: string | null) {
  if (!memberId) return null;

  const [row] = await db
    .select({ name: users.name, email: users.email })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(eq(members.id, memberId))
    .limit(1);

  return row ? row.name || row.email : null;
}

/**
 * Gives a new project its own channel, private to the people who open it, so
 * the project has a place to talk from the start. Never throws.
 */
export async function createProjectChannel(
  db: DbHandle,
  input: {
    organizationId: string;
    userId: string;
    project: { id: string; slug: string; name: string };
  },
) {
  try {
    const [member] = await db
      .select({ id: members.id })
      .from(members)
      .where(
        and(
          eq(members.userId, input.userId),
          eq(members.organizationId, input.organizationId),
        ),
      )
      .limit(1);

    if (!member) return;

    const [channel] = await db
      .insert(chatChannels)
      .values({
        organizationId: input.organizationId,
        kind: "channel",
        name: normalizeChannelName(`project-${input.project.slug}`),
        topic: input.project.name.slice(0, 250),
        visibility: "private",
        linkType: "project",
        linkId: input.project.id,
        createdByMemberId: member.id,
      })
      .onConflictDoNothing()
      .returning({ id: chatChannels.id });

    if (channel) {
      await db
        .insert(chatMembers)
        .values({ channelId: channel.id, memberId: member.id, role: "admin" })
        .onConflictDoNothing();
    }
  } catch (error) {
    console.error("[chat] could not create the project channel", error);
  }
}
