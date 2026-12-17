// Which website page a sale, a booking or a job belongs to, and the figures
// for each. Plain records in, numbers out, so every figure can be tested.
import type { Identifier } from "ra-core";

import { isSale, NOT_A_PRODUCT, OPEN_STAGES } from "../operations/metrics";
import { lineRevenueKind } from "../operations/serviceKinds";
import { type DateRange, inRange, shopDayKey } from "../operations/shopTime";
import { sectionOf } from "../packages/catalogSections";
import { ruleFor } from "./serviceRules";
import { cleanPurchaseName } from "../shop/purchasesModel";
import type { Appointment, Deal, Order } from "../types";

export type ServiceId =
  | "detailing"
  | "tint"
  | "lighting"
  | "sxs"
  | "coatings"
  | "ppf"
  | "power"
  | "gridiron"
  | "egr"
  | "exhaust"
  | "ccv"
  | "accessories"
  | "merch";

const SXS = /\bsxs\b|side[- ]by[- ]side|\butv\b/i;
// Sold here, spent later on any service
const GIFT_CARD = /gift (card|certificate)/i;
const num = (value: unknown): number => Number(value) || 0;

const serviceOfSection = (title: string): ServiceId | null => {
  if (/gridiron/i.test(title)) return "gridiron";
  const section = sectionOf({
    title,
    category: null,
    product_type: null,
    tags: [],
    vendor: null,
  });
  switch (section) {
    case "tuning":
      return "power";
    case "membership":
      return "detailing";
    case "labour":
    case "other":
      return null;
    default:
      return section;
  }
};

/**
 * The page one named piece of work belongs to. Follows the same rules as the
 * dashboard's revenue mix, so a page never disagrees with it about what
 * counts as a detail or a tint; the parts are then split by store section.
 */
export const serviceOf = (
  name: string,
  categories: string[] = [],
): ServiceId | null => {
  const ruled = ruleFor(name);
  if (ruled !== undefined) return ruled;
  // Nothing in the name: fall back on the order's Shopify category
  if (GIFT_CARD.test(name)) return null;
  const kind = lineRevenueKind({ name }, { categories });
  if (SXS.test(name)) return "sxs";
  if (kind === "detail" || kind === "membership") return "detailing";
  if (kind === "tint") return "tint";
  if (kind === "lighting") return "lighting";
  const section = serviceOfSection(name);
  if (kind === "tune") return section ?? "power";
  if (kind === "parts") return section ?? "accessories";
  return section;
};

export interface ServiceSale {
  service: ServiceId;
  name: string;
  /** The line's share of what the order came to after refunds. */
  amount: number;
  units: number;
  orderId: Identifier;
  at: string;
}

/**
 * Every order line filed under its page. Each line takes its share of the
 * order's net total, so refunds come off and shipping is spread over the
 * work. Booking deposits are credited on the final invoice, so they are out.
 */
export const serviceSales = (orders: Order[]): ServiceSale[] =>
  orders.flatMap((order) => {
    if (!isSale(order) || (order.currency ?? "CAD") !== "CAD") return [];
    const lines = (order.line_items ?? [])
      .map((line) => ({
        name: cleanPurchaseName(line.name ?? ""),
        raw: line.name ?? "",
        gross: num(line.price) * num(line.quantity),
        units: num(line.quantity),
      }))
      .filter((l) => l.name && l.gross > 0 && !NOT_A_PRODUCT.test(l.name));
    const gross = lines.reduce((s, l) => s + l.gross, 0);
    const net = Math.max(0, num(order.total) - num(order.refunded_amount));
    return lines.flatMap((line) => {
      const service = serviceOf(line.raw, order.categories ?? []);
      if (!service) return [];
      return [
        {
          service,
          name: line.name,
          amount: (line.gross / gross) * net,
          units: line.units,
          orderId: order.id,
          at: order.ordered_at,
        },
      ];
    });
  });

export interface ServiceFigures {
  amount: number;
  orders: number;
  units: number;
  /** Average spent on this work per order, null with no orders. */
  average: number | null;
}

export const serviceFigures = (
  sales: ServiceSale[],
  services: ServiceId[],
  range: DateRange,
): ServiceFigures => {
  const mine = sales.filter(
    (s) => services.includes(s.service) && inRange(s.at, range),
  );
  const amount = mine.reduce((s, l) => s + l.amount, 0);
  const orders = new Set(mine.map((l) => l.orderId)).size;
  return {
    amount,
    orders,
    units: mine.reduce((s, l) => s + l.units, 0),
    average: orders ? amount / orders : null,
  };
};

export interface TopSeller {
  name: string;
  amount: number;
  units: number;
}

/** What sold, biggest first. */
export const topSellers = (
  sales: ServiceSale[],
  services: ServiceId[],
  range: DateRange,
  limit = 6,
): TopSeller[] => {
  const rows = sales
    .filter((s) => services.includes(s.service) && inRange(s.at, range))
    .reduce((byName, sale) => {
      const key = sale.name.toLowerCase();
      const row = byName.get(key) ?? { name: sale.name, amount: 0, units: 0 };
      return byName.set(key, {
        ...row,
        amount: row.amount + sale.amount,
        units: row.units + sale.units,
      });
    }, new Map<string, TopSeller>());
  return [...rows.values()]
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
};

/** Bookings from now on for one page, soonest first. */
export const upcomingBookings = (
  appointments: Appointment[],
  service: ServiceId,
  from: Date,
): Appointment[] =>
  appointments
    .filter(
      (a) =>
        (a.status === "booked" || a.status === "rescheduled") &&
        new Date(a.start_at).getTime() >= from.getTime() &&
        // A title that names the work wins; the bay is for details otherwise
        (serviceOf(a.title) ??
          (a.resource === "detailing-bay" ? "detailing" : null)) === service,
    )
    .sort((a, b) => a.start_at.localeCompare(b.start_at));

/** Open jobs in these categories, newest first. */
export const openJobs = (deals: Deal[], categories: string[]): Deal[] =>
  deals
    .filter(
      (d) =>
        categories.includes(d.category) &&
        OPEN_STAGES.includes(d.stage) &&
        !d.archived_at,
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Orders per weekday, Monday first; weekend days only when something sold. */
export const ordersByWeekday = (
  sales: ServiceSale[],
  service: ServiceId,
): Array<{ day: string; orders: number }> => {
  const ordersOn = (weekday: number) =>
    new Set(
      sales
        .filter(
          (s) =>
            s.service === service &&
            new Date(`${shopDayKey(s.at)}T12:00:00Z`).getUTCDay() === weekday,
        )
        .map((s) => s.orderId),
    ).size;
  return [1, 2, 3, 4, 5, 6, 0]
    .map((weekday) => ({ day: WEEKDAYS[weekday], orders: ordersOn(weekday) }))
    .filter((row, i) => i < 5 || row.orders > 0);
};
