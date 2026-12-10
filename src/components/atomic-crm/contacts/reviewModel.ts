// When a customer is due a review ask, worked out from plain records so the
// rule can be read (and tested) without a database. The work a customer has
// finished is a paid order, a job that was picked up (or won), or an
// appointment they kept; the most recent one is what the text talks about.
import { reviewAsk, reviewSubject } from "../shopfloor/reviewAsk";
import type { Appointment, Deal, Order } from "../types";

const DAY_MS = 86_400_000;

/**
 * A fresh start: nobody knew which review asks had gone out, so everything
 * ordered before this moment counts as done. Only newer orders are asked.
 */
export const REVIEW_FRESH_START = "2026-11-26T20:00:00Z";

/** A review asked later than this reads as spam, so the card stays quiet. */
export const REVIEW_WINDOW_DAYS = 30;

export interface ReviewAskPlan {
  /** The pre-filled text, ready for Messages. */
  text: string;
  /** What the text calls the work, to show beside the button. */
  subject: string;
  /** "order #1201", "Ceramic tint", ... for the line explaining the ask. */
  what: string;
  /** When the work was finished. */
  at: string;
}

interface FinishedWork {
  at: string;
  names: string[];
  what: string;
}

/** Orders paid and handed over at the shop, so the work is done when paid. */
const IN_PERSON_SOURCES = ["pos", "shopify_draft_order"];

/**
 * Whether the customer has the work in hand. An order tied to a job (parts
 * shipped to the shop to install) is finished when the job is picked up, so
 * the job decides, not the order. An online order is finished once Shopify
 * marks it fulfilled; a paid order that is still waiting to ship is not.
 */
export const isOrderWorkDone = (
  order: Pick<Order, "deal_id" | "source" | "fulfillment_status">,
): boolean =>
  order.deal_id == null &&
  (order.fulfillment_status === "fulfilled" ||
    IN_PERSON_SOURCES.includes(order.source ?? ""));

const orderWhat = (order: Order): string =>
  order.order_number ? `order ${order.order_number}` : "purchase";

/** Everything the customer has finished, with the names to read the work from. */
const finishedWork = (
  orders: Order[],
  appointments: Appointment[],
  deals: Deal[],
): FinishedWork[] => {
  const out: FinishedWork[] = [];
  for (const order of orders) {
    if (order.cancelled_at || order.is_deposit) continue;
    if (!isOrderWorkDone(order)) continue;
    out.push({
      at: order.ordered_at,
      names: (order.line_items ?? []).map((line) => line.name),
      what: orderWhat(order),
    });
  }
  for (const deal of deals) {
    if (deal.archived_at) continue;
    const finished = deal.work_status === "picked_up" || deal.stage === "won";
    if (!finished) continue;
    out.push({
      at:
        deal.work_status_changed_at ?? deal.stage_changed_at ?? deal.updated_at,
      names: [deal.name],
      what: deal.name,
    });
  }
  for (const appointment of appointments) {
    if (appointment.status !== "completed") continue;
    out.push({
      at: appointment.start_at,
      names: [appointment.title],
      what: appointment.title,
    });
  }
  return out;
};

export interface ReviewAskInput {
  firstName?: string | null;
  /** The contact's main vehicle, when they have one. */
  vehicle?: string | null;
  orders?: Order[];
  appointments?: Appointment[];
  deals?: Deal[];
  now?: Date;
  /** Work finished before this is treated as already asked about. */
  since?: string;
}

/**
 * The review ask for this customer, or null when nothing has been finished in
 * the last 30 days, so the profile does not keep offering the same text.
 */
export const reviewAskFor = ({
  firstName,
  vehicle,
  orders = [],
  appointments = [],
  deals = [],
  now = new Date(),
  since = REVIEW_FRESH_START,
}: ReviewAskInput): ReviewAskPlan | null => {
  const t = now.getTime();
  const latest = finishedWork(orders, appointments, deals)
    .filter((work) => {
      const at = new Date(work.at).getTime();
      return (
        !Number.isNaN(at) &&
        work.at >= since &&
        at <= t &&
        t - at < REVIEW_WINDOW_DAYS * DAY_MS
      );
    })
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  if (!latest) return null;

  return {
    text: reviewAsk({ firstName, vehicle, names: latest.names }),
    subject: reviewSubject({ names: latest.names, vehicle }),
    what: latest.what,
    at: latest.at,
  };
};
