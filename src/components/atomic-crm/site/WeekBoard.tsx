import { Counter } from "./Counter";
// The next five open days in the shop: who is in, and the spots still to sell.
import { Plus } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";

import { contactName } from "../operations/format";
import { BAY_SLOTS_PER_DAY } from "../operations/metrics";
import { formatShopDay, shopDayKey } from "../operations/shopTime";
import type { Appointment, Contact } from "../types";
import { useCreate } from "./createContext";
import type { SiteData } from "./useSiteData";
import { type BoardDay, boardDays } from "./weekBoard";

const Booking = ({
  booking,
  contact,
  day,
  kind,
}: {
  booking: Appointment;
  contact?: Contact;
  day: string;
  kind: "bay" | "eric";
}) => (
  <Link
    to={`/calendar?date=${day}&view=day`}
    className="lab-spot"
    data-kind={kind}
  >
    <b>{contactName(contact) || booking.title}</b>
    <span>
      {[kind === "eric" ? "Eric" : null, booking.vehicle ?? booking.title]
        .filter(Boolean)
        .join(", ")}
    </span>
  </Link>
);

export const WeekBoard = ({ data }: { data: SiteData }) => {
  const { appointments, contactsById, now } = data.shop;
  const create = useCreate();
  const days = useMemo(() => boardDays(appointments, now), [appointments, now]);
  const free = days.reduce((s, d) => s + d.free, 0);
  const today = shopDayKey(now);
  const contactOf = (a: Appointment) =>
    a.contact_id == null ? undefined : contactsById.get(a.contact_id);
  const row = (day: BoardDay, list: Appointment[], kind: "bay" | "eric") =>
    list.map((a) => (
      <Booking
        key={a.id}
        booking={a}
        contact={contactOf(a)}
        day={day.key}
        kind={kind}
      />
    ));

  return (
    <section className="lab-block">
      <div className="lab-block-head">
        <h2>Coming in</h2>
        <p className="lab-read">
          <b>{data.isPending ? "..." : <Counter text={free} />}</b>
          <span>
            of {days.length * BAY_SLOTS_PER_DAY} detailing spots still open
          </span>
        </p>
      </div>
      <ol className="lab-week">
        {days.map((day) => (
          <li key={day.key} data-today={day.key === today ? "" : undefined}>
            <Link to={`/calendar?date=${day.key}&view=day`}>
              <span>
                {day.key === today
                  ? "Today"
                  : formatShopDay(day.key, { weekday: "short" })}
              </span>
              <b>{formatShopDay(day.key, { day: "numeric" })}</b>
            </Link>
            <div>
              {row(day, day.bay, "bay")}
              {data.isPending
                ? null
                : Array.from({ length: day.free }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      className="lab-spot lab-spot--free"
                      onClick={() => create("booking", { day: day.key })}
                      aria-label={`Open spot on ${formatShopDay(day.key, {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                      })}: add a booking`}
                    >
                      <Plus aria-hidden="true" />
                      Open spot
                    </button>
                  ))}
              {row(day, day.eric, "eric")}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};
