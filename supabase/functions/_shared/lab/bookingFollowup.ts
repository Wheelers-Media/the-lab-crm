// The one email a customer gets when they started booking detailing or tint on
// the website but did not pick a time, and what its link gives back to the
// site. Pure: booking_followup and booking_resume load the rows and send.
import { shopClock } from "./reminders.ts";

/** Rule name in automation_log: one row per job, so a job is emailed once. */
export const FOLLOWUP_RULE = "booking-followup-email";

export const UNFINISHED_STAGE = "unfinished";

/** Long enough that nobody still on the calendar gets it. */
export const FOLLOWUP_AFTER_HOURS = 2;
/** Older than this, a call is better than an email. */
export const FOLLOWUP_UNTIL_HOURS = 72;
/** A customer who started two bookings hears from us once. */
export const QUIET_DAYS = 7;
/** How long the link in the email keeps working. */
export const RESUME_DAYS = 30;

const HOUR_MS = 3_600_000;
const FIRST_MINUTE = 8 * 60;
const LAST_MINUTE = 20 * 60;
/** The request filed the job itself, rather than somebody moving it later. */
const SAME_MOMENT_MS = 5 * 60_000;

const SITE = "https://thelabfsj.ca";
const SHOP_PHONE = "(250) 261-9502";

export type FollowupDeal = {
  id: number;
  stage: string;
  category: string | null;
  contact_ids: number[] | null;
  created_at: string;
  stage_changed_at: string;
  archived_at: string | null;
  status_token: string;
  quote: unknown;
};

/** Emails go out in the daytime, shop time, any day of the week. */
export const isSendingTime = (now: Date): boolean => {
  const { minutes } = shopClock(now);
  return minutes >= FIRST_MINUTE && minutes < LAST_MINUTE;
};

/**
 * Whether this job is due its email. Jobs that a person moved into the stage
 * (old leads being sorted) never are: only a fresh website request is.
 */
export const isFollowupDue = (deal: FollowupDeal, now: Date): boolean => {
  if (deal.stage !== UNFINISHED_STAGE || deal.archived_at) return false;
  const created = new Date(deal.created_at).getTime();
  const moved = new Date(deal.stage_changed_at).getTime() - created;
  if (Math.abs(moved) > SAME_MOMENT_MS) return false;
  const age = now.getTime() - created;
  return (
    age >= FOLLOWUP_AFTER_HOURS * HOUR_MS &&
    age <= FOLLOWUP_UNTIL_HOURS * HOUR_MS
  );
};

/** One job per customer, the newest; the others are covered by the same email. */
export const newestPerContact = <
  T extends Pick<FollowupDeal, "contact_ids" | "created_at">,
>(
  deals: T[],
): Array<{ contactId: number; deal: T; covered: T[] }> => {
  const groups = new Map<number, T[]>();
  for (const deal of deals) {
    const contactId = deal.contact_ids?.[0];
    if (contactId == null) continue;
    groups.set(contactId, [...(groups.get(contactId) ?? []), deal]);
  }
  return [...groups].map(([contactId, own]) => {
    const [deal, ...covered] = [...own].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
    return { contactId, deal, covered };
  });
};

const isDetailing = (category: string | null) => category === "detailing";

const jobWords = (category: string | null): string =>
  isDetailing(category) ? "detail" : "window tint";

export const priceShown = (quote: unknown): string => {
  const total = (quote as { total?: unknown } | null)?.total;
  return typeof total === "string" ? total.trim() : "";
};

/** The token sits after the #, so it is never sent to a server or a log. */
export const resumeLink = (token: string): string =>
  `${SITE}/contact/#finish=${token}`;

const esc = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export type FollowupEmail = { subject: string; text: string; html: string };

export const followupEmail = (input: {
  firstName: string | null;
  vehicle: string | null;
  category: string | null;
  quote: unknown;
  token: string;
}): FollowupEmail => {
  const name = input.firstName?.trim();
  const vehicle = input.vehicle?.trim() || "vehicle";
  const job = jobWords(input.category);
  const time = isDetailing(input.category) ? "drop-off time" : "time";
  const price = priceShown(input.quote);
  const link = resumeLink(input.token);

  const hello = name ? `Hi ${name},` : "Hi,";
  const started = `You started booking a ${job} for your ${vehicle}, but you haven't picked a ${time} yet.`;
  const cost = price ? `Your price: ${price} (starting price)` : "";
  const button = `Pick a ${time}`;
  const pay = "No deposit needed. You pay when you pick up your vehicle.";
  const dropOff = isDetailing(input.category)
    ? "Drop-off is 8 to 9 a.m., Monday to Friday."
    : "";
  const help = `None of the times work, or have a question? Reply to this email, or call or text ${SHOP_PHONE}.`;
  const sign = ["Eric and Christine", "THE LAB"];
  const footer =
    "Luxx Automotive Boutique Inc., 10219 95 Ave, Fort St. John, BC. You got this email because you started a booking at thelabfsj.ca. It is the only reminder we send for it. If you don't want emails from us, reply STOP.";

  const p = (body: string) => `<p style="margin:0 0 16px">${body}</p>`;
  return {
    subject: `Pick a ${time} for your ${vehicle}`,
    text: [
      hello,
      started,
      cost,
      `${button}: ${link}`,
      [pay, dropOff].filter(Boolean).join(" "),
      help,
      sign.join("\n"),
      footer,
    ]
      .filter(Boolean)
      .join("\n\n"),
    html: [
      '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#141517;max-width:560px">',
      p(esc(hello)),
      p(esc(started)),
      cost && p(`<strong>${esc(cost)}</strong>`),
      p(
        `<a href="${esc(link)}" style="display:inline-block;background:#0066FF;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:6px">${esc(button)}</a>`,
      ),
      p(esc([pay, dropOff].filter(Boolean).join(" "))),
      p(esc(help)),
      p(sign.map(esc).join("<br>")),
      `<p style="margin:24px 0 0;font-size:12px;color:#5b606b">${esc(footer)}</p>`,
      "</div>",
    ]
      .filter(Boolean)
      .join("\n"),
  };
};

export type ResumeBooking =
  | { state: "booked" }
  | {
      state: "open";
      route: "detailing" | "eric";
      service: string;
      vehicle: string;
      price: string;
      name: string;
      email: string;
      phone: string;
    };

/**
 * What the link gives the website: enough to show the price and fill in the
 * booking calendar. The contact details come back only while the booking is
 * unfinished and recent, and only to whoever holds the link we emailed them.
 */
export const resumeBooking = (input: {
  deal: Pick<
    FollowupDeal,
    "stage" | "category" | "created_at" | "archived_at" | "quote"
  > & { name: string };
  contact: {
    first_name: string | null;
    last_name: string | null;
    email_jsonb: Array<{ email: string }> | null;
    phone_jsonb: Array<{ number: string }> | null;
  } | null;
  vehicle: string | null;
  now?: Date;
}): ResumeBooking | null => {
  const { deal, contact } = input;
  if (deal.archived_at) return null;
  if (deal.stage === "booked") return { state: "booked" };
  const age =
    (input.now ?? new Date()).getTime() - new Date(deal.created_at).getTime();
  if (
    deal.stage !== UNFINISHED_STAGE ||
    age > RESUME_DAYS * 24 * HOUR_MS ||
    !contact
  )
    return null;
  return {
    state: "open",
    route: isDetailing(deal.category) ? "detailing" : "eric",
    service: deal.name.split(" - ")[0].trim(),
    vehicle: input.vehicle?.trim() ?? "",
    price: priceShown(deal.quote),
    name: [contact.first_name, contact.last_name].filter(Boolean).join(" "),
    email: contact.email_jsonb?.[0]?.email ?? "",
    phone: contact.phone_jsonb?.[0]?.number ?? "",
  };
};
