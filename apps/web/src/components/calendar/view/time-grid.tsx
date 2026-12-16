"use client";

import { Button } from "@kyren/ui/shadcn/button";
import { addDays, sameDay, startOfDay } from "../dates";
import type { CalendarEventItem } from "../event-dialog";
import { colorClass, eventsOn, HOUR, timeFormat } from "./calendar-helpers";

type PositionedEvent = {
  event: CalendarEventItem;
  top: number;
  height: number;
  col: number;
  totalCols: number;
};

function wallHourOnDay(
  ms: number,
  day: Date,
  dayStart: number,
  dayEnd: number,
) {
  if (ms <= dayStart) return 0;
  if (ms >= dayEnd) return 24;
  const d = new Date(ms);
  if (!sameDay(d, day)) return ms < dayStart ? 0 : 24;
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

function layoutTimedEvents(
  dayEvents: CalendarEventItem[],
  day: Date,
  dayStart: number,
  dayEnd: number,
): PositionedEvent[] {
  const items = dayEvents
    .map((event) => {
      const s = Math.max(+new Date(event.startsAt), dayStart);
      const e = Math.min(+new Date(event.endsAt), dayEnd);
      const sHour = wallHourOnDay(s, day, dayStart, dayEnd);
      const eHour = wallHourOnDay(e, day, dayStart, dayEnd);
      const top = sHour * HOUR;
      const height = Math.max((eHour - sHour) * HOUR, 20);
      // Use a minimum visual span so concurrent zero-minute events get separate columns.
      const visualEnd = Math.max(e, s + 15 * 60_000);
      return { event, s, visualEnd, top, height };
    })
    .sort((a, b) => a.s - b.s || b.visualEnd - a.visualEnd);

  const result: PositionedEvent[] = [];
  let cluster: typeof items = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    if (cluster.length === 0) return;
    const colEnds: number[] = [];
    const assigned = cluster.map((item) => {
      let col = colEnds.findIndex((end) => end <= item.s);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(item.visualEnd);
      } else {
        colEnds[col] = item.visualEnd;
      }
      return { item, col };
    });
    const totalCols = Math.max(colEnds.length, 1);
    for (const { item, col } of assigned) {
      result.push({
        event: item.event,
        top: item.top,
        height: item.height,
        col,
        totalCols,
      });
    }
    cluster = [];
    clusterEnd = -Infinity;
  };

  for (const item of items) {
    if (cluster.length > 0 && item.s >= clusterEnd) {
      flush();
    }
    cluster.push(item);
    if (item.visualEnd > clusterEnd) clusterEnd = item.visualEnd;
  }
  flush();

  return result;
}

export function TimeGrid({
  days,
  events,
  today,
  canCreate = true,
  onSlot,
  onEvent,
}: {
  days: Date[];
  events: CalendarEventItem[];
  today: Date;
  canCreate?: boolean;
  onSlot: (day: Date, hour: number) => void;
  onEvent: (event: CalendarEventItem) => void;
}) {
  const cols = {
    gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))`,
  };
  const hours = Array.from({ length: 24 }, (_, h) => h);

  return (
    <div className="overflow-x-auto rounded-xl border border-hairline">
      <div className="min-w-[36rem]">
        <div className="grid border-b border-hairline bg-sunken" style={cols}>
          <div />
          {days.map((day) => (
            <div
              key={+day}
              className={`px-2 py-1.5 text-xs font-medium ${sameDay(day, today) ? "text-ink" : "text-ink-2"}`}
            >
              {day.toLocaleDateString(undefined, {
                weekday: "short",
                day: "numeric",
              })}
            </div>
          ))}
        </div>

        <div className="grid border-b border-hairline" style={cols}>
          <div className="px-1 py-1 text-right text-[10px] text-ink-3">
            All day
          </div>
          {days.map((day) => (
            <div
              key={+day}
              className="flex flex-col gap-0.5 border-l border-hairline p-1"
            >
              {eventsOn(events, day)
                .filter((e) => e.allDay)
                .map((event) => (
                  <Button
                    variant="custom"
                    key={`${event.id}-${event.startsAt}`}
                    type="button"
                    onClick={() => onEvent(event)}
                    className={`truncate rounded border px-1.5 py-0.5 text-left text-xs ${colorClass(event.color)}`}
                  >
                    {event.title}
                  </Button>
                ))}
            </div>
          ))}
        </div>

        <div className="relative grid" style={cols}>
          <div>
            {hours.map((h) => (
              <div
                key={h}
                style={{ height: HOUR }}
                className="pr-1 text-right text-[10px] text-ink-3"
              >
                {h === 0
                  ? ""
                  : timeFormat
                      .format(new Date(2000, 0, 1, h))
                      .replace(":00", "")}
              </div>
            ))}
          </div>
          {days.map((day) => {
            const dayStartDate = startOfDay(day);
            const dayStart = +dayStartDate;
            const dayEnd = +addDays(dayStartDate, 1);
            const timed = layoutTimedEvents(
              eventsOn(events, day).filter((e) => !e.allDay),
              day,
              dayStart,
              dayEnd,
            );
            return (
              <div key={+day} className="relative border-l border-hairline">
                {hours.map((h) =>
                  canCreate ? (
                    <Button
                      variant="custom"
                      key={h}
                      type="button"
                      aria-label={`New event ${day.toDateString()} ${h}:00`}
                      style={{ height: HOUR }}
                      onClick={() => onSlot(day, h)}
                      className="block w-full border-b border-hairline/60 hover:bg-sunken"
                    />
                  ) : (
                    <div
                      key={h}
                      style={{ height: HOUR }}
                      className="block w-full border-b border-hairline/60"
                    />
                  ),
                )}
                {timed.map(({ event, top, height, col, totalCols }) => (
                  <Button
                    variant="custom"
                    key={`${event.id}-${event.startsAt}`}
                    type="button"
                    onClick={() => onEvent(event)}
                    style={{
                      top,
                      height,
                      left: `calc(${(col / totalCols) * 100}% + 2px)`,
                      width: `calc(${(1 / totalCols) * 100}% - 4px)`,
                    }}
                    className={`absolute overflow-hidden rounded border px-1.5 py-0.5 text-left text-xs ${colorClass(event.color)}`}
                  >
                    <span className="font-medium">{event.title}</span>
                    <br />
                    {timeFormat.format(new Date(event.startsAt))}
                  </Button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
