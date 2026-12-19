// The job board: one column per real step a job goes through, from request to
// picked up. Columns read what happened (bookings, payments, shipping), so a job
// whose day passed doesn't sit in Booked. Moving a card is a menu, not a drag.
import { useGetList, useListContext, useNotify, useUpdate } from "ra-core";
import { useMemo } from "react";
import { Link } from "react-router";

import { type JobStep, MOVES, STEP_LABEL } from "../checks/jobJourney";
import { money } from "../operations/format";
import {
  addDays,
  formatShopDay,
  formatShopTime,
  shopDayKey,
} from "../operations/shopTime";
import { useAppointments } from "../operations/useOperationsData";
import type { Deal, Order } from "../types";
import { type BoardJob, boardColumns } from "./jobBoard";
import { familyOfText } from "../site/serviceColors";
import { ServiceKey } from "../site/ServiceKey";
import "./job-board.css";

const LOOK_BACK_DAYS = 120;
const MOVE_TO = (Object.keys(MOVES) as JobStep[]).filter(
  (step) => step !== "not_now",
);

const useBoard = (deals: Deal[]) => {
  const now = useMemo(() => new Date(), []);
  const today = shopDayKey(now);
  const { appointments, isPending } = useAppointments(
    addDays(today, -LOOK_BACK_DAYS),
    addDays(today, 60),
  );
  const orders = useGetList<Order>("orders", {
    pagination: { page: 1, perPage: 5000 },
    sort: { field: "ordered_at", order: "DESC" },
    filter: {
      "ordered_at@gte": new Date(
        `${addDays(today, -LOOK_BACK_DAYS)}T00:00:00Z`,
      ).toISOString(),
    },
  });
  const columns = useMemo(
    () => boardColumns(deals, appointments, orders.data ?? [], now),
    [deals, appointments, orders.data, now],
  );
  return { columns, isPending: isPending || orders.isPending, today };
};

const Card = ({ job, today }: { job: BoardJob; today: string }) => {
  const { deal, journey } = job;
  const [update, { isPending }] = useUpdate();
  const notify = useNotify();
  const booking = journey.booking;
  const bookingDay = booking ? shopDayKey(booking.start_at) : null;

  const move = (step: JobStep) =>
    update(
      "deals",
      { id: deal.id, data: MOVES[step], previousData: deal },
      {
        mutationMode: "optimistic",
        onSuccess: () => notify(`Moved to ${STEP_LABEL[step]}.`),
        onError: () =>
          notify("Could not move the job. Try again.", { type: "error" }),
      },
    );

  return (
    <li
      className="lab-jb-card"
      data-svc={
        familyOfText(deal.name, deal.category, deal.description) ?? "none"
      }
      data-warn={journey.stillSaysBooked || undefined}
    >
      <Link to={`/deals/${deal.id}/show`} className="lab-jb-open">
        <strong>{deal.name}</strong>
        {Number(deal.amount) ? (
          <span className="lab-jb-amount">{money(Number(deal.amount))}</span>
        ) : null}
      </Link>
      <div className="lab-jb-tags">
        {booking && bookingDay ? (
          <span data-today={bookingDay === today || undefined}>
            {bookingDay === today
              ? `Today ${formatShopTime(booking.start_at)}`
              : formatShopDay(bookingDay, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
          </span>
        ) : null}
        {journey.paidFirst ? <span data-good="">Paid first</span> : null}
        {journey.partsOnly ? <span>Parts only</span> : null}
        {journey.stillSaysBooked ? (
          <span data-warn="">Day passed, still Booked</span>
        ) : null}
      </div>
      <label className="lab-jb-move">
        <span className="sr-only">Move {deal.name} to</span>
        <select
          value=""
          disabled={isPending}
          onChange={(e) => e.target.value && move(e.target.value as JobStep)}
        >
          <option value="">Move to…</option>
          {MOVE_TO.filter((s) => s !== journey.step).map((s) => (
            <option key={s} value={s}>
              {STEP_LABEL[s]}
            </option>
          ))}
          <option value="not_now">Not now</option>
        </select>
      </label>
    </li>
  );
};

/** Reads the jobs from the surrounding list, so filters and search still apply. */
export const JobBoard = () => {
  const { data } = useListContext<Deal>();
  const deals = useMemo(
    () => (data ?? []).filter((d) => d.stage !== "lost"),
    [data],
  );
  const { columns, isPending, today } = useBoard(deals);
  if (isPending) return <p className="lab-jb-loading">Loading jobs…</p>;

  return (
    <>
      <ServiceKey className="lab-jb-key" />
      <div className="lab-jb" role="list" aria-label="Jobs by step">
        {columns.map((column) => (
          <section
            key={column.id}
            className="lab-jb-col"
            role="listitem"
            aria-labelledby={`lab-jb-${column.id}`}
          >
            <header>
              <h2 id={`lab-jb-${column.id}`}>
                {column.label}
                <span>{column.jobs.length}</span>
              </h2>
              <p>
                {column.total ? money(column.total) : column.hint}
                {column.id === "picked_up" || column.id === "shipped"
                  ? " · last 30 days"
                  : ""}
              </p>
            </header>
            <ul>
              {column.jobs.map((job) => (
                <Card key={job.deal.id} job={job} today={today} />
              ))}
            </ul>
            {!column.jobs.length ? (
              <p className="lab-jb-empty">Nothing here</p>
            ) : null}
          </section>
        ))}
      </div>
    </>
  );
};
