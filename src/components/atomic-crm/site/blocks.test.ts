import { describe, expect, it } from "vitest";

import type { Order } from "../types";
import {
  blocksIn,
  layLane,
  orderBlocks,
  pulseDays,
  serviceBlocks,
  totalOf,
} from "./blocks";
import type { ServiceSale } from "./serviceModel";

const order = (over: Partial<Order>): Order =>
  ({
    id: 1,
    total: 100,
    refunded_amount: 0,
    ordered_at: "2026-12-10T18:00:00Z",
    cancelled_at: null,
    is_deposit: false,
    ...over,
  }) as Order;

const sale = (over: Partial<ServiceSale>): ServiceSale => ({
  service: "detailing",
  name: "Detail",
  amount: 100,
  units: 1,
  orderId: 1,
  at: "2026-12-10T18:00:00Z",
  ...over,
});

describe("orderBlocks", () => {
  it("puts an order on the side most of its money came from", () => {
    const [block] = orderBlocks(
      [order({ total: 500 })],
      [sale({ amount: 100 }), sale({ service: "exhaust", amount: 400 })],
    );

    expect(block.side).toBe("parts");
    expect(block.amount).toBe(500);
  });

  it("keeps an order no page claims, so the total still adds up", () => {
    const [block] = orderBlocks([order({ total: 50 })], []);

    expect(block).toMatchObject({ side: "other", amount: 50 });
  });

  it("takes refunds off and leaves out deposits and cancelled orders", () => {
    const blocks = orderBlocks(
      [
        order({ total: 300, refunded_amount: 100 }),
        order({ id: 2, is_deposit: true }),
        order({ id: 3, cancelled_at: "2026-12-11T00:00:00Z" }),
      ],
      [],
    );

    expect(blocks.map((b) => b.amount)).toEqual([200]);
  });
});

describe("serviceBlocks", () => {
  it("counts only these services' share of an order", () => {
    const blocks = serviceBlocks(
      [
        sale({ amount: 100 }),
        sale({ amount: 50 }),
        sale({ service: "tint", amount: 400 }),
      ],
      ["detailing"],
    );

    expect(blocks).toHaveLength(1);
    expect(totalOf(blocks)).toBe(150);
  });
});

describe("layLane", () => {
  it("starts each block where the one before it ended", () => {
    const blocks = serviceBlocks(
      [
        sale({ orderId: 2, amount: 70, at: "2026-12-12T18:00:00Z" }),
        sale({ orderId: 1, amount: 30 }),
      ],
      ["detailing"],
    );

    expect(layLane(blocks).map((b) => [b.id, b.from])).toEqual([
      [1, 0],
      [2, 30],
    ]);
  });
});

describe("blocksIn", () => {
  it("drops fully refunded orders, which have nothing to draw", () => {
    const blocks = orderBlocks(
      [order({ refunded_amount: 100 }), order({ id: 2 })],
      [],
    );
    const range = {
      start: new Date("2026-12-01T00:00:00Z"),
      end: new Date("2027-01-01T00:00:00Z"),
    };

    expect(blocksIn(blocks, range).map((b) => b.id)).toEqual([2]);
  });
});

describe("pulseDays", () => {
  it("shows quiet days as zero and files a late sale on the shop's day", () => {
    const blocks = orderBlocks(
      // 11:30 pm on Dec 10 in Fort St. John
      [order({ ordered_at: "2026-12-11T06:30:00Z" })],
      [sale({})],
    );

    const days = pulseDays(blocks, new Date("2026-12-12T20:00:00Z"), 3);

    expect(days.map((d) => [d.key, d.boutique])).toEqual([
      ["2026-12-10", 100],
      ["2026-12-11", 0],
      ["2026-12-12", 0],
    ]);
  });
});
