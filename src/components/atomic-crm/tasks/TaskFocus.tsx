// Tasks, one at a time: the most important open task, the customer's worth to
// the shop beside the money still on the table, and a question to answer.
import { useGetList, useGetOne, useNotify, useUpdate } from "ra-core";
import { Mail, MessageSquare, Phone, Shuffle } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import { MOVES } from "../checks/jobJourney";
import { Counter } from "../site/Counter";
import { money } from "../operations/format";
import type { Contact, Deal, Order, ShopifyCheckout, Task } from "../types";
import {
  type Answer,
  askFor,
  customerValue,
  focusQueue,
  onTheTable,
  shopValue,
} from "./focusModel";
import "./task-focus.css";

const ALL = { page: 1, perPage: 5000 };
const CART_DAYS = 14;

const useFocusData = () => {
  const now = useMemo(() => new Date(), []);
  const tasks = useGetList<Task>("tasks", {
    pagination: ALL,
    sort: { field: "due_date", order: "ASC" },
    filter: { "done_date@is": null },
  });
  const deals = useGetList<Deal>("deals", {
    pagination: ALL,
    sort: { field: "created_at", order: "DESC" },
    filter: { "archived_at@is": null },
  });
  const orders = useGetList<Order>("orders", {
    pagination: ALL,
    sort: { field: "ordered_at", order: "DESC" },
  });
  const checkouts = useGetList<ShopifyCheckout>("shopify_checkouts", {
    pagination: ALL,
    sort: { field: "checkout_updated_at", order: "DESC" },
    filter: {
      "checkout_updated_at@gte": new Date(
        now.getTime() - CART_DAYS * 86_400_000,
      ).toISOString(),
    },
  });
  return {
    now,
    queue: useMemo(
      () => focusQueue(tasks.data ?? [], deals.data ?? [], now),
      [tasks.data, deals.data, now],
    ),
    table: useMemo(
      () => onTheTable(deals.data ?? [], checkouts.data ?? []),
      [deals.data, checkouts.data],
    ),
    shop: useMemo(() => shopValue(orders.data ?? []), [orders.data]),
    orders: orders.data ?? [],
    isPending: tasks.isPending || deals.isPending,
  };
};

const fullName = (c?: Contact) =>
  c ? `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim() : "";

const Big = ({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: number;
  note: string;
  tone?: "table";
}) => (
  <div className="lab-tf-big" data-tone={tone}>
    <span className="lab-tf-big-l">{label}</span>
    <span className="lab-tf-big-n">
      <Counter text={money(value)} />
    </span>
    <span className="lab-tf-big-s">{note}</span>
  </div>
);

const months = (n: number) =>
  n < 1
    ? "new this month"
    : n < 24
      ? `${n} months`
      : `${Math.round(n / 12)} years`;

export const TaskFocus = () => {
  const { now, queue, table, shop, orders, isPending } = useFocusData();
  const [skipped, setSkipped] = useState<Task["id"][]>([]);
  const [cleared, setCleared] = useState(0);
  const [pick, setPick] = useState<Task["id"] | null>(null);
  const [update] = useUpdate();
  const notify = useNotify();

  const open = queue.filter((q) => !skipped.includes(q.task.id));
  const current =
    open.find((q) => q.task.id === pick) ?? open[0] ?? queue[0] ?? null;
  const { data: contact } = useGetOne<Contact>(
    "contacts",
    { id: current?.task.contact_id },
    { enabled: current?.task.contact_id != null },
  );
  const value = customerValue(contact, orders, now);

  if (isPending) return <p className="lab-tf-wait">Finding the next task…</p>;

  const header = (
    <div className="lab-tf-bigs">
      <Big
        label={contact ? `${fullName(contact)}, lifetime` : "This customer"}
        value={value.spent}
        note={
          value.orders
            ? `${value.orders} paid ${value.orders === 1 ? "order" : "orders"} · customer ${months(value.months)}`
            : `No paid orders yet · average customer ${money(shop.averageCustomer)}`
        }
      />
      <Big
        label="On the table"
        value={table.total}
        note={`${money(table.jobs)} in open jobs · ${money(table.carts)} in carts left`}
        tone="table"
      />
    </div>
  );

  if (!current) {
    return (
      <div className="lab-tf">
        {header}
        <section className="lab-tf-card lab-tf-clear">
          <h2>All clear.</h2>
          <p>
            No open tasks. New ones show up here as quotes and carts come in.
          </p>
        </section>
      </div>
    );
  }

  const { task, deal, daysLate } = current;
  const ask = askFor(task);
  const phone = contact?.phone_jsonb?.[0]?.number;
  const email = contact?.email_jsonb?.[0]?.email;
  const next = () => setPick(null);

  const answer = (a: Answer) => {
    update(
      "tasks",
      {
        id: task.id,
        data: { done_date: new Date().toISOString() },
        previousData: task,
      },
      { mutationMode: "undoable" },
    );
    if (a.move && deal)
      update(
        "deals",
        { id: deal.id, data: MOVES[a.move], previousData: deal },
        { mutationMode: "undoable" },
      );
    setCleared((n) => n + 1);
    next();
    notify(
      a.move && deal ? `${a.label}. Job moved on.` : `${a.label}. Task closed.`,
      { undoable: true },
    );
  };

  const notYet = () => {
    const tomorrow = new Date(now.getTime() + 86_400_000);
    update(
      "tasks",
      {
        id: task.id,
        data: { due_date: tomorrow.toISOString().slice(0, 10) },
        previousData: task,
      },
      { mutationMode: "undoable" },
    );
    next();
    notify("Moved to tomorrow.", { undoable: true });
  };

  const surprise = () => {
    const others = open.filter((q) => q.task.id !== task.id);
    if (others.length)
      setPick(others[Math.floor(Math.random() * others.length)].task.id);
  };

  return (
    <div className="lab-tf">
      <article className="lab-tf-card" aria-labelledby="lab-tf-task">
        <div className="lab-tf-top">
          <span className="lab-tf-kind">{ask.kind}</span>
          <span className="lab-tf-count">
            {daysLate > 0
              ? `${daysLate} ${daysLate === 1 ? "day" : "days"} late · `
              : ""}
            {queue.length} open{cleared ? ` · ${cleared} cleared` : ""}
          </span>
        </div>
        <h2 id="lab-tf-task">{task.text}</h2>
        <div className="lab-tf-who">
          {contact ? (
            <Link to={`/contacts/${contact.id}/show`} className="lab-tf-name">
              {fullName(contact)}
            </Link>
          ) : null}
          {current.value ? (
            <span className="lab-tf-worth">{money(current.value)} on this</span>
          ) : null}
          {deal ? (
            <Link to={`/deals/${deal.id}/show`} className="lab-tf-link">
              Open the job
            </Link>
          ) : null}
        </div>
        <div className="lab-tf-reach">
          {phone ? (
            <>
              <a href={`tel:${phone}`}>
                <Phone aria-hidden="true" /> Call
              </a>
              <a href={`sms:${phone}`}>
                <MessageSquare aria-hidden="true" /> Text
              </a>
            </>
          ) : null}
          {email ? (
            <a href={`mailto:${email}`}>
              <Mail aria-hidden="true" /> Email
            </a>
          ) : null}
        </div>
        <h3>{ask.question}</h3>
        <div className="lab-tf-answers">
          {ask.answers.map((a) => (
            <button
              key={a.id}
              type="button"
              data-main={a.main ? "" : undefined}
              data-ghost={
                a.id === "ghosted" || a.id === "no-show" ? "" : undefined
              }
              onClick={() => answer(a)}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="lab-tf-later">
          <button type="button" onClick={notYet}>
            Not yet, tomorrow
          </button>
          <button
            type="button"
            onClick={() => {
              setSkipped((s) => [...s, task.id]);
              next();
            }}
          >
            Skip for now
          </button>
          <button type="button" onClick={surprise} disabled={open.length < 2}>
            <Shuffle aria-hidden="true" /> Surprise me
          </button>
        </div>
      </article>
      {header}
    </div>
  );
};
