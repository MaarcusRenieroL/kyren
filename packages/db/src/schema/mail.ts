import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { members, organizations } from "./auth";
import { files } from "./file";

/**
 * A message between people in an organization. A row with no `sentAt` is the
 * sender's draft and is invisible to its recipients.
 */
export const mailMessages = pgTable(
  "mailMessage",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    senderMemberId: uuid("senderMemberId").references(() => members.id, {
      onDelete: "set null",
    }),
    /** The first message of the conversation (itself for a new one). */
    threadId: uuid("threadId").notNull(),

    subject: text("subject").notNull().default(""),
    body: text("body").notNull().default(""),

    senderStarred: boolean("senderStarred").notNull().default(false),
    senderArchivedAt: timestamp("senderArchivedAt"),
    senderTrashedAt: timestamp("senderTrashedAt"),
    senderPurgedAt: timestamp("senderPurgedAt"),

    externalFromEmail: text("externalFromEmail"),
    externalFromName: text("externalFromName"),
    externalMessageId: text("externalMessageId"),
    externalTo: text("externalTo").array().notNull().default([]),
    externalCc: text("externalCc").array().notNull().default([]),
    externalBcc: text("externalBcc").array().notNull().default([]),

    scheduledFor: timestamp("scheduledFor"),
    isAutoReply: boolean("isAutoReply").notNull().default(false),

    sentAt: timestamp("sentAt"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [
    index("mail_message_thread_idx").on(table.threadId),
    index("mail_message_sender_idx").on(table.senderMemberId),
    index("mail_message_org_idx").on(table.organizationId),
    index("mail_message_ext_id_idx").on(
      table.organizationId,
      table.externalMessageId,
    ),
  ],
);

/** One recipient of a message, with their own read, star and trash state. */
export const mailRecipients = pgTable(
  "mailRecipient",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    messageId: uuid("messageId")
      .notNull()
      .references(() => mailMessages.id, { onDelete: "cascade" }),
    memberId: uuid("memberId")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),

    kind: text("kind").notNull().default("to"),
    readAt: timestamp("readAt"),
    starred: boolean("starred").notNull().default(false),
    archivedAt: timestamp("archivedAt"),
    snoozedUntil: timestamp("snoozedUntil"),
    trashedAt: timestamp("trashedAt"),
    purgedAt: timestamp("purgedAt"),
  },
  (table) => [
    index("mail_recipient_member_idx").on(table.memberId),
    index("mail_recipient_message_idx").on(table.messageId),
    uniqueIndex("mail_recipient_unique_idx").on(
      table.messageId,
      table.memberId,
      table.kind,
    ),
  ],
);

export type MailMessage = typeof mailMessages.$inferSelect;

/** Files attached to a message, in the order they were added. */
export const mailAttachments = pgTable(
  "mailAttachment",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messageId: uuid("messageId")
      .notNull()
      .references(() => mailMessages.id, { onDelete: "cascade" }),
    fileId: uuid("fileId")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (table) => [
    index("mail_attachment_message_idx").on(table.messageId),
    index("mail_attachment_file_idx").on(table.fileId),
  ],
);

/** Personal labels a member uses to organize their mail. */
export const mailLabels = pgTable(
  "mailLabel",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    memberId: uuid("memberId")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color").notNull().default("gray"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
  },
  (table) => [
    index("mail_label_member_idx").on(table.memberId),
    uniqueIndex("mail_label_member_name_idx").on(table.memberId, table.name),
  ],
);

/** Labels attached to a message by a specific member. */
export const mailMessageLabels = pgTable(
  "mailMessageLabel",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messageId: uuid("messageId")
      .notNull()
      .references(() => mailMessages.id, { onDelete: "cascade" }),
    labelId: uuid("labelId")
      .notNull()
      .references(() => mailLabels.id, { onDelete: "cascade" }),
    memberId: uuid("memberId")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("mail_message_label_msg_idx").on(table.messageId),
    index("mail_message_label_lbl_idx").on(table.labelId),
    uniqueIndex("mail_message_label_unique_idx").on(
      table.messageId,
      table.labelId,
    ),
  ],
);

/** Per-member email signature appended to new messages/replies. */
export const mailSignatures = pgTable(
  "mailSignature",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    memberId: uuid("memberId")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    content: text("content").notNull().default(""),
    enabled: boolean("enabled").notNull().default(false),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("mail_signature_org_member_idx").on(
      table.organizationId,
      table.memberId,
    ),
  ],
);

/** Organization inbound webhook configuration for receiving external emails. */
export const mailInboxes = pgTable("mailInbox", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organizationId")
    .notNull()
    .unique()
    .references(() => organizations.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  enabled: boolean("enabled").notNull().default(false),
  defaultMemberId: uuid("defaultMemberId").references(() => members.id, {
    onDelete: "set null",
  }),
  replyToAddress: text("replyToAddress"),
  createdAt: timestamp("createdAt").notNull().defaultNow(),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
});

/** Reusable email templates owned by a member. */
export const mailTemplates = pgTable(
  "mailTemplate",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    memberId: uuid("memberId")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    subject: text("subject").notNull().default(""),
    body: text("body").notNull().default(""),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [index("mail_template_member_idx").on(table.memberId)],
);

/** Out-of-office / vacation auto-responder settings per member. */
export const mailAutoResponders = pgTable(
  "mailAutoResponder",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organizationId")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    memberId: uuid("memberId")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(false),
    subject: text("subject").notNull().default("Out of office"),
    body: text("body").notNull().default(""),
    startsAt: timestamp("startsAt"),
    endsAt: timestamp("endsAt"),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("mail_auto_responder_org_member_idx").on(
      table.organizationId,
      table.memberId,
    ),
  ],
);
