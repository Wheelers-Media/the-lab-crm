// Where a job really is. The stage someone set is the start; the booking's
// date, the shop floor, the payment and the shipping move it on, so a job
// nobody dragged still lands in the right column.
import { shopDayKey } from "../operations/shopTime";
import type { Appointment, Deal, Order } from "../types";
import { isPartsOnly } from "./jobs";

export type JobStep =
  | "request"
  | "quoted"
  | "parts"
  | "ready"
  | "booked"
  | "in_shop"
  | "done"
  | "paid"
  | "picked_up"
  | "shipped"
  | "not_now";

export const STEPS: Array<{ id: JobStep; label: string; hint: string }> = [
  { id: "request", label: "Request", hint: "New, not quoted yet" },
  { id: "quoted", label: "Quoted", hint: "Waiting on a yes" },
  { id: "parts", label: "Parts coming", hint: "Ordered, not here yet" },
  { id: "ready", label: "Ready to book", hint: "Needs a date" },
  { id: "booked", label: "Booked", hint: "Coming in" },
  { id: "in_shop", label: "In the shop", hint: "Being worked on" },
  { id: "done", label: "Done", hint: "Work finished, not paid" },
  { id: "paid", label: "Paid", hint: "Waiting for pickup" },
  { id: "picked_up", label: "Picked up", hint: "Finished" },
  { id: "shipped", label: "Shipped", hint: "Parts sent, no install" },
];

export const STEP_LABEL = Object.fromEntries(
  [...STEPS, { id: "not_now", label: "Not now" }].map((s) => [s.id, s.label]),
) as Record<JobStep, string>;

/** What moving a card to a step writes; Paid and Shipped come from Shopify. */
export const MOVES: Partial<Record<JobStep, Partial<Deal>>> = {
  request: { stage: "intake", work_status: null },
  quoted: { stage: "quoted", work_status: null },
  parts: { stage: "parts_on_the_way", work_status: null },
  ready: { stage: "ready_to_book", work_status: null },
  booked: { stage: "booked", work_status: null },
  in_shop: { stage: "booked", work_status: "in_shop" },
  done: { stage: "booked", work_status: "ready" },
  picked_up: { stage: "won", work_status: "picked_up" },
  not_now: { stage: "lost" },
};

export interface JobJourney {
  step: JobStep;
  /** A paid order (or deposit) came in before the booking's date. */
  paidFirst: boolean;
  /** Only parts were bought and nothing is booked: shipped, or install it? */
  partsOnly: boolean;
  /** The booking has passed but the job was never moved on. */
  stillSaysBooked: boolean;
  /** The booking that matters: the next one, or the last one. */
  booking: Appointment | null;
}

const isPaid = (o: Order) =>
  !o.cancelled_at &&
  ["paid", "partially_refunded"].includes(o.financial_status ?? "");

export const journeyOf = (
  deal: Deal,
  appointments: Appointment[],
  orders: Order[],
  now: Date,
): JobJourney => {
  const today = shopDayKey(now);
  const live = appointments
    .filter((a) => a.status !== "cancelled")
    .sort((a, b) => a.start_at.localeCompare(b.start_at));
  const next = live.find((a) => shopDayKey(a.start_at) >= today) ?? null;
  const last = live[live.length - 1] ?? null;
  const booking = next ?? last;
  const paidOrders = orders.filter(isPaid);
  const paid = paidOrders.some((o) => !o.is_deposit);
  const first = live[0];
  const paidFirst =
    !!first && paidOrders.some((o) => o.ordered_at < first.start_at);
  const partsOnly =
    !live.length && orders.length > 0 && orders.every(isPartsOnly);
  const shipped =
    partsOnly && orders.some((o) => o.fulfillment_status === "fulfilled");
  const passed =
    !next && !!last && shopDayKey(last.end_at ?? last.start_at) < today;
  const base = { paidFirst, partsOnly, booking, stillSaysBooked: false };

  if (deal.stage === "lost") return { ...base, step: "not_now" };
  if (shipped) return { ...base, step: "shipped" };
  if (deal.work_status === "picked_up") return { ...base, step: "picked_up" };
  if (deal.work_status === "ready")
    return { ...base, step: paid ? "paid" : "done" };
  if (deal.work_status === "in_shop" || deal.work_status === "waiting_parts")
    return { ...base, step: "in_shop" };
  if (deal.stage === "booked" || deal.stage === "won") {
    if (next && shopDayKey(next.start_at) === today)
      return { ...base, step: "in_shop" };
    if (next) return { ...base, step: "booked" };
    if (passed || deal.stage === "won")
      return {
        ...base,
        step: paid ? "paid" : "done",
        stillSaysBooked: deal.stage === "booked" && passed,
      };
    return { ...base, step: paid ? "paid" : "booked" };
  }
  if (paid && partsOnly) return { ...base, step: "paid" };
  const early: Record<string, JobStep> = {
    intake: "request",
    qualified: "request",
    quoted: "quoted",
    parts_on_the_way: "parts",
    ready_to_book: "ready",
  };
  return { ...base, step: early[deal.stage] ?? "request" };
};
