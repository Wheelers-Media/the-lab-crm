import { contactName, money } from "../operations/format";
import {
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
  openPipeline,
  orderRevenue,
} from "../operations/metrics";
import { formatShopDay, inRange, shopDayKey } from "../operations/shopTime";
import { changePhrase, plural } from "./siteFormat";
import type { Slide } from "./Slideshow";
import type { SiteData } from "./useSiteData";

const SHOWN = 3;

/** Short names for the chips; the full list is on the shop overview. */
const ATTENTION: Record<AttentionKind, { name: string; to: string }> = {
  "abandoned-cart": { name: "Abandoned carts", to: "/shopify_checkouts" },
  "show-check": {
    name: "Bookings: did they show?",
    to: "/overview?check=shows",
  },
  "pickups-waiting": { name: "Ready for pickup", to: "/shop-floor" },
  "parts-waiting": { name: "Waiting on parts", to: "/shop-floor" },
  "new-requests": { name: "New requests", to: "/deals" },
  "quotes-waiting": { name: "Quotes to follow up", to: "/deals" },
  "overdue-tasks": { name: "Overdue tasks", to: "/tasks" },
};

const todaySlide = ({ shop }: SiteData): Slide => {
  const today = shopDayKey(shop.now);
  const bookings = activeAppointments(shop.appointments).filter(
    (a) => shopDayKey(a.start_at) === today,
  );
  const listed = bookings.slice(0, SHOWN).map((a) => {
    const who =
      a.contact_id == null
        ? ""
        : contactName(shop.contactsById.get(a.contact_id));
    return who ? `${a.title} for ${who}` : a.title;
  });
  const more = bookings.length - listed.length;
  return {
    id: "today",
    bay: "boutique",
    photo: "promo-winter.jpg",
    alt: "Black Chevrolet Silverado being washed under white hex lights in THE LAB detailing bay",
    focus: "100% 50%",
    ghost: "Today",
    eyebrow: `Today · ${formatShopDay(today, { weekday: "long", month: "long", day: "numeric" })}`,
    title: bookings.length
      ? `${plural(bookings.length, "booking")} today.`
      : "Nothing booked today.",
    text: listed.length
      ? `${listed.join(". ")}.${more > 0 ? ` And ${more} more.` : ""}`
      : "The bay and Eric's calendar are both open.",
    actions: [
      { to: "/calendar", label: "Open the calendar" },
      { to: "/shop-floor", label: "See the shop floor" },
    ],
  };
};

const attentionSlide = (
  { shop }: SiteData,
  snoozes: AttentionSnoozes | undefined,
): Slide => {
  const all = needsAttention({
    deals: shop.deals,
    appointments: shop.appointments,
    checkouts: shop.checkouts,
    tasks: shop.tasks,
    now: shop.now,
  });
  const { shown: items } = splitSnoozed(all, snoozes, shop.now);
  return {
    id: "attention",
    bay: "parts",
    photo: "promo-power.jpg",
    alt: "THE LAB tuner working on a laptop calibration inside a Ford Super Duty",
    focus: "81% 40%",
    ghost: "Next up",
    eyebrow: "Needs attention",
    title: items.length
      ? `${plural(items.length, "thing")} to look at.`
      : "All caught up.",
    text: items.length
      ? "What costs money if it waits, most urgent first."
      : "No carts, quotes or tasks are waiting on anyone.",
    chips: items.slice(0, 4).map((item) => ({
      ...ATTENTION[item.kind],
      figure: String(item.count),
    })),
    actions: [
      { to: "/overview", label: "See the full list" },
      { to: "/tasks", label: "Open tasks" },
    ],
  };
};

const salesSlide = (data: SiteData): Slide => {
  // The same total as the shop overview: every sale, gift cards included
  const { orders } = data.shop;
  const amount = orderRevenue(orders, data.current);
  const before = orderRevenue(orders, data.previous);
  const count = orders.filter(
    (o) => isSale(o) && inRange(o.ordered_at, data.current),
  ).length;
  const { phrase, before: beforeLabel } = data.period;
  return {
    id: "sales",
    bay: "boutique",
    photo: "promo-gift-card-mockup.jpg",
    alt: "Front and back of the black THE LAB gift card",
    focus: "75% 50%",
    ghost: "Sales",
    eyebrow: `Sales · ${phrase}`,
    title: `${money(amount)} ${phrase}.`,
    text: [plural(count, "order"), changePhrase(amount, before, beforeLabel)]
      .filter(Boolean)
      .join(", ")
      .concat("."),
    actions: [
      { to: "/numbers", label: "See the numbers" },
      { to: "/orders", label: "See orders" },
    ],
  };
};

const jobsSlide = ({ shop }: SiteData): Slide => {
  const pipeline = openPipeline(shop.deals);
  return {
    id: "jobs",
    bay: "parts",
    photo: "promo-gridiron.jpg",
    alt: "White Ford Super Duty with a Gridiron steel front bumper and winch parked outside THE LAB",
    focus: "62% 50%",
    ghost: "Jobs",
    eyebrow: "Open jobs",
    title: `${money(pipeline.amount)} in open jobs.`,
    text: `${plural(pipeline.count, "job")} between first request and booked.`,
    actions: [
      { to: "/deals", label: "Open the jobs board" },
      { to: "/deals/create", label: "Add a job" },
    ],
  };
};

/** The four slides at the top of Home, from the shop's own records. */
export const homeSlides = (
  data: SiteData,
  snoozes?: AttentionSnoozes,
): Slide[] => [
  todaySlide(data),
  attentionSlide(data, snoozes),
  salesSlide(data),
  jobsSlide(data),
];
