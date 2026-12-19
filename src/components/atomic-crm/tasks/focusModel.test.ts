import { describe, expect, it } from "vitest";

import type { Deal, Order, ShopifyCheckout, Task } from "../types";
import {
  amountInText,
  askFor,
  customerValue,
  focusQueue,
  onTheTable,
  shopValue,
} from "./focusModel";

const NOW = new Date("2026-12-18T19:00:00Z");
const task = (over: Partial<Task>): Task =>
  ({
    id: 1,
    contact_id: 1,
    type: "follow-up",
    text: "Follow up on quote",
    due_date: "2026-12-16T00:00:00Z",
    done_date: null,
    ...over,
  }) as Task;
const deal = (over: Partial<Deal>): Deal =>
  ({
    id: 1,
    name: "Job",
    stage: "quoted",
    amount: 500,
    contact_ids: [1],
    created_at: "2026-12-01T00:00:00Z",
    archived_at: null,
    ...over,
  }) as Deal;
const order = (over: Partial<Order>): Order =>
  ({
    id: 1,
    contact_id: 1,
    total: 400,
    refunded_amount: 0,
    is_deposit: false,
    cancelled_at: null,
    financial_status: "paid",
    ordered_at: "2025-12-18T00:00:00Z",
    ...over,
  }) as Order;

describe("focusQueue", () => {
  it("puts the biggest fresh job first and stale small ones last", () => {
    // Arrange: a $4,000 quote due yesterday, a $200 one three months late
    const tasks = [
      task({ id: 1, contact_id: 1, due_date: "2026-09-10T00:00:00Z" }),
      task({ id: 2, contact_id: 2, due_date: "2026-12-17T00:00:00Z" }),
    ];
    const deals = [
      deal({ id: 1, contact_ids: [1], amount: 200 }),
      deal({ id: 2, contact_ids: [2], amount: 4000 }),
    ];

    // Act
    const queue = focusQueue(tasks, deals, NOW);

    // Assert
    expect(queue.map((q) => q.task.id)).toEqual([2, 1]);
    expect(queue[0]).toMatchObject({ value: 4000, daysLate: 1 });
  });

  it("reads a cart amount from the task when there is no open job", () => {
    const queue = focusQueue(
      [
        task({
          type: "call",
          text: "Abandoned cart $2,100.00. Call about the order.",
        }),
      ],
      [deal({ stage: "won" })],
      NOW,
    );

    expect(queue[0]).toMatchObject({ value: 2100, deal: null });
    expect(amountInText("No money here")).toBe(0);
  });

  it("leaves finished tasks out", () => {
    expect(focusQueue([task({ done_date: "2026-12-17" })], [], NOW)).toEqual(
      [],
    );
  });
});

describe("askFor", () => {
  it("asks each kind of task the question that closes it", () => {
    expect(askFor({ type: "follow-up" }).answers.map((a) => a.label)).toEqual([
      "We built it",
      "Quote it again",
      "Ghosted",
    ]);
    expect(askFor({ type: "deposit" }).question).toMatch(/deposit/);
    expect(askFor({ type: "unknown" }).question).toBe("Is this done?");
  });
});

describe("money", () => {
  it("adds a customer's paid orders and how long they've been with the shop", () => {
    const value = customerValue(
      { id: 1, first_seen: "2025-06-01T00:00:00Z" },
      [
        order({ id: 1, total: 400 }),
        order({ id: 2, total: 1000, refunded_amount: 100 }),
        order({ id: 3, is_deposit: true, total: 50 }),
        order({ id: 4, contact_id: 2, total: 999 }),
      ],
      NOW,
    );

    expect(value).toEqual({ spent: 1300, orders: 2, months: 12 });
  });

  it("averages what a paying customer spends and how many come back", () => {
    const value = shopValue([
      order({ id: 1, contact_id: 1, total: 400 }),
      order({ id: 2, contact_id: 1, total: 600 }),
      order({ id: 3, contact_id: 2, total: 200 }),
    ]);

    expect(value).toEqual({ averageCustomer: 600, repeatShare: 0.5 });
  });

  it("counts open jobs and one cart per customer as money on the table", () => {
    const cart = (over: Partial<ShopifyCheckout>) =>
      ({
        checkout_token: "a",
        contact_id: 1,
        total: 300,
        completed_at: null,
        checkout_updated_at: "2026-12-10T00:00:00Z",
        ...over,
      }) as ShopifyCheckout;

    const table = onTheTable(
      [deal({ amount: 1000 }), deal({ id: 2, stage: "booked", amount: 5000 })],
      [
        cart({ checkout_token: "a", total: 300 }),
        cart({
          checkout_token: "b",
          total: 450,
          checkout_updated_at: "2026-12-12T00:00:00Z",
        }),
        cart({
          checkout_token: "c",
          contact_id: 2,
          total: 100,
          completed_at: "2026-12-12",
        }),
      ],
    );

    expect(table).toEqual({ total: 1450, jobs: 1000, carts: 450 });
  });
});
