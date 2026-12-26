// @vitest-environment node
import { describe, expect, it } from "vitest";
import { type Cart, cartEmail, dueCarts } from "./cartFollowup";

const NOW = new Date("2026-12-28T18:00:00Z");
const hoursAgo = (hours: number) =>
  new Date(NOW.getTime() - hours * 3_600_000).toISOString();
const LINK = "https://shop.myshopify.com/1/checkouts/ac/abc/recover?key=1&b=2";

const cart = (over: Partial<Cart> = {}): Cart => ({
  id: 1,
  contact_id: 7,
  email: "sam@x.com",
  customer_name: "Sam Doe",
  total: "650.00",
  recovery_url: LINK,
  completed_at: null,
  checkout_updated_at: hoursAgo(5),
  ...over,
});

const due = (carts: Cart[], emailed: number[] = [], paid: number[] = []) =>
  dueCarts({
    carts,
    emailedIds: new Set(emailed),
    staffEmails: new Set(["eric@x.com"]),
    paidContactIds: new Set(paid),
    now: NOW,
  }).map((c) => c.id);

describe("dueCarts", () => {
  it("waits four hours, then stays due for three days", () => {
    expect(due([cart({ checkout_updated_at: hoursAgo(3.9) })])).toEqual([]);
    expect(due([cart()])).toEqual([1]);
    expect(due([cart({ checkout_updated_at: hoursAgo(73) })])).toEqual([]);
  });

  it("emails a shopper about their newest cart only", () => {
    const older = cart({ id: 1, checkout_updated_at: hoursAgo(9) });
    const newer = cart({ id: 2, email: "SAM@x.com " });

    expect(due([older, newer])).toEqual([2]);
  });

  it("holds an older cart while the shopper is back at the checkout", () => {
    const older = cart({ id: 1, checkout_updated_at: hoursAgo(9) });
    const shopping = cart({ id: 2, checkout_updated_at: hoursAgo(1) });

    expect(due([older, shopping])).toEqual([]);
  });

  it("leaves out a shopper who paid or was already emailed", () => {
    const paid = cart({ id: 2, completed_at: hoursAgo(2) });
    const emailedBefore = cart({ id: 3, checkout_updated_at: hoursAgo(200) });

    expect(due([cart(), paid])).toEqual([]);
    expect(due([cart(), emailedBefore], [3])).toEqual([]);
  });

  it("leaves out a customer who paid some other way, such as in the shop", () => {
    expect(due([cart()], [], [7])).toEqual([]);
    expect(due([cart()], [], [8])).toEqual([1]);
  });

  it("leaves out staff, empty carts, shop sales and links that are not Shopify's", () => {
    expect(due([cart({ email: "Eric@x.com" })])).toEqual([]);
    expect(due([cart({ email: null })])).toEqual([]);
    expect(due([cart({ total: 0 })])).toEqual([]);
    expect(due([cart({ recovery_url: null })])).toEqual([]);
    expect(due([cart({ recovery_url: "https://evil.example/" })])).toEqual([]);
  });
});

describe("cartEmail", () => {
  it("greets by first name and links back to the cart", () => {
    const email = cartEmail({ customer_name: "Sam Doe", recovery_url: LINK });

    expect(email.text).toContain("Hi Sam,");
    expect(email.text).toContain(LINK);
    expect(email.html).toContain(LINK.replace("&", "&amp;"));
  });

  it("suits any product, not only truck parts", () => {
    const email = cartEmail({ customer_name: "Sam Doe", recovery_url: LINK });

    expect(email.subject).toBe("Your cart is calling");
    expect(email.text).not.toMatch(/truck|parts|vehicle/i);
  });

  it("shows what a shopper typed as text, never as markup", () => {
    const email = cartEmail({ customer_name: "<b>x</b>", recovery_url: LINK });

    expect(email.html).not.toContain("<b>");
  });

  it("still greets a shopper who left no name", () => {
    const email = cartEmail({ customer_name: null, recovery_url: LINK });

    expect(email.text.startsWith("Hi,\n\n")).toBe(true);
  });
});
