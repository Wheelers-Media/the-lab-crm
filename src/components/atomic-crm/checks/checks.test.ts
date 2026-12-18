import { describe, expect, it } from "vitest";

import type { Appointment, Deal, Order } from "../types";
import { overbookedQuestions, twiceQuestions } from "./bookings";
import { journeyOf } from "./jobJourney";
import { isPartsOnly, partsOnlyQuestions } from "./jobs";
import { type PersonLike, peopleQuestions } from "./people";

const person = (over: Partial<PersonLike>): PersonLike =>
  ({
    id: 1,
    first_name: "Corey",
    last_name: "Allan",
    phone_jsonb: [],
    email_jsonb: [],
    first_seen: "2026-01-01T00:00:00Z",
    ...over,
  }) as PersonLike;

describe("peopleQuestions", () => {
  it("asks when two profiles share a phone, and keeps the older one", () => {
    const [q] = peopleQuestions([
      person({
        id: 2,
        first_seen: "2026-05-01",
        phone_jsonb: [{ number: "250-555-0101", type: "Work" }],
      }),
      person({
        id: 1,
        phone_jsonb: [{ number: "(250) 555 0101", type: "Work" }],
      }),
    ]);

    expect(q.keep.id).toBe(1);
    expect(q.reasons).toContain("Same phone, (250) 555-0101");
    expect(q.reasons).toContain("Same first and last name");
  });

  it("does not ask on a shared name alone", () => {
    expect(peopleQuestions([person({ id: 1 }), person({ id: 2 })])).toEqual([]);
  });

  it("ignores the shop's own number, which sits on many profiles", () => {
    const shop = [{ number: "250 261 9502", type: "Work" as const }];
    expect(
      peopleQuestions([
        person({ id: 1, first_name: "A", phone_jsonb: shop }),
        person({ id: 2, first_name: "B", phone_jsonb: shop }),
      ]),
    ).toEqual([]);
  });

  it("puts three profiles of one person in one question", () => {
    const email = (e: string) => [{ email: e, type: "Work" as const }];
    const qs = peopleQuestions([
      person({ id: 1, email_jsonb: email("cory@x.ca") }),
      person({
        id: 2,
        email_jsonb: email("CORY@x.ca"),
        phone_jsonb: [{ number: "2505550102", type: "Work" }],
      }),
      person({
        id: 3,
        first_name: "Cory",
        phone_jsonb: [{ number: "2505550102", type: "Work" }],
      }),
    ]);

    expect(qs).toHaveLength(1);
    expect(qs[0].people.map((p) => p.id)).toEqual([1, 2, 3]);
  });
});

const booking = (over: Partial<Appointment>): Appointment =>
  ({
    id: 1,
    title: "Gareth Paddock",
    contact_id: 7,
    status: "booked",
    resource: "detailing-bay",
    start_at: "2026-12-22T15:00:00Z",
    end_at: "2026-12-22T16:00:00Z",
    ...over,
  }) as Appointment;
const NOW = new Date("2026-12-18T20:00:00Z");

describe("twiceQuestions", () => {
  it("calls the same customer twice in the bay an hour apart a likely mistake", () => {
    const [q] = twiceQuestions(
      [booking({}), booking({ id: 2, start_at: "2026-12-22T15:30:00Z" })],
      NOW,
    );

    expect(q.likelyMistake).toBe(true);
    expect(q.reasons).toContain("Both with the detailing bay");
  });

  it("is less sure when one booking is the bay and one is Eric", () => {
    const [q] = twiceQuestions(
      [booking({}), booking({ id: 2, resource: "eric" })],
      NOW,
    );

    expect(q.likelyMistake).toBe(false);
  });

  it("skips cancelled bookings and the past", () => {
    expect(
      twiceQuestions(
        [
          booking({}),
          booking({ id: 2, status: "cancelled" }),
          booking({ id: 3, start_at: "2026-12-10T15:00:00Z" }),
          booking({ id: 4, start_at: "2026-12-10T15:30:00Z" }),
        ],
        NOW,
      ),
    ).toEqual([]);
  });
});

describe("overbookedQuestions", () => {
  it("names the day, the count and the next day with room", () => {
    const [q] = overbookedQuestions(
      [1, 2, 3, 4].map((id) => booking({ id, contact_id: id })),
      NOW,
    );

    expect(q).toMatchObject({
      day: "2026-12-22",
      booked: 4,
      capacity: 2,
      moveTo: { day: "2026-12-23", open: 2 },
    });
  });
});

const order = (over: Partial<Order>): Order =>
  ({
    id: 1,
    financial_status: "paid",
    fulfillment_status: null,
    is_deposit: false,
    cancelled_at: null,
    ordered_at: "2026-12-01T00:00:00Z",
    line_items: [
      {
        name: '2019-2024 Cummins 6.7L - Polar - 4" Exhaust',
        quantity: 1,
        price: 900,
      },
    ],
    ...over,
  }) as Order;

describe("parts with no labour", () => {
  it("spots a paid parts order with no install booked", () => {
    expect(isPartsOnly(order({}))).toBe(true);
    expect(partsOnlyQuestions([order({})])).toHaveLength(1);
  });

  it("leaves orders with labour, an install booked or already shipped", () => {
    const labour = order({
      line_items: [
        { name: 'Polar - 4" Exhaust', quantity: 1, price: 900 },
        { name: "Install labour", quantity: 2, price: 125 },
      ],
    });
    expect(isPartsOnly(labour)).toBe(false);
    expect(
      partsOnlyQuestions(
        [
          labour,
          order({ id: 2, contact_id: 7 }),
          order({ id: 3, fulfillment_status: "fulfilled" }),
        ],
        [booking({ contact_id: 7, start_at: "2026-12-20T15:00:00Z" })],
      ),
    ).toEqual([]);
  });
});

const deal = (over: Partial<Deal>): Deal =>
  ({ id: 1, stage: "booked", work_status: null, ...over }) as Deal;

describe("journeyOf", () => {
  it("moves a booked job whose date has passed to Done, and says it was stuck", () => {
    const j = journeyOf(
      deal({}),
      [
        booking({
          start_at: "2026-12-10T15:00:00Z",
          end_at: "2026-12-10T16:00:00Z",
        }),
      ],
      [],
      NOW,
    );

    expect(j).toMatchObject({ step: "done", stillSaysBooked: true });
  });

  it("puts it under Paid once its order is paid, with Paid first when paid ahead", () => {
    const j = journeyOf(
      deal({ work_status: "ready" }),
      [booking({ start_at: "2026-12-10T15:00:00Z" })],
      [order({ ordered_at: "2026-12-05T00:00:00Z" })],
      NOW,
    );

    expect(j).toMatchObject({ step: "paid", paidFirst: true });
  });

  it("shows a job booked for today as in the shop", () => {
    expect(
      journeyOf(
        deal({}),
        [booking({ start_at: "2026-12-18T16:00:00Z" })],
        [],
        NOW,
      ).step,
    ).toBe("in_shop");
  });

  it("calls a parts order that went out Shipped", () => {
    expect(
      journeyOf(
        deal({ stage: "quoted" }),
        [],
        [order({ fulfillment_status: "fulfilled" })],
        NOW,
      ).step,
    ).toBe("shipped");
  });

  it("keeps early stages as set", () => {
    expect(journeyOf(deal({ stage: "qualified" }), [], [], NOW).step).toBe(
      "request",
    );
    expect(journeyOf(deal({ stage: "lost" }), [], [], NOW).step).toBe(
      "not_now",
    );
  });
});
