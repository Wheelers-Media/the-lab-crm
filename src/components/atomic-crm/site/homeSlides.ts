import { contactName, money } from "../operations/format";
import {
  type AttentionItem,
  type AttentionKind,
  needsAttention,
} from "../operations/attentionModel";
import {
  type AttentionSnoozes,
  splitSnoozed,
} from "../operations/attentionSnooze";
import {
  activeAppointments,
  isSale,
  orderRevenue,
} from "../operations/metrics";
import {
  formatShopDay,
  formatShopTime,
  inRange,
  shopDayKey,
} from "../operations/shopTime";
import { changePhrase, plural } from "./siteFormat";
import type { Slide } from "./Slideshow";
import type { SiteData } from "./useSiteData";

/** Most urgent problems shown as slides of their own; the list has the rest. */
const URGENT_SLIDES = 2;

type Wording = (item: AttentionItem) => {
  title: string;
  text: string;
  action: { to: string; label: string };
};

const URGENT: Record<AttentionKind, Wording> = {
  "abandoned-cart": ({ count, amount = 0 }) => ({
    title: `${money(amount)} left in carts.`,
    text: `${plural(count, "big cart")} from the last two weeks. A personal call wins these back.`,
    action: { to: "/shopify_checkouts", label: "See who to call" },
  }),
  "show-check": ({ count }) => ({
    title: `Did ${plural(count, "booking")} show up?`,
    text: "Past bookings nobody has marked as done or missed.",
    action: { to: "/?check=shows", label: "Mark them" },
  }),
  "pickups-waiting": ({ count }) => ({
    title: `${plural(count, "vehicle")} ready to go home.`,
    text: "Finished two or more days ago and still here. Text the owner.",
    action: { to: "/shop-floor", label: "Open the shop floor" },
  }),
  "parts-waiting": ({ count }) => ({
    title: `${plural(count, "vehicle")} stuck on parts.`,
    text: "Waiting five days or more. Chase the supplier.",
    action: { to: "/shop-floor", label: "Open the shop floor" },
  }),
  "new-requests": ({ count }) => ({
    title: `${plural(count, "new request")} to quote.`,
    text: "They asked, and nobody has priced it yet.",
    action: { to: "/deals", label: "Open intake" },
  }),
  "quotes-waiting": ({ count, amount = 0 }) => ({
    title: `${money(amount)} in quotes gone quiet.`,
    text: `${plural(count, "quote")} with no answer for three days or more.`,
    action: { to: "/deals", label: "Follow up" },
  }),
  "overdue-tasks": ({ count }) => ({
    title: `${plural(count, "overdue task")}.`,
    text: "Follow-ups that are past their date.",
    action: { to: "/tasks", label: "Open tasks" },
  }),
};

const PHOTOS = [
  {
    photo: "promo-power.jpg",
    alt: "THE LAB tuner working on a laptop calibration inside a Ford Super Duty",
    focus: "81% 40%",
  },
  {
    photo: "promo-gridiron.jpg",
    alt: "White Ford Super Duty with a Gridiron steel front bumper and winch parked outside THE LAB",
    focus: "62% 50%",
  },
];

const todaySlide = ({ shop }: SiteData): Slide => {
  const today = shopDayKey(shop.now);
  const bookings = activeAppointments(shop.appointments).filter(
    (a) => shopDayKey(a.start_at) === today,
  );
  const next = bookings
    .filter((a) => new Date(a.start_at) >= shop.now)
    .sort((a, b) => a.start_at.localeCompare(b.start_at))[0];
  const who =
    next?.contact_id == null
      ? ""
      : contactName(shop.contactsById.get(next.contact_id));
  return {
    id: "today",
    bay: "boutique",
    photo: "promo-winter.jpg",
    alt: "Black Chevrolet Silverado being washed under white hex lights in THE LAB detailing bay",
    focus: "100% 50%",
    ghost: "Today",
    eyebrow: formatShopDay(today, {
      weekday: "long",
      month: "long",
      day: "numeric",
    }),
    title: bookings.length
      ? `${plural(bookings.length, "booking")} today.`
      : "Nothing booked today.",
    text: next
      ? `Next: ${next.title}${who ? ` for ${who}` : ""} at ${formatShopTime(next.start_at)}.`
      : bookings.length
        ? "Everyone booked for today should be here."
        : "The bay and Eric's calendar are both open.",
    actions: [{ to: "/calendar", label: "Open the calendar" }],
  };
};

const salesSlide = ({
  shop,
  current,
  previous,
  period,
}: SiteData): Slide | null => {
  const amount = orderRevenue(shop.orders, current);
  const before = orderRevenue(shop.orders, previous);
  if (!amount && !before) return null;
  const count = shop.orders.filter(
    (o) => isSale(o) && inRange(o.ordered_at, current),
  ).length;
  const change = changePhrase(amount, before, period.before);
  return {
    id: "sales",
    bay: "boutique",
    photo: "HERO-IMAGE.jpg",
    alt: "THE LAB shop at dusk with trucks parked out front",
    focus: "60% 60%",
    ghost: "Sales",
    eyebrow: "Sales",
    title: `${money(amount)} ${period.phrase}.`,
    text: `${plural(count, "order")}${change ? `, ${change}` : ""}.`,
    actions: [{ to: "/numbers", label: "See the numbers" }],
  };
};

/**
 * The slider at the top of Home. Only what matters now: today, the one or two
 * things costing the most if they wait, and sales. Nothing urgent, no slide.
 */
export const homeSlides = (
  data: SiteData,
  snoozes?: AttentionSnoozes,
): Slide[] => {
  const { shop } = data;
  const { shown } = splitSnoozed(
    needsAttention({
      deals: shop.deals,
      appointments: shop.appointments,
      checkouts: shop.checkouts,
      tasks: shop.tasks,
      now: shop.now,
    }),
    snoozes,
    shop.now,
  );
  const urgent = shown.slice(0, URGENT_SLIDES).map((item, i): Slide => {
    const { title, text, action } = URGENT[item.kind](item);
    return {
      id: item.kind,
      bay: "parts",
      ghost: "Now",
      eyebrow: "Needs attention",
      title,
      text,
      actions: [action],
      ...PHOTOS[i],
    };
  });
  // An empty day is not news when something else needs a hand
  const isQuiet = !activeAppointments(shop.appointments).some(
    (a) => shopDayKey(a.start_at) === shopDayKey(shop.now),
  );
  const today = isQuiet && urgent.length ? null : todaySlide(data);
  return [today, ...urgent, salesSlide(data)].filter(
    (slide): slide is Slide => slide !== null,
  );
};
