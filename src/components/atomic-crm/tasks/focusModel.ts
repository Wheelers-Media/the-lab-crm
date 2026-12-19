// Tasks as one decision at a time: the task worth the most money and still
// fresh comes first, and each kind of task asks the question that closes it.
import type { JobStep } from "../checks/jobJourney";
import type { Contact, Deal, Order, ShopifyCheckout, Task } from "../types";

export type Answer = {
  id: string;
  label: string;
  /** What happens to the customer's open job, if they have one. */
  move?: JobStep;
  /** The main answer gets the filled button. */
  main?: boolean;
};

export interface Ask {
  kind: string;
  question: string;
  answers: Answer[];
}

const BUILT: Answer = { id: "built", label: "We built it", move: "picked_up" };
const QUOTE: Answer = { id: "quote", label: "Quote it", move: "quoted" };
const GHOSTED: Answer = { id: "ghosted", label: "Ghosted", move: "not_now" };

const ASKS: Record<string, Ask> = {
  "send-quote": {
    kind: "Send a quote",
    question: "Did the quote go out?",
    answers: [{ ...QUOTE, label: "Quote sent", main: true }, BUILT, GHOSTED],
  },
  "follow-up": {
    kind: "Follow up on a quote",
    question: "Did they go ahead?",
    answers: [
      { ...BUILT, main: true },
      { ...QUOTE, label: "Quote it again" },
      GHOSTED,
    ],
  },
  call: {
    kind: "Call them",
    question: "Did they order or book?",
    answers: [
      { id: "ordered", label: "They ordered", main: true },
      QUOTE,
      GHOSTED,
    ],
  },
  deposit: {
    kind: "Deposit",
    question: "Did they pay the $50 deposit?",
    answers: [
      { id: "paid", label: "Paid", main: true, move: "booked" },
      GHOSTED,
    ],
  },
  "drop-off": {
    kind: "Drop-off",
    question: "Did the job happen?",
    answers: [
      { ...BUILT, move: "done", main: true },
      { id: "no-show", label: "No-show", move: "not_now" },
    ],
  },
  text: {
    kind: "Ask for a review",
    question: "Did you send the review ask?",
    answers: [
      { id: "asked", label: "Asked", main: true },
      { id: "skip-review", label: "Not this one" },
    ],
  },
};

export const askFor = (task: Pick<Task, "type">): Ask =>
  ASKS[task.type] ?? {
    kind: "Task",
    question: "Is this done?",
    answers: [{ id: "done", label: "Done", main: true }, QUOTE, GHOSTED],
  };

/** How much a task is worth to answer, in rough order of urgency. */
const WEIGHT: Record<string, number> = {
  deposit: 3,
  "send-quote": 3,
  call: 2.5,
  "follow-up": 2,
  "drop-off": 1,
  text: 0.5,
};
const DAY_MS = 86_400_000;
const MAX_VALUE = 10_000;
const MAX_STALE_DAYS = 90;

/** "$2,100.00" written in a task's own text. */
export const amountInText = (text: string): number => {
  const match = text.match(/\$\s?([\d,]+(?:\.\d{2})?)/);
  return match ? Number(match[1].replace(/,/g, "")) : 0;
};

export interface FocusTask {
  task: Task;
  deal: Deal | null;
  value: number;
  daysLate: number;
  score: number;
}

/** The customer's newest job that is still open. */
const openDealOf = (deals: Deal[], contactId: Task["contact_id"]) =>
  deals
    .filter(
      (d) =>
        !d.archived_at &&
        d.stage !== "won" &&
        d.stage !== "lost" &&
        (d.contact_ids ?? []).includes(contactId),
    )
    .sort((a, b) =>
      (b.created_at ?? "").localeCompare(a.created_at ?? ""),
    )[0] ?? null;

/**
 * Open tasks, best first: the most money on the line, the most urgent kind,
 * and fresher before stale (a quote from three months ago has usually gone).
 */
export const focusQueue = (
  tasks: Task[],
  deals: Deal[],
  now: Date,
): FocusTask[] =>
  tasks
    .filter((t) => !t.done_date)
    .map((task) => {
      const deal = openDealOf(deals, task.contact_id);
      const value = Number(deal?.amount) || amountInText(task.text);
      const daysLate = Math.max(
        0,
        Math.floor(
          (now.getTime() - new Date(task.due_date).getTime()) / DAY_MS,
        ),
      );
      const score =
        (WEIGHT[task.type] ?? 1) * 100 +
        Math.min(value, MAX_VALUE) / 20 -
        Math.min(daysLate, MAX_STALE_DAYS) * 2;
      return { task, deal, value, daysLate, score };
    })
    .sort((a, b) => b.score - a.score || Number(a.task.id) - Number(b.task.id));

const paid = (o: Order) =>
  !o.is_deposit &&
  !o.cancelled_at &&
  (o.financial_status === "paid" ||
    o.financial_status === "partially_refunded");

export interface CustomerValue {
  spent: number;
  orders: number;
  /** Months since the first paid order, or since they first showed up. */
  months: number;
}

export const customerValue = (
  contact: Pick<Contact, "id" | "first_seen"> | undefined,
  orders: Order[],
  now: Date,
): CustomerValue => {
  const mine = contact
    ? orders.filter((o) => o.contact_id === contact.id && paid(o))
    : [];
  const first = mine.map((o) => o.ordered_at).sort()[0] ?? contact?.first_seen;
  return {
    spent: mine.reduce((sum, o) => sum + o.total - (o.refunded_amount ?? 0), 0),
    orders: mine.length,
    months: first
      ? Math.max(
          0,
          Math.round(
            (now.getTime() - new Date(first).getTime()) / (DAY_MS * 30.44),
          ),
        )
      : 0,
  };
};

export interface ShopValue {
  /** What an average paying customer has spent with the shop. */
  averageCustomer: number;
  /** Share of customers who came back for a second paid order. */
  repeatShare: number;
}

export const shopValue = (orders: Order[]): ShopValue => {
  const byContact = new Map<Order["contact_id"], number[]>();
  for (const o of orders.filter(paid)) {
    if (o.contact_id == null) continue;
    byContact.set(o.contact_id, [
      ...(byContact.get(o.contact_id) ?? []),
      o.total - (o.refunded_amount ?? 0),
    ]);
  }
  const totals = [...byContact.values()];
  if (!totals.length) return { averageCustomer: 0, repeatShare: 0 };
  return {
    averageCustomer:
      totals.reduce((s, t) => s + t.reduce((a, b) => a + b, 0), 0) /
      totals.length,
    repeatShare: totals.filter((t) => t.length > 1).length / totals.length,
  };
};

const OPEN_STAGES = new Set([
  "intake",
  "qualified",
  "quoted",
  "parts_on_the_way",
  "ready_to_book",
]);

export interface OnTheTable {
  total: number;
  jobs: number;
  carts: number;
}

/**
 * Money still to win: open jobs not yet booked, plus carts left in the last
 * two weeks, counted once per customer (people rebuild the same cart).
 */
export const onTheTable = (
  deals: Deal[],
  checkouts: ShopifyCheckout[],
): OnTheTable => {
  const jobs = deals
    .filter((d) => !d.archived_at && OPEN_STAGES.has(d.stage))
    .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  const latest = new Map<string, ShopifyCheckout>();
  for (const c of checkouts.filter((c) => !c.completed_at)) {
    const who = String(c.contact_id ?? c.email ?? c.phone ?? c.checkout_token);
    const seen = latest.get(who);
    if (!seen || c.checkout_updated_at > seen.checkout_updated_at)
      latest.set(who, c);
  }
  const carts = [...latest.values()].reduce((sum, c) => sum + c.total, 0);
  return { total: jobs + carts, jobs, carts };
};
