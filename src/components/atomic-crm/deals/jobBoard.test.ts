import { describe, expect, it } from "vitest";

import type { Appointment, Deal, Order } from "../types";
import { boardColumns } from "./jobBoard";

const NOW = new Date("2026-12-18T19:00:00Z");
const deal = (over: Partial<Deal>): Deal =>
  ({
    id: 1,
    name: "Job",
    stage: "booked",
    amount: 500,
    work_status: null,
    updated_at: "2026-12-17T00:00:00Z",
    ...over,
  }) as Deal;
const booking = (over: Partial<Appointment>): Appointment =>
  ({
    id: 1,
    deal_id: 1,
    status: "booked",
    resource: "detailing-bay",
    start_at: "2026-12-22T15:00:00Z",
    end_at: "2026-12-22T16:00:00Z",
    ...over,
  }) as Appointment;
const paid = (over: Partial<Order>): Order =>
  ({
    id: 1,
    deal_id: 1,
    financial_status: "paid",
    is_deposit: false,
    cancelled_at: null,
    ordered_at: "2026-12-12T00:00:00Z",
    line_items: [{ name: "Interior detail", quantity: 1, price: 249 }],
    ...over,
  }) as Order;
const column = (cols: ReturnType<typeof boardColumns>, id: string) =>
  cols.find((c) => c.id === id);

describe("boardColumns", () => {
  it("puts a job whose booking passed and is paid under Paid, not Booked", () => {
    // Arrange
    const deals = [deal({ id: 1 }), deal({ id: 2, amount: 300 })];
    const appointments = [
      booking({
        deal_id: 1,
        start_at: "2026-12-10T15:00:00Z",
        end_at: "2026-12-10T16:00:00Z",
      }),
      booking({ id: 2, deal_id: 2 }),
    ];

    // Act
    const cols = boardColumns(deals, appointments, [paid({})], NOW);

    // Assert
    expect(column(cols, "paid")?.jobs.map((j) => j.deal.id)).toEqual([1]);
    expect(column(cols, "booked")).toMatchObject({ total: 300 });
  });

  it("keeps old pickups off the board and hides Shipped when empty", () => {
    const cols = boardColumns(
      [
        deal({
          id: 1,
          stage: "won",
          work_status: "picked_up",
          work_status_changed_at: "2026-10-01T00:00:00Z",
        }),
        deal({
          id: 2,
          stage: "won",
          work_status: "picked_up",
          work_status_changed_at: "2026-12-15T00:00:00Z",
        }),
      ],
      [],
      [],
      NOW,
    );

    expect(column(cols, "picked_up")?.jobs.map((j) => j.deal.id)).toEqual([2]);
    expect(column(cols, "shipped")).toBeUndefined();
  });
});
