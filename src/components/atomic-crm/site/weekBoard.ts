import { activeAppointments, BAY_SLOTS_PER_DAY } from "../operations/metrics";
import { addDays, shopDayKey } from "../operations/shopTime";
import type { Appointment } from "../types";

export interface BoardDay {
  key: string;
  /** Detailing drop-offs. */
  bay: Appointment[];
  /** Drop-off spots nobody has taken, never below 0. */
  free: number;
  /** Tint, lighting, tuning and installs. */
  eric: Appointment[];
}

const isWeekday = (key: string): boolean => {
  const day = new Date(`${key}T12:00:00Z`).getUTCDay();
  return day > 0 && day < 6;
};

/** The next open days from today, with who is in and what is left. */
export const boardDays = (
  appointments: Appointment[],
  now: Date,
  count = 5,
): BoardDay[] => {
  const today = shopDayKey(now);
  const active = activeAppointments(appointments);
  const on = (key: string, resource: Appointment["resource"]) =>
    active
      .filter((a) => a.resource === resource && shopDayKey(a.start_at) === key)
      .sort((a, b) => a.start_at.localeCompare(b.start_at));
  return Array.from({ length: count + 4 }, (_, i) => addDays(today, i))
    .filter(isWeekday)
    .slice(0, count)
    .map((key) => {
      const bay = on(key, "detailing-bay");
      return {
        key,
        bay,
        free: Math.max(0, BAY_SLOTS_PER_DAY - bay.length),
        eric: on(key, "eric"),
      };
    });
};
