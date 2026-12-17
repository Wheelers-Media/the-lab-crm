import { describe, expect, it } from "vitest";

import type { Appointment, Deal, Order } from "../types";
import {
  openJobs,
  ordersByWeekday,
  serviceFigures,
  serviceOf,
  serviceSales,
  topSellers,
  upcomingBookings,
} from "./serviceModel";

const DECEMBER = {
  start: new Date("2026-12-01T07:00:00Z"),
  end: new Date("2027-01-01T07:00:00Z"),
};

const order = (
  id: number,
  lines: Array<[string, number]>,
  extra: Partial<Order> = {},
) =>
  ({
    id,
    currency: "CAD",
    total: lines.reduce((s, [, price]) => s + price, 0),
    refunded_amount: 0,
    line_items: lines.map(([name, price]) => ({ name, price, quantity: 1 })),
    categories: [],
    is_deposit: false,
    ordered_at: "2026-12-10T20:00:00Z",
    cancelled_at: null,
    ...extra,
  }) as unknown as Order;

describe("serviceOf", () => {
  it.each([
    ["De-Luxx Signature - Large", "detailing"],
    ["The Monthly Signature membership", "detailing"],
    ["Headlight Restoration", "detailing"],
    ["Ceramic Tint - Front roll-ups", "tint"],
    ["SxS Ceramic Tint", "sxs"],
    ["LED light bar", "lighting"],
    ["EZ LYNK Auto Agent 3", "power"],
    ["2017-2025 Duramax 4 inch exhaust", "exhaust"],
    ["Powerstroke EGR kit", "egr"],
    ["Cummins CCV reroute", "ccv"],
    ["Gridiron winch bumper", "gridiron"],
    ["THE LAB hoodie", "merch"],
    ["Shop rate", null],
    ["The Lab Gift Card", null],
  ])("files %s under %s", (name, service) => {
    expect(serviceOf(name)).toBe(service);
  });
});

describe("serviceSales", () => {
  it("splits an order between pages and takes refunds off in proportion", () => {
    const sales = serviceSales([
      order(
        1,
        [
          ["Standard Signature detail", 300],
          ["Ceramic Tint", 100],
        ],
        { refunded_amount: 200 },
      ),
    ]);

    expect(serviceFigures(sales, ["detailing"], DECEMBER).amount).toBe(150);
    expect(serviceFigures(sales, ["tint"], DECEMBER).amount).toBe(50);
  });

  it("leaves out deposits and cancelled orders", () => {
    const line: Array<[string, number]> = [["De-Luxx detail", 500]];

    expect(
      serviceSales([
        order(1, line, { is_deposit: true }),
        order(2, line, { cancelled_at: "2026-12-11T00:00:00Z" }),
      ]),
    ).toEqual([]);
  });
});

describe("serviceFigures", () => {
  it("counts orders once and has no average when nothing sold", () => {
    const sales = serviceSales([
      order(1, [
        ["De-Luxx detail", 400],
        ["Headlight Restoration", 100],
      ]),
      order(2, [["De-Luxx detail", 400]], {
        ordered_at: "2026-11-10T20:00:00Z",
      }),
    ]);

    expect(serviceFigures(sales, ["detailing"], DECEMBER)).toEqual({
      amount: 500,
      orders: 1,
      units: 2,
      average: 500,
    });
    expect(serviceFigures(sales, ["tint"], DECEMBER).average).toBeNull();
  });
});

describe("topSellers", () => {
  it("adds up repeat sales and lists the biggest first", () => {
    const sales = serviceSales([
      order(1, [["Standard detail", 200]]),
      order(2, [["Standard detail", 200]]),
      order(3, [["De-Luxx detail", 300]]),
    ]);

    expect(topSellers(sales, ["detailing"], DECEMBER)).toEqual([
      { name: "Standard detail", amount: 400, units: 2 },
      { name: "De-Luxx detail", amount: 300, units: 1 },
    ]);
  });
});

describe("upcomingBookings", () => {
  it("keeps future bookings for the page, soonest first", () => {
    const booking = (id: number, title: string, start_at: string, extra = {}) =>
      ({
        id,
        title,
        start_at,
        status: "booked",
        resource: "eric",
        ...extra,
      }) as unknown as Appointment;
    const from = new Date("2026-12-17T07:00:00Z");

    const found = upcomingBookings(
      [
        booking(1, "De-Luxx Signature", "2026-12-20T15:00:00Z"),
        booking(2, "Drop-off", "2026-12-18T15:00:00Z", {
          resource: "detailing-bay",
        }),
        booking(3, "De-Luxx Signature", "2026-12-10T15:00:00Z"),
        booking(4, "Ceramic tint", "2026-12-19T15:00:00Z"),
        booking(5, "De-Luxx Signature", "2026-12-21T15:00:00Z", {
          status: "cancelled",
        }),
      ],
      "detailing",
      from,
    );

    expect(found.map((a) => a.id)).toEqual([2, 1]);
  });
});

describe("openJobs", () => {
  it("leaves out finished, archived and other work", () => {
    const job = (id: number, extra: object) =>
      ({
        id,
        category: "detailing",
        stage: "quoted",
        created_at: "2026-12-01T00:00:00Z",
        ...extra,
      }) as unknown as Deal;

    const found = openJobs(
      [
        job(1, {}),
        job(2, { stage: "won" }),
        job(3, { archived_at: "2026-12-02T00:00:00Z" }),
        job(4, { category: "tuning" }),
      ],
      ["detailing", "membership"],
    );

    expect(found.map((d) => d.id)).toEqual([1]);
  });
});

describe("ordersByWeekday", () => {
  it("counts each order once on its shop day and hides a quiet weekend", () => {
    const sales = serviceSales([
      order(1, [
        ["De-Luxx detail", 400],
        ["Headlight Restoration", 100],
      ]),
      // 1 a.m. Friday in London is still Thursday in Fort St. John
      order(2, [["De-Luxx detail", 400]], {
        ordered_at: "2026-12-11T01:00:00Z",
      }),
    ]);

    expect(ordersByWeekday(sales, "detailing")).toEqual([
      { day: "Mon", orders: 0 },
      { day: "Tue", orders: 0 },
      { day: "Wed", orders: 0 },
      { day: "Thu", orders: 2 },
      { day: "Fri", orders: 0 },
    ]);
  });
});
