import { TRPCError } from "@trpc/server";
import { and, eq, sql } from "@kyren/db/drizzle";
import { chatMembers } from "@kyren/db/schema";
import { z } from "zod";

import { channelAccess, currentMemberId, readableChannel } from "../../chat";
import { addMembersHelper, chatProcedure, uuid } from "./helpers";

export const chatMemberProcedures = {
  addMembers: chatProcedure("chat.view", {
    audit: ["chat.member_added"],
    also: ["chat.channels.manage"],
  })
    .input(
      z.object({ channelId: uuid, memberIds: z.array(uuid).min(1).max(200) }),
    )
    .mutation(async ({ ctx, input }) => {
      const access = await channelAccess(ctx, input.channelId);

      if (!access.canRead) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Channel not found.",
        });
      }

      const allowed =
        access.canManage ||
        (access.membership && access.channel.visibility === "public");

      if (!allowed || access.channel.kind !== "channel") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only channel admins can add people here.",
        });
      }

      if (access.channel.archivedAt) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This channel is archived.",
        });
      }

      const added = await addMembersHelper(
        ctx,
        input.channelId,
        input.memberIds,
      );

      if (added.length) {
        await ctx.audit.record(ctx.db, {
          action: "chat.member_added",
          target: { id: input.channelId, label: `#${access.channel.name}` },
          metadata: { count: added.length },
        });
      } else {
        ctx.audit.skipped("chat.member_added");
      }

      return { added: added.length };
    }),

  removeMember: chatProcedure("chat.view", {
    audit: ["chat.member_removed"],
    also: ["chat.channels.manage"],
  })
    .input(z.object({ channelId: uuid, memberId: uuid }))
    .mutation(async ({ ctx, input }) => {
      const access = await channelAccess(ctx, input.channelId);
      const self = input.memberId === access.memberId;

      if (
        access.channel.kind !== "channel" ||
        !access.canRead ||
        (!self && !access.canManage)
      ) {
        throw new TRPCError({
          code: access.canRead ? "FORBIDDEN" : "NOT_FOUND",
          message: access.canRead
            ? "Only channel admins can remove people."
            : "Channel not found.",
        });
      }

      if (self && !access.membership) {
        ctx.audit.skipped("chat.member_removed");
        return { ok: true };
      }

      if (access.channel.archivedAt) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This channel is archived.",
        });
      }

      await ctx.db.transaction(async (tx) => {
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${`chat-members:${input.channelId}`}, 0))`,
        );

        const admins = await tx
          .select({ memberId: chatMembers.memberId })
          .from(chatMembers)
          .where(
            and(
              eq(chatMembers.channelId, input.channelId),
              eq(chatMembers.role, "admin"),
            ),
          );

        if (
          admins.length === 1 &&
          admins[0]!.memberId === input.memberId &&
          access.channel.visibility === "private"
        ) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Make someone else a channel admin first.",
          });
        }

        const removed = await tx
          .delete(chatMembers)
          .where(
            and(
              eq(chatMembers.channelId, input.channelId),
              eq(chatMembers.memberId, input.memberId),
            ),
          )
          .returning({ id: chatMembers.id });

        if (removed.length) {
          await ctx.audit.record(tx, {
            action: "chat.member_removed",
            target: { id: input.channelId, label: `#${access.channel.name}` },
            metadata: { left: self },
          });
        } else {
          ctx.audit.skipped("chat.member_removed");
        }
      });

      return { ok: true };
    }),

  setRole: chatProcedure("chat.view", {
    audit: ["chat.member_role_changed"],
    also: ["chat.channels.manage"],
  })
    .input(
      z.object({
        channelId: uuid,
        memberId: uuid,
        role: z.enum(["admin", "member"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const access = await channelAccess(ctx, input.channelId);

      if (!access.canRead) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Channel not found.",
        });
      }

      if (!access.canManage) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only channel admins can change roles.",
        });
      }

      if (access.channel.archivedAt) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This channel is archived.",
        });
      }

      await ctx.db.transaction(async (tx) => {
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${`chat-members:${input.channelId}`}, 0))`,
        );

        if (input.role === "member") {
          const admins = await tx
            .select({ memberId: chatMembers.memberId })
            .from(chatMembers)
            .where(
              and(
                eq(chatMembers.channelId, input.channelId),
                eq(chatMembers.role, "admin"),
              ),
            );

          if (admins.length === 1 && admins[0]!.memberId === input.memberId) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "A channel needs at least one admin.",
            });
          }
        }

        const updated = await tx
          .update(chatMembers)
          .set({ role: input.role })
          .where(
            and(
              eq(chatMembers.channelId, input.channelId),
              eq(chatMembers.memberId, input.memberId),
            ),
          )
          .returning({ id: chatMembers.id });

        if (!updated.length) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "They aren't in this channel.",
          });
        }

        await ctx.audit.record(tx, {
          action: "chat.member_role_changed",
          target: { id: input.channelId, label: `#${access.channel.name}` },
          metadata: { role: input.role },
        });
      });

      return { ok: true };
    }),

  join: chatProcedure("chat.view", { audit: ["chat.member_added"] })
    .input(z.object({ channelId: uuid }))
    .mutation(async ({ ctx, input }) => {
      const access = await readableChannel(ctx, input.channelId);

      if (access.channel.archivedAt) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This channel is archived.",
        });
      }

      if (access.membership) {
        ctx.audit.skipped("chat.member_added");

        return { ok: true };
      }

      await ctx.db
        .insert(chatMembers)
        .values({ channelId: input.channelId, memberId: access.memberId })
        .onConflictDoNothing();
      await ctx.audit.record(ctx.db, {
        action: "chat.member_added",
        target: { id: input.channelId, label: `#${access.channel.name}` },
        metadata: { joined: true },
      });

      return { ok: true };
    }),

  /** The caller's own settings for a conversation. */
  setPreferences: chatProcedure("chat.view")
    .input(
      z.object({
        channelId: uuid,
        notify: z.enum(["all", "mentions", "mute"]).optional(),
        notifyReplies: z.boolean().optional(),
        mutedUntil: z.coerce.date().nullable().optional(),
        pinned: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { channelId, ...values } = input;
      const memberId = await currentMemberId(ctx);
      const definedValues = Object.fromEntries(
        Object.entries(values).filter(([, value]) => value !== undefined),
      );

      if (Object.keys(definedValues).length === 0) {
        return { ok: true };
      }

      const updated = await ctx.db
        .update(chatMembers)
        .set(definedValues)
        .where(
          and(
            eq(chatMembers.channelId, channelId),
            eq(chatMembers.memberId, memberId),
          ),
        )
        .returning({ id: chatMembers.id });

      if (!updated.length) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Join the channel first.",
        });
      }

      return { ok: true };
    }),

  markRead: chatProcedure("chat.view")
    .input(z.object({ channelId: uuid }))
    .mutation(async ({ ctx, input }) => {
      const access = await readableChannel(ctx, input.channelId);

      await ctx.db
        .update(chatMembers)
        .set({ lastReadAt: new Date() })
        .where(
          and(
            eq(chatMembers.channelId, input.channelId),
            eq(chatMembers.memberId, access.memberId),
          ),
        );

      return { ok: true };
    }),
};
