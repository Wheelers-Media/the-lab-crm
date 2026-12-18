// A day as the shop reads it: the bay's drop-offs stacked by the hour they
// arrive in, and Eric's jobs by their start time.
import { BAY_SLOTS_PER_DAY } from "../operations/metrics";
import type { Appointment } from "../types";
import { minutesIntoDay } from "./gridLayout";

export interface HourGroup {
  /** Minutes into the day the hour starts at. */
  startMin: number;
  label: string;
  bookings: Appointment[];
}

export interface StackedDay {
  groups: HourGroup[];
  /** Drop-offs in the bay that count against its spots. */
  bay: number;
  capacity: number;
  /** Spots left in the bay; negative when overbooked. */
  open: number;
}

const hourLabel = (startMin: number) => {
  const h = Math.floor(startMin / 60);
  const twelve = h % 12 || 12;
  return `${twelve} ${h < 12 ? "a.m." : "p.m."}`;
};

const countsForBay = (a: Appointment) =>
  a.resource === "detailing-bay" &&
  a.status !== "no_show" &&
  a.status !== "cancelled";

/**
 * Groups the shown bookings by the hour they start in. `all` is every booking
 * of the day, so the bay count stays true while filters hide some.
 */
export const stackDay = (
  shown: Appointment[],
  all: Appointment[] = shown,
): StackedDay => {
  const byHour = new Map<number, Appointment[]>();
  for (const a of [...shown].sort((x, y) =>
    x.start_at.localeCompare(y.start_at),
  )) {
    const startMin = Math.floor(minutesIntoDay(a.start_at) / 60) * 60;
    byHour.set(startMin, [...(byHour.get(startMin) ?? []), a]);
  }
  const bay = all.filter(countsForBay).length;
  return {
    groups: [...byHour]
      .sort(([a], [b]) => a - b)
      .map(([startMin, bookings]) => ({
        startMin,
        label: hourLabel(startMin),
        bookings,
      })),
    bay,
    capacity: BAY_SLOTS_PER_DAY,
    open: BAY_SLOTS_PER_DAY - bay,
  };
};
