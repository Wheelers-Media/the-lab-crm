// Keeps online booking (Cal.com) to two drop-offs a day per department, even
// though most jobs are typed straight into Google Calendar as 8 to 9 a.m.
//
// Cal.com checks only "THE LAB | Booking holds" for conflicts. This module
// works out which 15-minute drop-off slots that calendar must hold busy:
//
//  - Detailing drop-offs are 8:00 and 8:30, Eric's are 8:15 and 8:45.
//  - Every job in the 8 to 9 window on the department's own calendar counts,
//    whether it was typed in by hand or booked online. A Cal.com booking
//    counts for the department its start time belongs to (Cal.com writes
//    both departments' bookings to the Detailing Bay calendar).
//  - Cal.com already blocks the slots of its own bookings, so only the other
//    slots are held: as many as it takes to leave (2 - jobs) open.
//  - A long entry (4 hours or more) across the window, such as "Closed",
//    holds every slot that department has that day.
//
// Hand-typed jobs are never changed. Anyone can still add a third job by hand.
// Pure functions, no Deno or network imports, so vitest runs them in Node.
import {
  type CalendarEvent,
  type GoogleEvent,
  isCalcomEvent,
  type Resource,
} from "./googleCalendar.ts";

export type Department = "detailing" | "eric";

export const DAILY_LIMIT = 2;
export const SLOT_MINUTES = 15;
/** Fort St. John keeps UTC-7 all year (no daylight saving). */
const SHOP_OFFSET = "-07:00";
const WINDOW_START = "08:00";
const WINDOW_END = "09:00";
/** An entry this long across the window closes the department for the day. */
const CLOSED_MINUTES = 240;
/** Marks the events this module made, so it only ever removes its own. */
export const HOLD_KEY = "labHold";

/** Drop-off slots, in minutes after 8:00. */
export const DEPARTMENTS: Record<
  Department,
  { resource: Resource; label: string; slots: number[] }
> = {
  detailing: { resource: "detailing-bay", label: "Detailing", slots: [0, 30] },
  eric: { resource: "eric", label: "Eric", slots: [15, 45] },
};

export type Hold = { day: string; department: Department; minute: number };

export const holdKey = (h: Hold) => `${h.day}|${h.department}|${h.minute}`;

const at = (day: string, time: string) =>
  Date.parse(`${day}T${time}:00${SHOP_OFFSET}`);

const slotStart = (day: string, minute: number) =>
  at(day, WINDOW_START) + minute * 60_000;

/** Weekdays (Mon to Fri) from `from` for `count` days, as YYYY-MM-DD shop dates. */
export const shopWeekdays = (from: Date, count: number): string[] => {
  const shopNow = new Date(from.getTime() - 7 * 3_600_000);
  const days: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const d = new Date(shopNow.getTime() + i * 86_400_000);
    const weekday = d.getUTCDay();
    if (weekday !== 0 && weekday !== 6) days.push(d.toISOString().slice(0, 10));
  }
  return days;
};

const isBusy = (event: GoogleEvent) =>
  event.status !== "cancelled" &&
  event.transparency !== "transparent" &&
  Boolean(event.start?.dateTime && event.end?.dateTime);

const span = (event: GoogleEvent) => ({
  start: Date.parse(event.start!.dateTime!),
  end: Date.parse(event.end!.dateTime!),
});

/** Which department a Cal.com booking belongs to, from its start time. */
const calcomDepartment = (
  day: string,
  start: number,
  resource: Resource,
): Department => {
  const minute = Math.round((start - at(day, WINDOW_START)) / 60_000);
  for (const [name, dept] of Object.entries(DEPARTMENTS)) {
    if (dept.slots.includes(minute)) return name as Department;
  }
  return resource === "eric" ? "eric" : "detailing";
};

/** The slots one department must hold on one day. */
export const holdsForDay = (
  day: string,
  department: Department,
  events: CalendarEvent[],
): Hold[] => {
  const dept = DEPARTMENTS[department];
  const windowStart = at(day, WINDOW_START);
  const windowEnd = at(day, WINDOW_END);

  let jobs = 0;
  let closed = false;
  const takenByCalcom = new Set<number>();
  const handTypedStarts = new Set<number>();

  for (const { event, resource } of events) {
    if (!isBusy(event)) continue;
    const { start, end } = span(event);
    if (start >= windowEnd || end <= windowStart) continue;

    if (isCalcomEvent(event)) {
      if (calcomDepartment(day, start, resource) !== department) continue;
      jobs += 1;
      takenByCalcom.add(Math.round((start - windowStart) / 60_000));
      continue;
    }
    if (resource !== dept.resource) continue;
    if (end - start >= CLOSED_MINUTES * 60_000) closed = true;
    jobs += 1;
    handTypedStarts.add(Math.round((start - windowStart) / 60_000));
  }

  const open = dept.slots.filter((m) => !takenByCalcom.has(m));
  const free = closed ? 0 : Math.max(0, DAILY_LIMIT - jobs);
  const toHold = Math.max(0, open.length - free);
  // Hold the slot a hand-typed job was put in first, then the earliest
  const ordered = [...open].sort(
    (a, b) =>
      Number(!handTypedStarts.has(a)) - Number(!handTypedStarts.has(b)) ||
      a - b,
  );
  return ordered
    .slice(0, toHold)
    .sort((a, b) => a - b)
    .map((minute) => ({ day, department, minute }));
};

/** Every hold needed over the given days, for both departments. */
export const wantedHolds = (days: string[], events: CalendarEvent[]): Hold[] =>
  days.flatMap((day) =>
    (Object.keys(DEPARTMENTS) as Department[]).flatMap((d) =>
      holdsForDay(day, d, events),
    ),
  );

/** What to add to, and remove from, the holds calendar. */
export const planHolds = (
  wanted: Hold[],
  existing: GoogleEvent[],
): { create: Hold[]; remove: string[] } => {
  const wantedKeys = new Set(wanted.map(holdKey));
  const seen = new Set<string>();
  const remove: string[] = [];
  for (const event of existing) {
    const key = event.extendedProperties?.private?.[HOLD_KEY];
    if (!key || event.status === "cancelled") continue;
    if (wantedKeys.has(key) && !seen.has(key)) seen.add(key);
    else remove.push(event.id);
  }
  return { create: wanted.filter((h) => !seen.has(holdKey(h))), remove };
};

const clock = (minute: number) => `8:${String(minute).padStart(2, "0")} a.m.`;

/** The Google event for one hold. */
export const holdEvent = (hold: Hold): Record<string, unknown> => {
  const start = new Date(slotStart(hold.day, hold.minute));
  const end = new Date(start.getTime() + SLOT_MINUTES * 60_000);
  return {
    summary: `Booked up: ${DEPARTMENTS[hold.department].label} ${clock(hold.minute)}`,
    description:
      "Added by THE LAB CRM so online booking stops at 2 a day. It updates itself every few minutes; there is no need to edit it.",
    start: { dateTime: start.toISOString() },
    end: { dateTime: end.toISOString() },
    transparency: "opaque",
    reminders: { useDefault: false },
    extendedProperties: { private: { [HOLD_KEY]: holdKey(hold) } },
  };
};
