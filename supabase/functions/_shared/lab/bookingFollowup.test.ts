// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  type FollowupDeal,
  followupEmail,
  isFollowupDue,
  isSendingTime,
  newestPerContact,
  resumeBooking,
} from "./bookingFollowup";

const TOKEN = "0123456789abcdef0123456789abcdef";
const CREATED = "2026-12-28T17:00:00.000Z"; // 10 a.m. in Fort St. John
const after = (hours: number) =>
  new Date(new Date(CREATED).getTime() + hours * 3_600_000);

const deal = (over: Partial<FollowupDeal> = {}): FollowupDeal => ({
  id: 1,
  stage: "unfinished",
  category: "detailing",
  contact_ids: [7],
  created_at: CREATED,
  stage_changed_at: CREATED,
  archived_at: null,
  status_token: TOKEN,
  quote: { total: "$429 CAD" },
  ...over,
});

describe("isFollowupDue", () => {
  it("waits two hours, then stays due for three days", () => {
    expect(isFollowupDue(deal(), after(1.9))).toBe(false);
    expect(isFollowupDue(deal(), after(2))).toBe(true);
    expect(isFollowupDue(deal(), after(72))).toBe(true);
    expect(isFollowupDue(deal(), after(73))).toBe(false);
  });

  it("leaves out jobs that are booked or archived", () => {
    expect(isFollowupDue(deal({ stage: "booked" }), after(3))).toBe(false);
    expect(isFollowupDue(deal({ archived_at: CREATED }), after(3))).toBe(false);
  });

  it("never emails an old lead a person sorted into the stage", () => {
    const sorted = deal({ stage_changed_at: after(5).toISOString() });

    expect(isFollowupDue(sorted, after(8))).toBe(false);
  });
});

describe("isSendingTime", () => {
  it("is 8 a.m. to 8 p.m. in Fort St. John", () => {
    expect(isSendingTime(new Date("2026-12-28T14:59:00Z"))).toBe(false);
    expect(isSendingTime(new Date("2026-12-28T15:00:00Z"))).toBe(true);
    expect(isSendingTime(new Date("2026-12-29T02:59:00Z"))).toBe(true);
    expect(isSendingTime(new Date("2026-12-29T03:00:00Z"))).toBe(false);
  });
});

describe("newestPerContact", () => {
  it("keeps one job per customer, the newest", () => {
    const older = deal({ id: 1 });
    const newer = deal({ id: 2, created_at: after(1).toISOString() });
    const other = deal({ id: 3, contact_ids: [8] });

    const groups = newestPerContact([older, newer, other]);

    expect(groups.map((g) => [g.contactId, g.deal.id])).toEqual([
      [7, 2],
      [8, 3],
    ]);
    expect(groups[0].covered.map((d) => d.id)).toEqual([1]);
  });
});

describe("followupEmail", () => {
  it("gives a detailing customer their price, link and drop-off hours", () => {
    const email = followupEmail({
      firstName: "Sam",
      vehicle: "2014 Chevy Traverse",
      category: "detailing",
      quote: { total: "$429 CAD" },
      token: TOKEN,
    });

    expect(email.subject).toBe(
      "Pick a drop-off time for your 2014 Chevy Traverse",
    );
    expect(email.text).toContain("Hi Sam,");
    expect(email.text).toContain("$429 CAD (starting price)");
    expect(email.text).toContain(
      `https://thelabfsj.ca/contact/#finish=${TOKEN}`,
    );
    expect(email.text).toContain("8 to 9 a.m.");
  });

  it("still reads well for tint with no name, vehicle or price", () => {
    const email = followupEmail({
      firstName: null,
      vehicle: null,
      category: "window-tint",
      quote: null,
      token: TOKEN,
    });

    expect(email.subject).toBe("Pick a time for your vehicle");
    expect(email.text).toContain("Hi,\n\nYou started booking a window tint");
    expect(email.text).not.toContain("Your price");
    expect(email.text).not.toContain("Drop-off");
  });

  it("shows what a customer typed as text, never as markup", () => {
    const email = followupEmail({
      firstName: "<img src=x>",
      vehicle: 'Ram "1500"',
      category: "detailing",
      quote: null,
      token: TOKEN,
    });

    expect(email.html).not.toContain("<img");
    expect(email.html).toContain("Ram &quot;1500&quot;");
  });
});

describe("resumeBooking", () => {
  const contact = {
    first_name: "Sam",
    last_name: "Doe",
    email_jsonb: [{ email: "sam@x.com" }],
    phone_jsonb: [{ number: "(250) 555-0100" }],
  };
  const resume = (over: Partial<FollowupDeal> = {}, now = after(5)) =>
    resumeBooking({
      deal: { ...deal(over), name: "Premium Detailing - 2014 Chevy Traverse" },
      contact,
      vehicle: "2014 Chevy Traverse",
      now,
    });

  it("returns what the calendar needs while the booking is unfinished", () => {
    expect(resume()).toEqual({
      state: "open",
      route: "detailing",
      service: "Premium Detailing",
      vehicle: "2014 Chevy Traverse",
      price: "$429 CAD",
      name: "Sam Doe",
      email: "sam@x.com",
      phone: "(250) 555-0100",
    });
    expect(resume({ category: "window-tint" })).toMatchObject({
      route: "eric",
    });
  });

  it("gives no contact details once the booking is made, closed or old", () => {
    expect(resume({ stage: "booked" })).toEqual({ state: "booked" });
    expect(resume({ stage: "won" })).toBeNull();
    expect(resume({ stage: "quoted" })).toBeNull();
    expect(resume({ archived_at: CREATED })).toBeNull();
    expect(resume({}, after(31 * 24))).toBeNull();
  });
});
