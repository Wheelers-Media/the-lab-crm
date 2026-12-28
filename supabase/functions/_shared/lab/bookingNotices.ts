// The two emails a customer gets about a booked visit: a confirmation when it
// is booked, and a reminder the day before. Pure: booking_notices loads the
// rows and sends.
import { esc, SHOP_PHONE } from "./bookingFollowup.ts";
import { DETAILING_BAY } from "./parse.ts";
import { shopClock, shopDayBounds } from "./reminders.ts";
import type { OutgoingEmail } from "./resend.ts";

export type NoticeKind = "confirmation" | "reminder";

/** Rule names in automation_log: one row per visit, so each goes out once. */
export const NOTICE_RULES: Record<NoticeKind, string> = {
  confirmation: "booking-confirmation-email",
  reminder: "booking-reminder-email",
};

const HOUR_MS = 3_600_000;
/** A visit added longer ago than this is not news to the customer. */
export const CONFIRM_WITHIN_HOURS = 24;
/** A visit this soon after another one is the same job carrying on. */
export const SAME_JOB_HOURS = 36;
/** Reminders go out the day before, 10 a.m. to 8 p.m. shop time. */
const REMIND_FROM_MINUTE = 10 * 60;
const REMIND_UNTIL_MINUTE = 20 * 60;

export const ADDRESS = "10219 95 Ave, Fort St. John";
const DIRECTIONS =
  "https://www.google.com/maps/search/?api=1&query=Luxx+Automotive+Boutique&query_place_id=ChIJLb7O7iG4sAAR0VMOjg6nIPM";
/** The fee is on the detailing page of thelabfsj.ca; change both together. */
export const BELONGINGS =
  "Please take your personal belongings out before you drop off. If there is a lot left for us to remove, there is a $25 charge.";

export type NoticeVisit = {
  id: number;
  contact_id: number | null;
  status: string;
  start_at: string;
  created_at: string;
};

/** Cal.com files people who book by phone under a made-up @sms.cal.com address. */
export const realEmail = (
  emails: Array<{ email?: string | null }> | null | undefined,
): string =>
  emails
    ?.map((e) => e.email?.trim() ?? "")
    .find((e) => e.includes("@") && !/@sms\.cal\.com$/i.test(e)) ?? "";

/** The second day of a job, or the same visit typed in twice. */
export const isSameJob = (visit: NoticeVisit, all: NoticeVisit[]): boolean => {
  const start = Date.parse(visit.start_at);
  return all.some((other) => {
    if (other.id === visit.id || other.contact_id !== visit.contact_id)
      return false;
    if (other.status !== "booked" && other.status !== "completed") return false;
    const gap = start - Date.parse(other.start_at);
    return (
      (gap > 0 && gap <= SAME_JOB_HOURS * HOUR_MS) ||
      (gap === 0 && other.id < visit.id)
    );
  });
};

/** Which emails a visit is due now; the caller drops those already sent. */
export const noticesDue = (visit: NoticeVisit, now: Date): NoticeKind[] => {
  const start = Date.parse(visit.start_at);
  if (visit.status !== "booked" || start <= now.getTime()) return [];
  const age = now.getTime() - Date.parse(visit.created_at);
  const { day, minutes } = shopClock(now);
  const tomorrow = shopDayBounds(
    shopClock(new Date(now.getTime() + 24 * HOUR_MS)).day,
  );
  // Booked today for tomorrow: the confirmation already says so
  const bookedToday = shopClock(new Date(visit.created_at)).day === day;
  const due: NoticeKind[] = [];
  if (age <= CONFIRM_WITHIN_HOURS * HOUR_MS) due.push("confirmation");
  if (
    !bookedToday &&
    start >= tomorrow.start.getTime() &&
    start < tomorrow.end.getTime() &&
    minutes >= REMIND_FROM_MINUTE &&
    minutes < REMIND_UNTIL_MINUTE
  )
    due.push("reminder");
  return due;
};

/** "Thursday, December 31 at 8:00 a.m.", on the shop's clock. */
export const visitTime = (iso: string): string => {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Date(iso).toLocaleString("en-CA", {
      timeZone: "America/Dawson_Creek",
      ...options,
    });
  const day = part({ weekday: "long", month: "long", day: "numeric" });
  return `${day} at ${part({ hour: "numeric", minute: "2-digit" })}`;
};

/** What the website put in the booking notes: the package and its price. */
export const bookedLines = (notes: string | null): string[] => {
  const value = (label: string) =>
    notes
      ?.split("\n")
      .find((line) => line.startsWith(`${label}:`))
      ?.slice(label.length + 1)
      .trim()
      .slice(0, 120) ?? "";
  const detail = value("Detailing Package");
  const price = value("Estimate (starting price)");
  return [
    detail && `Detailing: ${detail}`,
    price && `Starting price: ${price}`,
  ].filter(Boolean) as string[];
};

export const noticeEmail = (
  kind: NoticeKind,
  input: {
    firstName: string | null;
    vehicle: string | null;
    resource: string | null;
    startAt: string;
    /** Set for Cal.com bookings only; staff notes never go to the customer. */
    notes: string | null;
    changeLink: string | null;
  },
): OutgoingEmail => {
  const name = input.firstName?.trim();
  const when = visitTime(input.startAt);
  const vehicle = input.vehicle?.trim();
  const isReminder = kind === "reminder";

  const hello = name ? `Hi ${name},` : "Hi,";
  const lead = isReminder
    ? `This is a reminder that ${vehicle ? `your ${vehicle} is` : "you are"} booked in at THE LAB tomorrow.`
    : `You're booked in at THE LAB${vehicle ? ` with your ${vehicle}` : ""}.`;
  const where = `Where: ${ADDRESS}`;
  const booked = bookedLines(input.notes);
  const belongings = input.resource === DETAILING_BAY ? BELONGINGS : "";
  const pay =
    "Drop your vehicle off and go. You pay when you pick it up, by card or cash.";
  const change = input.changeLink ? "Change or cancel your booking" : "";
  const help = `${change ? "Questions or running late?" : "Need a different time, or running late?"} Reply to this email, or call or text ${SHOP_PHONE}.`;
  const sign = ["Eric and Christine", "THE LAB"];
  const footer =
    "Luxx Automotive Boutique Inc., 10219 95 Ave, Fort St. John, BC. You got this email because you have a visit booked with us.";

  const p = (body: string) => `<p style="margin:0 0 16px">${body}</p>`;
  return {
    subject: isReminder
      ? `Reminder: THE LAB tomorrow, ${when}`
      : `You're booked: ${when}`,
    text: [
      hello,
      lead,
      [`When: ${when}`, where, ...booked].join("\n"),
      belongings,
      pay,
      change && `${change}: ${input.changeLink}`,
      help,
      sign.join("\n"),
      footer,
    ]
      .filter(Boolean)
      .join("\n\n"),
    html: [
      '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#141517;max-width:560px">',
      p(esc(hello)),
      p(esc(lead)),
      p(
        [
          `<strong>When: ${esc(when)}</strong>`,
          `Where: <a href="${esc(DIRECTIONS)}" style="color:#0066FF">${esc(ADDRESS)}</a>`,
          ...booked.map(esc),
        ].join("<br>"),
      ),
      belongings && p(`<strong>${esc(belongings)}</strong>`),
      p(esc(pay)),
      change &&
        p(
          `<a href="${esc(input.changeLink!)}" style="color:#0066FF">${esc(change)}</a>`,
        ),
      p(esc(help)),
      p(sign.map(esc).join("<br>")),
      `<p style="margin:24px 0 0;font-size:12px;color:#5b606b">${esc(footer)}</p>`,
      "</div>",
    ]
      .filter(Boolean)
      .join("\n"),
  };
};
