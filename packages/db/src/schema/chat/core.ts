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
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import { members, organizations } from "../auth";

/**
 * A conversation: a named channel, or a direct message between two or more
 * people (`kind = "dm"`, no name). A channel can be linked to a team or a
 * project; a project channel turns that project's task keys into links.
 */
export const chatChannels = pgTable(
  "chatChannel",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),

    kind: text("kind").notNull().default("channel"),
    /** Lowercase, numbers and dashes; unique per organization. Null for DMs. */
    name: text("name"),
    topic: text("topic"),
    description: text("description"),
    /** "public": anyone in the organization can find and join it. */
    visibility: text("visibility").notNull().default("public"),
    /** "team" or "project", with the id in `linkId`. */
    linkType: text("linkType"),
    linkId: uuid("linkId"),
    /**
     * Opened from a task, doc or project's "Discuss" button: anyone who can
     * see the item may join. A channel merely linked to an item is not one.
     */
    discussion: boolean("discussion").notNull().default(false),

    createdByMemberId: uuid("createdByMemberId").references(() => members.id, {
      onDelete: "set null",
    }),
    /** A short shared note shown above the messages. */
    canvas: text("canvas"),
    /** Messages older than this many days are purged by the daily job. */
    retentionDays: integer("retentionDays"),
    archivedAt: timestamp("archivedAt"),
    lastMessageAt: timestamp("lastMessageAt"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("chat_channel_name_idx").on(table.organizationId, table.name),
    index("chat_channel_org_kind_idx").on(table.organizationId, table.kind),
    index("chat_channel_link_idx").on(table.linkType, table.linkId),
  ],
);

/** Who is in a conversation, their role there and what they've read. */
export const chatMembers = pgTable(
  "chatMember",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    channelId: uuid("channelId")
      .notNull()
      .references(() => chatChannels.id, { onDelete: "cascade" }),
    memberId: uuid("memberId")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),

    /** "admin" runs the channel; "member" takes part. */
    role: text("role").notNull().default("member"),
    /** "all", "mentions" or "mute". */
    notify: text("notify").notNull().default("all"),
    notifyReplies: boolean("notifyReplies").notNull().default(true),
    mutedUntil: timestamp("mutedUntil"),
    /** Kept at the top of the person's list. */
    pinned: boolean("pinned").notNull().default(false),
    lastReadAt: timestamp("lastReadAt").notNull().defaultNow(),
    /** Last time they were typing here; shown for a few seconds. */
    typingAt: timestamp("typingAt"),

    joinedAt: timestamp("joinedAt").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("chat_member_unique_idx").on(table.channelId, table.memberId),
    index("chat_member_member_idx").on(table.memberId),
  ],
);

/**
 * One message. Replies point at the first message of their thread with
 * `parentId`. `clientId` lets a message queued offline be sent twice without
 * showing up twice.
 */
export const chatMessages = pgTable(
  "chatMessage",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    channelId: uuid("channelId")
      .notNull()
      .references(() => chatChannels.id, { onDelete: "cascade" }),
    authorMemberId: uuid("authorMemberId").references(() => members.id, {
      onDelete: "set null",
    }),
    parentId: uuid("parentId").references((): AnyPgColumn => chatMessages.id, {
      onDelete: "cascade",
    }),
    clientId: text("clientId"),

    body: text("body").notNull(),
    /** "message", "poll", "event" (an activity feed post) or "huddle". */
    kind: text("kind").notNull().default("message"),
    /** The message this one was forwarded from. */
    forwardedFromId: uuid("forwardedFromId").references(
      (): AnyPgColumn => chatMessages.id,
      { onDelete: "set null" },
    ),
    /** Structured data for non-text kinds, e.g. the task behind an event. */
    meta: jsonb("meta").$type<Record<string, unknown>>(),

    pinnedAt: timestamp("pinnedAt"),
    pinnedByMemberId: uuid("pinnedByMemberId").references(() => members.id, {
      onDelete: "set null",
    }),
    editedAt: timestamp("editedAt"),
    deletedAt: timestamp("deletedAt"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
  },
  (table) => [
    index("chat_message_org_idx").on(table.organizationId),
    index("chat_message_author_idx").on(table.authorMemberId),
    index("chat_message_channel_created_idx").on(
      table.channelId,
      table.createdAt,
    ),
    index("chat_message_parent_idx").on(table.parentId),
    index("chat_message_forwarded_idx").on(table.forwardedFromId),
    uniqueIndex("chat_message_client_idx").on(
      table.authorMemberId,
      table.clientId,
    ),
  ],
);

export const chatReactions = pgTable(
  "chatReaction",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messageId: uuid("messageId")
      .notNull()
      .references(() => chatMessages.id, { onDelete: "cascade" }),
    memberId: uuid("memberId")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    emoji: text("emoji").notNull(),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("chat_reaction_unique_idx").on(
      table.messageId,
      table.memberId,
      table.emoji,
    ),
  ],
);

export type ChatChannel = typeof chatChannels.$inferSelect;
export type ChatMember = typeof chatMembers.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;
