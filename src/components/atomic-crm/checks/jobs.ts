// Jobs and orders that have moved on in real life but not in the CRM.
import { serviceOf } from "../site/serviceModel";
import { cleanPurchaseName } from "../shop/purchasesModel";
import type { Appointment, Order } from "../types";
import { type JobStep } from "./jobJourney";

const PARTS = new Set([
  "power",
  "egr",
  "ccv",
  "exhaust",
  "accessories",
  "gridiron",
]);
const LABOUR = /labou?r|install|shop rate|hours?\b/i;

export interface StuckQuestion {
  kind: "stuck";
  key: string;
  /** Jobs whose booking has passed but still say Booked. */
  count: number;
}

export interface PartsOnlyQuestion {
  kind: "parts-only";
  key: string;
  order: Order;
}

/** True when every line is a part and nothing on it is labour. */
export const isPartsOnly = (order: Order): boolean => {
  const names = (order.line_items ?? []).map((l) =>
    cleanPurchaseName(String(l.name ?? "")),
  );
  if (!names.length || names.some((n) => LABOUR.test(n))) return false;
  return names.every((n) => {
    const service = serviceOf(n);
    return service != null && PARTS.has(service);
  });
};

export const stuckQuestion = (
  steps: Array<{ step: JobStep; stillSaysBooked: boolean }>,
): StuckQuestion | null => {
  const count = steps.filter((s) => s.stillSaysBooked).length;
  return count ? { kind: "stuck", key: `stuck:${count}`, count } : null;
};

/** True when the customer or the job has a live booking from the order on. */
const hasInstall = (o: Order, appointments: Appointment[]) =>
  appointments.some(
    (a) =>
      a.status !== "cancelled" &&
      a.start_at >= o.ordered_at.slice(0, 10) &&
      ((o.deal_id != null && a.deal_id === o.deal_id) ||
        (o.contact_id != null && a.contact_id === o.contact_id)),
  );

/** Paid parts orders with no install booked and not sent yet. */
export const partsOnlyQuestions = (
  orders: Order[],
  appointments: Appointment[] = [],
): PartsOnlyQuestion[] =>
  orders
    .filter(
      (o) =>
        !o.cancelled_at &&
        !o.is_deposit &&
        !hasInstall(o, appointments) &&
        !o.fulfillment_status &&
        ["paid", "partially_refunded"].includes(o.financial_status ?? "") &&
        isPartsOnly(o),
    )
    .map((order) => ({
      kind: "parts-only" as const,
      key: `parts:${order.id}`,
      order,
    }));
