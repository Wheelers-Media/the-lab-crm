// Bookings that look wrong: one customer in twice on a day, or more cars
// dropped off than the detailing bay takes.
import { activeAppointments, BAY_SLOTS_PER_DAY } from "../operations/metrics";
import {
  addDays,
  formatShopDay,
  formatShopTime,
  shopDayKey,
} from "../operations/shopTime";
import type { Appointment } from "../types";

export const BOOKING_RULES = {
  /** How far ahead the checks look, in days. */
  ahead: 21,
  /** Bookings by the same customer this close count as entered twice. */
  twiceWithinMinutes: 120,
} as const;

export interface TwiceQuestion {
  kind: "twice";
  key: string;
  day: string;
  bookings: Appointment[];
  reasons: string[];
  /** Same kind of booking close together: most likely typed in twice. */
  likelyMistake: boolean;
}

export interface OverbookedQuestion {
  kind: "overbooked";
  key: string;
  day: string;
  booked: number;
  capacity: number;
  /** The next open day the extra cars could go to. */
  moveTo: { day: string; open: number } | null;
}

const who = (a: Appointment) =>
  a.contact_id != null
    ? `c${a.contact_id}`
    : `t${a.title
        .toLowerCase()
        .replace(/[^a-z]+/g, " ")
        .trim()}`;

const PLACE = { "detailing-bay": "the detailing bay", eric: "Eric" } as const;
const placeOf = (a: Appointment) =>
  PLACE[a.resource as keyof typeof PLACE] ?? "the shop";

const isWeekday = (key: string) => {
  const day = new Date(`${key}T12:00:00Z`).getUTCDay();
  return day > 0 && day < 6;
};

const upcoming = (appointments: Appointment[], now: Date) => {
  const today = shopDayKey(now);
  const last = addDays(today, BOOKING_RULES.ahead);
  return activeAppointments(appointments).filter((a) => {
    const day = shopDayKey(a.start_at);
    return day >= today && day <= last && a.status !== "no_show";
  });
};

export const twiceQuestions = (
  appointments: Appointment[],
  now: Date,
): TwiceQuestion[] => {
  const groups = new Map<string, Appointment[]>();
  for (const a of upcoming(appointments, now)) {
    const key = `${shopDayKey(a.start_at)}|${who(a)}`;
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  return [...groups.values()]
    .filter((list) => list.length > 1)
    .map((list) => {
      const bookings = [...list].sort((a, b) =>
        a.start_at.localeCompare(b.start_at),
      );
      const day = shopDayKey(bookings[0].start_at);
      const samePlace = new Set(bookings.map((b) => b.resource)).size === 1;
      const minutes =
        (new Date(bookings[bookings.length - 1].start_at).getTime() -
          new Date(bookings[0].start_at).getTime()) /
        60_000;
      const close = minutes <= BOOKING_RULES.twiceWithinMinutes;
      const reasons = [
        bookings[0].contact_id != null ? "Same customer" : "Same name on both",
        `${formatShopDay(day, { weekday: "short", month: "short", day: "numeric" })} at ${bookings.map((b) => formatShopTime(b.start_at)).join(" and ")}`,
        samePlace
          ? `Both with ${placeOf(bookings[0])}`
          : `With ${bookings.map(placeOf).join(" and ")}`,
      ];
      return {
        kind: "twice" as const,
        key: `twice:${bookings.map((b) => b.id).join(",")}`,
        day,
        bookings,
        reasons,
        likelyMistake: samePlace && close,
      };
    })
    .sort(
      (a, b) =>
        Number(b.likelyMistake) - Number(a.likelyMistake) ||
        a.day.localeCompare(b.day),
    );
};

export const overbookedQuestions = (
  appointments: Appointment[],
  now: Date,
): OverbookedQuestion[] => {
  const bay = upcoming(appointments, now).filter(
    (a) => a.resource === "detailing-bay",
  );
  const perDay = bay.reduce(
    (map, a) =>
      map.set(
        shopDayKey(a.start_at),
        (map.get(shopDayKey(a.start_at)) ?? 0) + 1,
      ),
    new Map<string, number>(),
  );
  const openOn = (day: string) => BAY_SLOTS_PER_DAY - (perDay.get(day) ?? 0);
  return [...perDay]
    .filter(([, n]) => n > BAY_SLOTS_PER_DAY)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, booked]) => {
      const next = Array.from({ length: 14 }, (_, i) =>
        addDays(day, i + 1),
      ).find((d) => isWeekday(d) && openOn(d) > 0);
      return {
        kind: "overbooked" as const,
        key: `overbooked:${day}:${booked}`,
        day,
        booked,
        capacity: BAY_SLOTS_PER_DAY,
        moveTo: next ? { day: next, open: openOn(next) } : null,
      };
    });
};
