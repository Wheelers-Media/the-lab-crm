import { describe, expect, it } from "vitest";

import {
  HOLD_KEY,
  holdEvent,
  holdsForDay,
  planHolds,
  shopWeekdays,
  wantedHolds,
} from "./bookingHolds.ts";
import type { CalendarEvent, Resource } from "./googleCalendar.ts";

const DAY = "2026-12-17";

let n = 0;
const job = (
  resource: Resource,
  start: string,
  end: string,
  over: Record<string, unknown> = {},
): CalendarEvent => ({
  resource,
  event: {
    id: `e${(n += 1)}`,
    status: "confirmed",
    summary: "Dolly Apsassin",
    start: { dateTime: `${DAY}T${start}:00-07:00` },
    end: { dateTime: `${DAY}T${end}:00-07:00` },
    ...over,
  },
});

const calcom = (resource: Resource, start: string, end: string) =>
  job(resource, start, end, { iCalUID: "abc@Cal.com" });

const minutes = (holds: { minute: number }[]) => holds.map((h) => h.minute);

describe("holdsForDay", () => {
  it("holds nothing on a day with no jobs", () => {
    expect(holdsForDay(DAY, "detailing", [])).toEqual([]);
  });

  it("leaves one drop-off open when one job was typed in as 8 to 9", () => {
    const events = [job("detailing-bay", "08:00", "09:00")];
    expect(minutes(holdsForDay(DAY, "detailing", events))).toEqual([0]);
  });

  it("holds both drop-offs once two jobs are typed in", () => {
    const events = [
      job("detailing-bay", "08:00", "09:00"),
      job("detailing-bay", "08:00", "09:00"),
    ];
    expect(minutes(holdsForDay(DAY, "detailing", events))).toEqual([0, 30]);
  });

  it("holds the slot a hand-typed 15 minute job was put in", () => {
    const events = [job("detailing-bay", "08:30", "08:45")];
    expect(minutes(holdsForDay(DAY, "detailing", events))).toEqual([30]);
  });

  it("does not let one department's jobs close the other's drop-offs", () => {
    const events = [
      job("eric", "08:00", "09:00"),
      job("eric", "08:00", "09:00"),
    ];
    expect(holdsForDay(DAY, "detailing", events)).toEqual([]);
    expect(minutes(holdsForDay(DAY, "eric", events))).toEqual([15, 45]);
  });

  it("leaves Cal.com to block its own booking and holds the other slot after a typed-in job", () => {
    const events = [
      calcom("detailing-bay", "08:00", "08:15"),
      job("detailing-bay", "08:00", "09:00"),
    ];
    expect(minutes(holdsForDay(DAY, "detailing", events))).toEqual([30]);
  });

  it("holds nothing more when Cal.com has one booking and a slot is still free", () => {
    const events = [calcom("detailing-bay", "08:30", "08:45")];
    expect(holdsForDay(DAY, "detailing", events)).toEqual([]);
  });

  it("counts an online booking for Eric on the department its time belongs to", () => {
    // Cal.com writes both departments' bookings to the Detailing Bay calendar
    const events = [
      calcom("detailing-bay", "08:15", "08:30"),
      job("eric", "08:00", "09:00"),
    ];
    expect(holdsForDay(DAY, "detailing", events)).toEqual([]);
    expect(minutes(holdsForDay(DAY, "eric", events))).toEqual([45]);
  });

  it("ignores cancelled, free, all-day and out-of-window entries", () => {
    const events = [
      job("detailing-bay", "08:00", "09:00", { status: "cancelled" }),
      job("detailing-bay", "08:00", "09:00", { transparency: "transparent" }),
      job("detailing-bay", "14:00", "15:00"),
      {
        resource: "detailing-bay" as const,
        event: {
          id: "allday",
          status: "confirmed",
          start: { date: DAY },
          end: { date: "2026-12-18" },
        },
      },
    ];
    expect(holdsForDay(DAY, "detailing", events)).toEqual([]);
  });

  it("holds every drop-off under a long Closed entry", () => {
    const events = [job("eric", "07:00", "17:00", { summary: "Closed" })];
    expect(minutes(holdsForDay(DAY, "eric", events))).toEqual([15, 45]);
  });
});

describe("planHolds", () => {
  const existing = (key: string, id: string) => ({
    id,
    status: "confirmed",
    extendedProperties: { private: { [HOLD_KEY]: key } },
  });

  it("adds missing holds, keeps current ones and removes stale and duplicate ones", () => {
    const wanted = wantedHolds([DAY], [job("detailing-bay", "08:00", "09:00")]);
    const plan = planHolds(wanted, [
      existing(`${DAY}|detailing|30`, "stale"),
      existing("not-ours-shape", "other"),
      { id: "hand-made", status: "confirmed" },
    ]);
    expect(plan.create).toEqual([
      { day: DAY, department: "detailing", minute: 0 },
    ]);
    expect(plan.remove).toEqual(["stale", "other"]);

    const steady = planHolds(wanted, [
      existing(`${DAY}|detailing|0`, "keep"),
      existing(`${DAY}|detailing|0`, "dupe"),
    ]);
    expect(steady).toEqual({ create: [], remove: ["dupe"] });
  });
});

describe("holdEvent", () => {
  it("blocks 15 minutes at the slot time, Fort St. John time", () => {
    const event = holdEvent({ day: DAY, department: "eric", minute: 45 });
    expect(event.summary).toBe("Booked up: Eric 8:45 a.m.");
    expect(event.start).toEqual({ dateTime: "2026-12-17T15:45:00.000Z" });
    expect(event.end).toEqual({ dateTime: "2026-12-17T16:00:00.000Z" });
  });
});

describe("shopWeekdays", () => {
  it("lists weekdays only, in shop time", () => {
    // Friday 11 p.m. in Fort St. John is already Saturday in UTC
    const days = shopWeekdays(new Date("2026-12-12T06:00:00Z"), 4);
    expect(days).toEqual(["2026-12-11", "2026-12-14"]);
  });
});
