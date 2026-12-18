import { describe, expect, it } from "vitest";

import type { Appointment } from "../types";
import { stackDay } from "./dayStack";

const booking = (over: Partial<Appointment>): Appointment =>
  ({
    id: 1,
    title: "Booking",
    resource: "detailing-bay",
    status: "booked",
    start_at: "2026-12-15T15:00:00Z",
    end_at: "2026-12-15T16:00:00Z",
    ...over,
  }) as Appointment;

describe("stackDay", () => {
  it("stacks drop-offs in the same hour one under another", () => {
    // Arrange: three cars inside the 8 a.m. window, one job at 1 p.m.
    const day = [
      booking({ id: 1, start_at: "2026-12-15T15:00:00Z" }),
      booking({ id: 2, start_at: "2026-12-15T15:30:00Z" }),
      booking({ id: 3, start_at: "2026-12-15T15:15:00Z" }),
      booking({ id: 4, resource: "eric", start_at: "2026-12-15T20:00:00Z" }),
    ];

    // Act
    const stacked = stackDay(day);

    // Assert
    expect(stacked.groups.map((g) => g.label)).toEqual(["8 a.m.", "1 p.m."]);
    expect(stacked.groups[0].bookings.map((b) => b.id)).toEqual([1, 3, 2]);
  });

  it("counts the bay from every booking, even ones a filter hides", () => {
    const all = [
      booking({ id: 1 }),
      booking({ id: 2 }),
      booking({ id: 3 }),
      booking({ id: 4, status: "no_show" }),
    ];

    const stacked = stackDay([all[0]], all);

    expect(stacked).toMatchObject({ bay: 3, capacity: 2, open: -1 });
    expect(stacked.groups).toHaveLength(1);
  });
});
