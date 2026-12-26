// The one email a shopper gets when they leave their contact details at the
// parts checkout and do not pay. Pure: cart_followup loads the rows and sends.
// Shopify's own reminder only covers its Online Store checkout; carts from
// thelabfsj.ca come through the Headless channel and never get it.
import { esc, SHOP_PHONE } from "./bookingFollowup.ts";
import type { OutgoingEmail } from "./resend.ts";

/** Rule name in automation_log: one row per cart, so a cart is emailed once. */
export const CART_RULE = "cart-followup-email";
export const CART_FROM = "THE LAB <orders@thelabfsj.ca>";

export const CART_AFTER_HOURS = 4;
export const CART_UNTIL_HOURS = 72;
/** One email per shopper in this time, and none if they bought something. */
export const CART_QUIET_DAYS = 14;

const HOUR_MS = 3_600_000;

export type Cart = {
  id: number;
  contact_id: number | null;
  email: string | null;
  customer_name: string | null;
  total: number | string;
  recovery_url: string | null;
  completed_at: string | null;
  checkout_updated_at: string;
};

const emailOf = (cart: Pick<Cart, "email">): string =>
  cart.email?.trim().toLowerCase() ?? "";

/** The link must be Shopify's own: it goes into an email under our name. */
const isShopifyLink = (url: string | null): url is string =>
  /^https:\/\/[a-z0-9-]+\.myshopify\.com\//i.test(url ?? "");

/**
 * The carts due an email: the newest per shopper, left alone for a few hours.
 * `carts` is everything from the last CART_QUIET_DAYS, paid ones included, so
 * someone who bought or was already emailed is left out. Carts with no
 * recovery link are rung up in the shop, not left online.
 */
export const dueCarts = (input: {
  carts: Cart[];
  emailedIds: Set<number>;
  staffEmails: Set<string>;
  /** Customers with an order on file from the same days, however they paid */
  paidContactIds: Set<number>;
  now: Date;
}): Cart[] => {
  const { carts, emailedIds, staffEmails, paidContactIds, now } = input;
  const skip = new Set([
    ...staffEmails,
    ...carts
      .filter(
        (c) =>
          c.completed_at ||
          emailedIds.has(c.id) ||
          (c.contact_id != null && paidContactIds.has(c.contact_id)),
      )
      .map((c) => emailOf(c)),
  ]);
  const newest = new Map<string, Cart>();
  for (const cart of carts) {
    const email = emailOf(cart);
    if (!email || skip.has(email)) continue;
    const other = newest.get(email);
    if (!other || cart.checkout_updated_at > other.checkout_updated_at)
      newest.set(email, cart);
  }
  return [...newest.values()].filter((cart) => {
    const age = now.getTime() - new Date(cart.checkout_updated_at).getTime();
    return (
      Number(cart.total) > 0 &&
      isShopifyLink(cart.recovery_url) &&
      age >= CART_AFTER_HOURS * HOUR_MS &&
      age <= CART_UNTIL_HOURS * HOUR_MS
    );
  });
};

/**
 * Worded to suit anything in the store, from gift cards to bumpers. Items are
 * not named: some carry legal wording that belongs on their page.
 */
export const cartEmail = (cart: {
  customer_name: string | null;
  recovery_url: string;
}): OutgoingEmail => {
  const name = cart.customer_name?.trim().split(/\s+/)[0];
  const hello = name ? `Hi ${name},` : "Hi,";
  const saved =
    "You left something behind at THE LAB. Your cart is still saved, so you can pick up right where you left off.";
  const button = "Return to your cart";
  const help = `Not sure it's the right one, or have a question about shipping? Reply to this email, or call or text ${SHOP_PHONE}. We're happy to help before you order.`;
  const sign = ["Eric and Christine", "THE LAB"];
  const footer =
    "Luxx Automotive Boutique Inc., 10219 95 Ave, Fort St. John, BC. You got this email because you started a checkout at thelabfsj.ca. It is the only reminder we send for it. If you don't want emails from us, reply STOP.";

  const p = (body: string) => `<p style="margin:0 0 16px">${body}</p>`;
  return {
    subject: "Your cart is calling",
    text: [
      hello,
      saved,
      `${button}: ${cart.recovery_url}`,
      help,
      sign.join("\n"),
      footer,
    ].join("\n\n"),
    html: [
      '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#141517;max-width:560px">',
      p(esc(hello)),
      p(esc(saved)),
      p(
        `<a href="${esc(cart.recovery_url)}" style="display:inline-block;background:#0066FF;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:6px">${esc(button)}</a>`,
      ),
      p(esc(help)),
      p(sign.map(esc).join("<br>")),
      `<p style="margin:24px 0 0;font-size:12px;color:#5b606b">${esc(footer)}</p>`,
      "</div>",
    ].join("\n"),
  };
};
