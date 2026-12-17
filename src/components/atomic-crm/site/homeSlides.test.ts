import { describe, expect, it } from "vitest";

import type { Appointment, Deal, Order } from "../types";
import { homeSlides } from "./homeSlides";
import { PERIODS, type SiteData } from "./useSiteData";

const NOW = new Date("2026-12-17T20:00:00Z");
const DECEMBER = { start: new Date("2026-12-01T07:00:00Z"), end: NOW };
const NOVEMBER = {
  start: new Date("2026-11-01T07:00:00Z"),
  end: new Date("2026-11-17T20:00:00Z"),
};

const site = (shop: {
  appointments?: object[];
  deals?: object[];
  orders?: object[];
}) =>
  ({
    period: PERIODS[2],
    current: DECEMBER,
    previous: NOVEMBER,
    shop: {
      now: NOW,
      appointments: (shop.appointments ?? []) as Appointment[],
      deals: (shop.deals ?? []) as Deal[],
      orders: (shop.orders ?? []) as Order[],
      checkouts: [],
      tasks: [],
      contactsById: new Map(),
    },
  }) as unknown as SiteData;

const request = { stage: "intake", created_at: "2026-12-16T20:00:00Z" };
const bookingToday = {
  status: "booked",
  title: "De-Luxx Signature",
  start_at: "2026-12-17T22:00:00Z",
};

describe("homeSlides", () => {
  it("leads with today when something is booked, then what needs a hand", () => {
    const slides = homeSlides(
      site({ appointments: [bookingToday], deals: [request] }),
    );

    expect(slides.map((s) => s.title)).toEqual([
      "1 booking today.",
      "1 new request to quote.",
    ]);
  });

  it("skips an empty day when something else is waiting", () => {
    const slides = homeSlides(site({ deals: [request] }));

    expect(slides.map((s) => s.id)).toEqual(["new-requests"]);
  });

  it("always has a slide, even on a day with nothing at all", () => {
    expect(homeSlides(site({})).map((s) => s.title)).toEqual([
      "Nothing booked today.",
    ]);
  });

  it("shows sales for the period against the one before", () => {
    const order = (total: number, ordered_at: string) => ({
      total,
      ordered_at,
      refunded_amount: 0,
      is_deposit: false,
      cancelled_at: null,
    });

    const slides = homeSlides(
      site({
        orders: [
          order(150, "2026-12-10T20:00:00Z"),
          order(100, "2026-11-10T20:00:00Z"),
        ],
      }),
    );

    expect(slides.at(-1)).toMatchObject({
      title: "$150 this month.",
      text: "1 order, up 50% on last month at this point.",
    });
  });
});
