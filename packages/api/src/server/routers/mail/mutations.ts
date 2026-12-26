import { randomBytes } from "node:crypto";

import { TRPCError } from "@trpc/server";
import { and, asc, eq, inArray, isNotNull, isNull } from "@kyren/db/drizzle";
import {
  mailAutoResponders,
  mailInboxes,
  mailLabels,
  mailMessageLabels,
  mailMessages,
  mailRecipients,
  mailSignatures,
  mailTemplates,
} from "@kyren/db/schema";
import { z } from "zod";
import { currentMemberId } from "../../chat";
import { permissionProcedure } from "../../trpc";
import { uuid } from "../../zod-common";
import { procedure, draftInput, writeMessage } from "./helpers";

const labelColors = [
  "gray",
  "blue",
  "green",
  "amber",
  "red",
  "violet",
] as const;

export const mailMutationsProcedures = {
  saveDraft: procedure("mail.send")
    .input(draftInput)
    .mutation(({ ctx, input }) => writeMessage(ctx, input, false)),

  send: procedure("mail.send")
    .input(draftInput)
    .mutation(({ ctx, input }) => writeMessage(ctx, input, true)),

  /** Marks messages read/unread, starred, archived, snoozed, or trashed/restored. */
  update: procedure("mail.view")
    .input(
      z.object({
        ids: z.array(uuid).min(1).max(100),
        read: z.boolean().optional(),
        starred: z.boolean().optional(),
        archived: z.boolean().optional(),
        snoozedUntil: z.coerce.date().nullable().optional(),
        trashed: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      const now = new Date();
      const orgMsgIds = ctx.db
        .select({ id: mailMessages.id })
        .from(mailMessages)
        .where(
          and(
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            inArray(mailMessages.id, input.ids),
          ),
        );

      await ctx.db
        .update(mailRecipients)
        .set({
          ...(input.read === undefined
            ? {}
            : { readAt: input.read ? now : null }),
          ...(input.starred === undefined ? {} : { starred: input.starred }),
          ...(input.archived === undefined
            ? {}
            : { archivedAt: input.archived ? now : null }),
          ...(input.snoozedUntil === undefined
            ? {}
            : { snoozedUntil: input.snoozedUntil }),
          ...(input.trashed === undefined
            ? {}
            : { trashedAt: input.trashed ? now : null }),
        })
        .where(
          and(
            eq(mailRecipients.memberId, memberId),
            inArray(mailRecipients.messageId, orgMsgIds),
          ),
        );

      if (
        input.starred !== undefined ||
        input.trashed !== undefined ||
        input.archived !== undefined
      ) {
        await ctx.db
          .update(mailMessages)
          .set({
            ...(input.starred === undefined
              ? {}
              : { senderStarred: input.starred }),
            ...(input.archived === undefined
              ? {}
              : { senderArchivedAt: input.archived ? now : null }),
            ...(input.trashed === undefined
              ? {}
              : { senderTrashedAt: input.trashed ? now : null }),
          })
          .where(
            and(
              eq(mailMessages.senderMemberId, memberId),
              eq(mailMessages.organizationId, ctx.activeOrganization.id),
              inArray(mailMessages.id, input.ids),
            ),
          );
      }

      return { ok: true };
    }),

  /** Removes trashed messages for good (drafts are deleted outright). */
  purge: procedure("mail.view")
    .input(z.object({ ids: z.array(uuid).min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      const now = new Date();
      const orgMsgIds = ctx.db
        .select({ id: mailMessages.id })
        .from(mailMessages)
        .where(
          and(
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            inArray(mailMessages.id, input.ids),
          ),
        );

      await ctx.db
        .delete(mailMessages)
        .where(
          and(
            eq(mailMessages.senderMemberId, memberId),
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            isNull(mailMessages.sentAt),
            inArray(mailMessages.id, input.ids),
          ),
        );
      await ctx.db
        .update(mailRecipients)
        .set({ purgedAt: now })
        .where(
          and(
            eq(mailRecipients.memberId, memberId),
            isNotNull(mailRecipients.trashedAt),
            inArray(mailRecipients.messageId, orgMsgIds),
          ),
        );
      await ctx.db
        .update(mailMessages)
        .set({ senderPurgedAt: now })
        .where(
          and(
            eq(mailMessages.senderMemberId, memberId),
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            isNotNull(mailMessages.senderTrashedAt),
            inArray(mailMessages.id, input.ids),
          ),
        );

      return { ok: true };
    }),

  /** Purges all messages currently in the caller's Trash. */
  emptyTrash: procedure("mail.view").mutation(async ({ ctx }) => {
    const memberId = await currentMemberId(ctx);
    const now = new Date();
    const orgMsgIds = ctx.db
      .select({ id: mailMessages.id })
      .from(mailMessages)
      .where(eq(mailMessages.organizationId, ctx.activeOrganization.id));

    await ctx.db.transaction(async (tx) => {
      await tx
        .update(mailRecipients)
        .set({ purgedAt: now })
        .where(
          and(
            eq(mailRecipients.memberId, memberId),
            isNotNull(mailRecipients.trashedAt),
            isNull(mailRecipients.purgedAt),
            inArray(mailRecipients.messageId, orgMsgIds),
          ),
        );
      await tx
        .update(mailMessages)
        .set({ senderPurgedAt: now })
        .where(
          and(
            eq(mailMessages.senderMemberId, memberId),
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            isNotNull(mailMessages.senderTrashedAt),
            isNull(mailMessages.senderPurgedAt),
          ),
        );
    });

    return { ok: true };
  }),

  listLabels: procedure("mail.view").query(async ({ ctx }) => {
    const memberId = await currentMemberId(ctx);
    return ctx.db
      .select({
        id: mailLabels.id,
        name: mailLabels.name,
        color: mailLabels.color,
      })
      .from(mailLabels)
      .where(
        and(
          eq(mailLabels.memberId, memberId),
          eq(mailLabels.organizationId, ctx.activeOrganization.id),
        ),
      )
      .orderBy(asc(mailLabels.name));
  }),

  createLabel: procedure("mail.view")
    .input(
      z.object({
        name: z.string().trim().min(1, "Give the label a name.").max(40),
        color: z.enum(labelColors).default("gray"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      const [existing] = await ctx.db
        .select({ id: mailLabels.id })
        .from(mailLabels)
        .where(
          and(
            eq(mailLabels.memberId, memberId),
            eq(mailLabels.name, input.name),
          ),
        )
        .limit(1);

      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "You already have a label with that name.",
        });
      }

      const [created] = await ctx.db
        .insert(mailLabels)
        .values({
          organizationId: ctx.activeOrganization.id,
          memberId,
          name: input.name,
          color: input.color,
        })
        .returning({
          id: mailLabels.id,
          name: mailLabels.name,
          color: mailLabels.color,
        });

      return created!;
    }),

  deleteLabel: procedure("mail.view")
    .input(z.object({ id: uuid }))
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      await ctx.db
        .delete(mailLabels)
        .where(
          and(
            eq(mailLabels.id, input.id),
            eq(mailLabels.memberId, memberId),
            eq(mailLabels.organizationId, ctx.activeOrganization.id),
          ),
        );
      return { ok: true };
    }),

  toggleLabel: procedure("mail.view")
    .input(
      z.object({
        messageIds: z.array(uuid).min(1).max(100),
        labelId: uuid,
        apply: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      const [label] = await ctx.db
        .select({ id: mailLabels.id })
        .from(mailLabels)
        .where(
          and(
            eq(mailLabels.id, input.labelId),
            eq(mailLabels.memberId, memberId),
            eq(mailLabels.organizationId, ctx.activeOrganization.id),
          ),
        )
        .limit(1);

      if (!label) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Label not found." });
      }

      const validMsgs = await ctx.db
        .select({ id: mailMessages.id })
        .from(mailMessages)
        .where(
          and(
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            inArray(mailMessages.id, input.messageIds),
          ),
        );
      const msgIds = validMsgs.map((m) => m.id);
      if (!msgIds.length) return { ok: true };

      if (input.apply) {
        await ctx.db
          .insert(mailMessageLabels)
          .values(
            msgIds.map((messageId) => ({
              messageId,
              labelId: label.id,
              memberId,
            })),
          )
          .onConflictDoNothing();
      } else {
        await ctx.db
          .delete(mailMessageLabels)
          .where(
            and(
              eq(mailMessageLabels.labelId, label.id),
              eq(mailMessageLabels.memberId, memberId),
              inArray(mailMessageLabels.messageId, msgIds),
            ),
          );
      }

      return { ok: true };
    }),

  getSignature: procedure("mail.view").query(async ({ ctx }) => {
    const memberId = await currentMemberId(ctx);
    const [row] = await ctx.db
      .select({
        content: mailSignatures.content,
        enabled: mailSignatures.enabled,
      })
      .from(mailSignatures)
      .where(
        and(
          eq(mailSignatures.organizationId, ctx.activeOrganization.id),
          eq(mailSignatures.memberId, memberId),
        ),
      )
      .limit(1);

    return row ?? { content: "", enabled: false };
  }),

  saveSignature: procedure("mail.send")
    .input(
      z.object({
        content: z.string().max(2000),
        enabled: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      await ctx.db
        .insert(mailSignatures)
        .values({
          organizationId: ctx.activeOrganization.id,
          memberId,
          content: input.content,
          enabled: input.enabled,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [mailSignatures.organizationId, mailSignatures.memberId],
          set: {
            content: input.content,
            enabled: input.enabled,
            updatedAt: new Date(),
          },
        });

      return { ok: true };
    }),

  getInboxSettings: permissionProcedure("org.settings.update", undefined, {
    module: "mail",
  }).query(async ({ ctx }) => {
    const [existing] = await ctx.db
      .select()
      .from(mailInboxes)
      .where(eq(mailInboxes.organizationId, ctx.activeOrganization.id))
      .limit(1);

    if (existing) {
      return {
        token: existing.token,
        enabled: existing.enabled,
        defaultMemberId: existing.defaultMemberId,
        replyToAddress: existing.replyToAddress ?? "",
      };
    }

    const memberId = await currentMemberId(ctx);
    const token = randomBytes(24).toString("hex");
    await ctx.db
      .insert(mailInboxes)
      .values({
        organizationId: ctx.activeOrganization.id,
        token,
        enabled: false,
        defaultMemberId: memberId,
      })
      .onConflictDoNothing();

    const [row] = await ctx.db
      .select()
      .from(mailInboxes)
      .where(eq(mailInboxes.organizationId, ctx.activeOrganization.id))
      .limit(1);

    return {
      token: row!.token,
      enabled: row!.enabled,
      defaultMemberId: row!.defaultMemberId,
      replyToAddress: row!.replyToAddress ?? "",
    };
  }),

  updateInboxSettings: permissionProcedure("org.settings.update", undefined, {
    module: "mail",
    audit: ["mail.inbox_changed"],
  })
    .input(
      z.object({
        enabled: z.boolean(),
        defaultMemberId: uuid.nullable(),
        replyToAddress: z
          .union([z.literal(""), z.string().trim().email().max(254)])
          .default(""),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const token = randomBytes(24).toString("hex");
      await ctx.db.transaction(async (tx) => {
        await tx
          .insert(mailInboxes)
          .values({
            organizationId: ctx.activeOrganization.id,
            token,
            enabled: input.enabled,
            defaultMemberId: input.defaultMemberId,
            replyToAddress: input.replyToAddress || null,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: mailInboxes.organizationId,
            set: {
              enabled: input.enabled,
              defaultMemberId: input.defaultMemberId,
              replyToAddress: input.replyToAddress || null,
              updatedAt: new Date(),
            },
          });

        await ctx.audit.record(tx, {
          action: "mail.inbox_changed",
          target: {
            id: ctx.activeOrganization.id,
            label: input.enabled ? "turned on" : "turned off",
          },
        });
      });

      return { ok: true };
    }),

  rotateInboxToken: permissionProcedure("org.settings.update", undefined, {
    module: "mail",
    audit: ["mail.inbox_changed"],
  }).mutation(async ({ ctx }) => {
    const token = randomBytes(24).toString("hex");
    await ctx.db.transaction(async (tx) => {
      await tx
        .insert(mailInboxes)
        .values({
          organizationId: ctx.activeOrganization.id,
          token,
          enabled: false,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: mailInboxes.organizationId,
          set: { token, updatedAt: new Date() },
        });

      await ctx.audit.record(tx, {
        action: "mail.inbox_changed",
        target: {
          id: ctx.activeOrganization.id,
          label: "replaced the address",
        },
      });
    });
    return { token };
  }),

  cancelSchedule: procedure("mail.send")
    .input(z.object({ id: uuid }))
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      const [row] = await ctx.db
        .update(mailMessages)
        .set({ scheduledFor: null, updatedAt: new Date() })
        .where(
          and(
            eq(mailMessages.id, input.id),
            eq(mailMessages.organizationId, ctx.activeOrganization.id),
            eq(mailMessages.senderMemberId, memberId),
            isNull(mailMessages.sentAt),
          ),
        )
        .returning({ id: mailMessages.id });

      if (!row) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Scheduled message not found.",
        });
      }
      return { ok: true };
    }),

  listTemplates: procedure("mail.view").query(async ({ ctx }) => {
    const memberId = await currentMemberId(ctx);
    return ctx.db
      .select({
        id: mailTemplates.id,
        name: mailTemplates.name,
        subject: mailTemplates.subject,
        body: mailTemplates.body,
      })
      .from(mailTemplates)
      .where(
        and(
          eq(mailTemplates.organizationId, ctx.activeOrganization.id),
          eq(mailTemplates.memberId, memberId),
        ),
      )
      .orderBy(asc(mailTemplates.name));
  }),

  createTemplate: procedure("mail.send")
    .input(
      z.object({
        name: z.string().trim().min(1, "Give the template a name.").max(60),
        subject: z.string().max(300).default(""),
        body: z.string().max(50_000).default(""),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      const [created] = await ctx.db
        .insert(mailTemplates)
        .values({
          organizationId: ctx.activeOrganization.id,
          memberId,
          name: input.name,
          subject: input.subject,
          body: input.body,
        })
        .returning({
          id: mailTemplates.id,
          name: mailTemplates.name,
          subject: mailTemplates.subject,
          body: mailTemplates.body,
        });
      return created!;
    }),

  deleteTemplate: procedure("mail.send")
    .input(z.object({ id: uuid }))
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      await ctx.db
        .delete(mailTemplates)
        .where(
          and(
            eq(mailTemplates.id, input.id),
            eq(mailTemplates.organizationId, ctx.activeOrganization.id),
            eq(mailTemplates.memberId, memberId),
          ),
        );
      return { ok: true };
    }),

  getAutoResponder: procedure("mail.view").query(async ({ ctx }) => {
    const memberId = await currentMemberId(ctx);
    const [row] = await ctx.db
      .select({
        enabled: mailAutoResponders.enabled,
        subject: mailAutoResponders.subject,
        body: mailAutoResponders.body,
        startsAt: mailAutoResponders.startsAt,
        endsAt: mailAutoResponders.endsAt,
      })
      .from(mailAutoResponders)
      .where(
        and(
          eq(mailAutoResponders.organizationId, ctx.activeOrganization.id),
          eq(mailAutoResponders.memberId, memberId),
        ),
      )
      .limit(1);

    return row
      ? {
          enabled: row.enabled,
          subject: row.subject,
          body: row.body,
          startsAt: row.startsAt ? row.startsAt.toISOString() : null,
          endsAt: row.endsAt ? row.endsAt.toISOString() : null,
        }
      : {
          enabled: false,
          subject: "Out of office",
          body: "",
          startsAt: null,
          endsAt: null,
        };
  }),

  saveAutoResponder: procedure("mail.send")
    .input(
      z.object({
        enabled: z.boolean(),
        subject: z.string().trim().max(120).default("Out of office"),
        body: z.string().max(10_000),
        startsAt: z.coerce.date().nullable().optional(),
        endsAt: z.coerce.date().nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);
      await ctx.db
        .insert(mailAutoResponders)
        .values({
          organizationId: ctx.activeOrganization.id,
          memberId,
          enabled: input.enabled,
          subject: input.subject || "Out of office",
          body: input.body,
          startsAt: input.startsAt ?? null,
          endsAt: input.endsAt ?? null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            mailAutoResponders.organizationId,
            mailAutoResponders.memberId,
          ],
          set: {
            enabled: input.enabled,
            subject: input.subject || "Out of office",
            body: input.body,
            startsAt: input.startsAt ?? null,
            endsAt: input.endsAt ?? null,
            updatedAt: new Date(),
          },
        });
      return { ok: true };
    }),
};
