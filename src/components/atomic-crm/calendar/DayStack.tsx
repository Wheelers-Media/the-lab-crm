// The calendar as a list you can read at a glance: each day shows how full the
// bay is, then its bookings stacked by drop-off hour, one per row, full width.
import { Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

import { contactName } from "../operations/format";
import { DepositChip } from "../operations/OperationsWidgets";
import { formatShopDay, formatShopTime } from "../operations/shopTime";
import type { Appointment, Contact, Task } from "../types";
import { AppointmentDetail } from "./AppointmentDetail";
import { stackDay } from "./dayStack";
import { familyOfText } from "../site/serviceColors";
import { ServiceKey } from "../site/ServiceKey";
import type { GridDay } from "./TimeGrid";
import "./day-stack.css";

/** Drop-offs start at 8 a.m.; an open spot books into that hour. */
const DROP_OFF_MIN = 8 * 60;

const WHO = { "detailing-bay": "Bay", eric: "Eric" } as const;

const StatusChip = ({ appointment }: { appointment: Appointment }) =>
  appointment.status === "completed" ? (
    <span className="lab-chip lab-chip-muted">Done</span>
  ) : appointment.status === "no_show" ? (
    <span className="lab-chip lab-chip-danger">No-show</span>
  ) : (
    <DepositChip appointment={appointment} />
  );

const Row = ({
  appointment,
  contact,
  detailed,
}: {
  appointment: Appointment;
  contact?: Contact;
  detailed: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const person = contact ? contactName(contact) : null;
  const sub = [
    person && person !== appointment.title ? person : null,
    appointment.vehicle,
  ].filter(Boolean);
  return (
    <li>
      <button
        type="button"
        className="lab-ds-row"
        data-who={appointment.resource}
        data-svc={familyOfText(appointment.title, appointment.notes) ?? "none"}
        data-done={appointment.status !== "booked" ? "" : undefined}
        onClick={() => setOpen(true)}
      >
        <span className="lab-ds-time">
          {formatShopTime(appointment.start_at)}
        </span>
        <span className="lab-ds-main">
          <strong>{appointment.title}</strong>
          {sub.length ? <span>{sub.join(" · ")}</span> : null}
          {detailed && appointment.notes ? (
            <span className="lab-ds-notes">{appointment.notes}</span>
          ) : null}
        </span>
        <span className="lab-ds-tags">
          <span className="lab-ds-who">
            {WHO[appointment.resource as keyof typeof WHO] ?? "Shop"}
          </span>
          <StatusChip appointment={appointment} />
        </span>
      </button>
      {open ? (
        <AppointmentDetail
          appointment={appointment}
          contact={contact}
          open={open}
          onOpenChange={setOpen}
        />
      ) : null}
    </li>
  );
};

const BayMeter = ({ bay, capacity }: { bay: number; capacity: number }) => {
  const cells = Math.max(capacity, bay);
  const over = bay > capacity;
  return (
    <span className="lab-ds-meter" data-over={over ? "" : undefined}>
      <span aria-hidden="true">
        {Array.from({ length: cells }, (_, i) => (
          <i
            key={i}
            data-on={i < bay ? "" : undefined}
            data-extra={i >= capacity ? "" : undefined}
          />
        ))}
      </span>
      {over
        ? `${bay} booked, bay takes ${capacity}`
        : `${bay} of ${capacity} spots`}
    </span>
  );
};

const Day = ({
  dayKey,
  day,
  todayKey,
  contactOf,
  onCreate,
  onOpenDay,
  detailed,
}: {
  dayKey: string;
  day: GridDay;
  todayKey: string;
  contactOf: (a: Appointment) => Contact | undefined;
  onCreate: (day: string, minutes: number) => void;
  onOpenDay?: (day: string) => void;
  detailed: boolean;
}) => {
  const stacked = stackDay(day.appts, day.all);
  const isToday = dayKey === todayKey;
  const isPast = dayKey < todayKey;
  const title = (
    <>
      <span className="lab-ds-wd">
        {isToday ? "Today" : formatShopDay(dayKey, { weekday: "long" })}
      </span>
      <span className="lab-ds-date">
        {formatShopDay(dayKey, { month: "short", day: "numeric" })}
      </span>
    </>
  );
  return (
    <section
      className="lab-ds-day"
      data-today={isToday ? "" : undefined}
      aria-label={formatShopDay(dayKey, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })}
    >
      <header>
        {onOpenDay ? (
          <button type="button" onClick={() => onOpenDay(dayKey)}>
            {title}
          </button>
        ) : (
          <div>{title}</div>
        )}
        <BayMeter bay={stacked.bay} capacity={stacked.capacity} />
      </header>
      {stacked.groups.map((group) => (
        <div key={group.startMin} className="lab-ds-hour">
          <h4>
            {group.label}
            <span>{group.bookings.length}</span>
          </h4>
          <ul>
            {group.bookings.map((a) => (
              <Row
                key={a.id}
                appointment={a}
                contact={contactOf(a)}
                detailed={detailed}
              />
            ))}
          </ul>
        </div>
      ))}
      {!stacked.groups.length ? (
        <p className="lab-ds-empty">No bookings</p>
      ) : null}
      {!isPast
        ? Array.from({ length: Math.max(0, stacked.open) }, (_, i) => (
            <button
              key={i}
              type="button"
              className="lab-ds-open"
              onClick={() => onCreate(dayKey, DROP_OFF_MIN)}
            >
              <Plus aria-hidden="true" />
              Open drop-off spot
            </button>
          ))
        : null}
      {day.tasks.length ? (
        <p className="lab-ds-tasks">
          {day.tasks.length} {day.tasks.length === 1 ? "task" : "tasks"} due:{" "}
          {day.tasks
            .slice(0, 2)
            .map((t) => t.text)
            .join(", ")}
          {day.tasks.length > 2 ? "…" : ""}
        </p>
      ) : null}
    </section>
  );
};

/** One column per day on wide screens, days one under another on a phone. */
export const DayStack = ({
  days,
  byDay,
  todayKey,
  contactOf,
  onCreate,
  onOpenDay,
}: {
  days: string[];
  byDay: Map<string, GridDay & { tasks: Task[] }>;
  todayKey: string;
  contactOf: (a: Appointment) => Contact | undefined;
  onCreate: (day: string, minutes: number) => void;
  onOpenDay?: (day: string) => void;
}) => (
  <>
    <ServiceKey className="lab-ds-key" />
    <div
      className={cn("lab-ds", days.length === 1 && "lab-ds-single")}
      style={{ "--days": days.length } as React.CSSProperties}
    >
      {days.map((key) => (
        <Day
          key={key}
          dayKey={key}
          day={byDay.get(key) ?? { appts: [], all: [], tasks: [] }}
          todayKey={todayKey}
          contactOf={contactOf}
          onCreate={onCreate}
          onOpenDay={onOpenDay}
          detailed={days.length === 1}
        />
      ))}
    </div>
  </>
);
