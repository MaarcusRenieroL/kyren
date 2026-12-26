import { TRPCError } from "@trpc/server";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
} from "@kyren/db/drizzle";
import {
  calendarEvents,
  chatChannels,
  employees,
  leaveRequests,
  meetingAttendees,
  meetings,
  members,
  tasks,
  users,
} from "@kyren/db/schema";
import { z } from "zod";
import { holdsOwn } from "../../access";
import { currentMemberId, readableChannelIds } from "../../chat";
import { safeTimeZone, zonedDay, zonedDayStart } from "../../../time-zone";
import { isoDate } from "../../zod-common";
import {
  DAY,
  MAX_RANGE_DAYS,
  MAX_EVENTS,
  MAX_SERIES,
  MAX_ITEMS,
  uuid,
  procedure,
  eventInput,
  assertUntil,
  assertOccurrence,
  skipDay,
  dayBefore,
  endSeriesBefore,
  manageable,
} from "./helpers";
import {
  occurrenceDay,
  occurrences,
  repeatKinds,
  type RepeatKind,
} from "../../recurrence";

export const calendarSeriesProcedures = {
  skipOccurrence: procedure(
    "calendar.view",
    ["calendar.event_updated"],
    ["calendar.manage_own", "calendar.manage_any"],
  )
    .input(z.object({ id: uuid, startsAt: z.coerce.date() }))
    .mutation(async ({ ctx, input }) => {
      const event = await manageable(ctx, input.id);
      const start = assertOccurrence(event, input.startsAt);

      await ctx.db.transaction(async (tx) => {
        await skipDay(tx, event.id, start);
        await ctx.audit.record(tx, {
          action: "calendar.event_updated",
          target: { id: event.id, label: event.title },
          metadata: { skipped: start },
        });
      });

      return { id: event.id };
    }),

  /**
   * Changes one occurrence only: it leaves the series and becomes an event of
   * its own with the new details, in one step.
   */
  detachOccurrence: procedure(
    "calendar.view",
    ["calendar.event_updated", "calendar.event_created"],
    ["calendar.manage_own", "calendar.manage_any"],
  )
    .input(z.object({ id: uuid, startsAt: z.coerce.date(), data: eventInput }))
    .mutation(async ({ ctx, input }) => {
      const event = await manageable(ctx, input.id);
      const start = assertOccurrence(event, input.startsAt);

      const id = await ctx.db.transaction(async (tx) => {
        await skipDay(tx, event.id, start);

        const [row] = await tx
          .insert(calendarEvents)
          .values({
            ...input.data,
            // A single event now, on the series' own clock.
            repeat: null,
            repeatUntil: null,
            timeZone: event.timeZone,
            organizationId: ctx.activeOrganization.id,
            // Still the series owner's event, whoever moved it.
            createdByMemberId: event.createdByMemberId,
          })
          .returning({ id: calendarEvents.id });

        await ctx.audit.record(tx, {
          action: "calendar.event_updated",
          target: { id: event.id, label: event.title },
          metadata: { detached: start, into: row!.id },
        });
        await ctx.audit.record(tx, {
          action: "calendar.event_created",
          target: { id: row!.id, label: input.data.title },
        });

        return row!.id;
      });

      return { id };
    }),

  /**
   * Changes an occurrence and every one after it: the series stops the day
   * before, and a new series with the new details carries on from there.
   * From the first occurrence it is the same as changing the whole series.
   */
  splitSeries: procedure(
    "calendar.view",
    ["calendar.event_updated", "calendar.event_created"],
    ["calendar.manage_own", "calendar.manage_any"],
  )
    .input(z.object({ id: uuid, startsAt: z.coerce.date(), data: eventInput }))
    .mutation(async ({ ctx, input }) => {
      const event = await manageable(ctx, input.id);
      const day = assertOccurrence(event, input.startsAt);
      const data = { ...input.data, timeZone: undefined };

      assertUntil(data, event.timeZone);

      const newStartDay = occurrenceDay(
        { allDay: data.allDay, timeZone: event.timeZone },
        data.startsAt,
      );
      if (newStartDay < day) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "The new start date can't be before the occurrence you are changing.",
        });
      }

      const nextSkippedFor = (skippedList: string[]) =>
        !data.repeat || data.repeat !== event.repeat
          ? []
          : skippedList.filter(
              (skipped) =>
                skipped >= newStartDay &&
                (!data.repeatUntil || skipped <= data.repeatUntil),
            );

      if (day === occurrenceDay(event, event.startsAt)) {
        await ctx.db.transaction(async (tx) => {
          const [current] = await tx
            .select({
              id: calendarEvents.id,
              skipped: calendarEvents.skipped,
            })
            .from(calendarEvents)
            .where(
              and(
                eq(calendarEvents.id, event.id),
                eq(calendarEvents.organizationId, ctx.activeOrganization.id),
              ),
            )
            .for("update")
            .limit(1);

          if (!current) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Event not found.",
            });
          }

          await tx
            .update(calendarEvents)
            .set({
              ...data,
              skipped: nextSkippedFor(current.skipped),
              updatedAt: new Date(),
            })
            .where(eq(calendarEvents.id, current.id));
          await ctx.audit.record(tx, {
            action: "calendar.event_updated",
            target: { id: current.id, label: input.data.title },
          });
        });

        return { id: event.id };
      }

      const id = await ctx.db.transaction(async (tx) => {
        const ended = await endSeriesBefore(tx, event.id, day);
        const [row] = await tx
          .insert(calendarEvents)
          .values({
            ...data,
            timeZone: event.timeZone,
            // Days already taken out of the series stay out.
            skipped: nextSkippedFor(ended.skipped),
            organizationId: ctx.activeOrganization.id,
            createdByMemberId: event.createdByMemberId,
          })
          .returning({ id: calendarEvents.id });

        await ctx.audit.record(tx, {
          action: "calendar.event_updated",
          target: { id: event.id, label: event.title },
          metadata: { endsBefore: day, continuedBy: row!.id },
        });
        await ctx.audit.record(tx, {
          action: "calendar.event_created",
          target: { id: row!.id, label: input.data.title },
        });

        return row!.id;
      });

      return { id };
    }),

  /**
   * Deletes an occurrence and every one after it. From the first occurrence
   * that is the whole series.
   */
  endSeries: procedure(
    "calendar.view",
    ["calendar.event_updated", "calendar.event_deleted"],
    ["calendar.manage_own", "calendar.manage_any"],
  )
    .input(z.object({ id: uuid, startsAt: z.coerce.date() }))
    .mutation(async ({ ctx, input }) => {
      const event = await manageable(ctx, input.id);
      const day = assertOccurrence(event, input.startsAt);
      const beforeDay = dayBefore(day);
      const hasRemaining =
        day !== occurrenceDay(event, event.startsAt) &&
        occurrences(
          {
            startsAt: event.startsAt,
            endsAt: event.endsAt,
            repeat: event.repeat as RepeatKind,
            repeatUntil: beforeDay,
            timeZone: event.allDay ? "UTC" : event.timeZone,
            skipped: event.skipped,
          },
          new Date(event.startsAt.getTime() - 1),
          input.startsAt,
          1,
        ).length > 0;

      await ctx.db.transaction(async (tx) => {
        if (!hasRemaining) {
          const [deleted] = await tx
            .delete(calendarEvents)
            .where(
              and(
                eq(calendarEvents.id, event.id),
                eq(calendarEvents.organizationId, ctx.activeOrganization.id),
              ),
            )
            .returning({ id: calendarEvents.id });

          if (!deleted) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Event not found.",
            });
          }

          await ctx.audit.record(tx, {
            action: "calendar.event_deleted",
            target: { id: deleted.id, label: event.title },
          });

          return;
        }

        await endSeriesBefore(tx, event.id, day);
        await ctx.audit.record(tx, {
          action: "calendar.event_updated",
          target: { id: event.id, label: event.title },
          metadata: { endsBefore: day },
        });
      });

      return { id: event.id };
    }),

  remove: procedure(
    "calendar.view",
    ["calendar.event_deleted"],
    ["calendar.manage_own", "calendar.manage_any"],
  )
    .input(z.object({ id: uuid }))
    .mutation(async ({ ctx, input }) => {
      const event = await manageable(ctx, input.id);

      await ctx.db.transaction(async (tx) => {
        const [deleted] = await tx
          .delete(calendarEvents)
          .where(
            and(
              eq(calendarEvents.id, event.id),
              eq(calendarEvents.organizationId, ctx.activeOrganization.id),
            ),
          )
          .returning({ id: calendarEvents.id });

        if (!deleted) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Event not found.",
          });
        }

        await ctx.audit.record(tx, {
          action: "calendar.event_deleted",
          target: { id: deleted.id, label: event.title },
        });
      });

      return { id: event.id };
    }),
};
