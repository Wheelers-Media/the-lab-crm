import { describe, expect, it } from "vitest";

import type { Appointment } from "../types";
import { boardDays } from "./weekBoard";

const booking = (over: Partial<Appointment>): Appointment =>
  ({
    id: 1,
    title: "Detail",
    status: "booked",
    resource: "detailing-bay",
    start_at: "2026-12-18T16:00:00Z",
    ...over,
  }) as Appointment;

describe("boardDays", () => {
  // A Thursday afternoon in Fort St. John
  const now = new Date("2026-12-17T22:00:00Z");

  it("runs over the weekend to the next open days", () => {
    expect(boardDays([], now).map((d) => d.key)).toEqual([
      "2026-12-17",
      "2026-12-18",
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
    ]);
  });

  it("starts on Monday when opened at the weekend", () => {
    const saturday = new Date("2026-12-19T20:00:00Z");

    expect(boardDays([], saturday)[0].key).toBe("2026-12-21");
    expect(boardDays([], saturday)).toHaveLength(5);
  });

  it("counts the spots left, and cancelled bookings free theirs", () => {
    const days = boardDays(
      [
        booking({}),
        booking({ id: 2, status: "cancelled" }),
        booking({ id: 3, resource: "eric" }),
      ],
      now,
    );

    expect(days[1]).toMatchObject({ free: 1 });
    expect(days[1].eric).toHaveLength(1);
  });

  it("never shows fewer than no spots when a day is overbooked", () => {
    const days = boardDays(
      [1, 2, 3].map((id) => booking({ id })),
      now,
    );

    expect(days[1].free).toBe(0);
    expect(days[1].bay).toHaveLength(3);
  });
});
