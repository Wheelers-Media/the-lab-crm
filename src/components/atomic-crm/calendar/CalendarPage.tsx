import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useGetList } from "ra-core";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

import { bayLoad } from "../operations/metrics";
import { contactName } from "../operations/format";
import { DepositChip, ResourceChip } from "../operations/OperationsWidgets";
import {
  addDays,
  formatShopDay,
  formatShopTime,
  mondayOf,
  shopDayKey,
  startOfShopDay,
} from "../operations/shopTime";
import { useAppointments } from "../operations/useOperationsData";
import type { Appointment, Contact, Task } from "../types";
import { AddAppointment, AppointmentCreateDialog } from "./AddAppointment";
import { ActionRow } from "../misc/ActionRow";
import { AppointmentDetail } from "./AppointmentDetail";
import {
  CalendarFilterMenu,
  FilterForm,
  useCalendarFilters,
} from "./CalendarFilters";
import { matchesFilters } from "./filterModel";
import { MonthCompact, MonthGrid } from "./CalendarMonth";
import { MiniMonth } from "./MiniMonth";
import { monthDays, monthStart, shiftMonth } from "./monthRange";
import { TimeGrid } from "./TimeGrid";
import { snapToSlot } from "./gridLayout";
import { GoogleCalendarSync } from "./GoogleCalendarSync";
import { useAppointmentActions } from "./useAppointmentActions";

type View = "month" | "week" | "day" | "list";

/** The Schedule view lists this many days from the chosen date. */
const LIST_DAYS = 30;

const VISIBLE = ["booked", "completed", "no_show"];

const useCalendarParams = () => {
  const [params, setParams] = useSearchParams();
  const dateParam = params.get("date");
  const date =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
      ? dateParam
      : shopDayKey(new Date());
  const raw = params.get("view");
  const view: View =
    raw === "day" || raw === "month" || raw === "list" ? raw : "week";
  const go = (next: { date?: string; view?: View }) => {
    const p = new URLSearchParams(params);
    p.set("date", next.date ?? date);
    p.set("view", next.view ?? view);
    setParams(p, { replace: true });
  };
  return { date, view, go };
};

/**
 * One booking. The whole card opens the appointment: the customer to call, the
 * notes, and the Google event behind it.
 */
const AppointmentCard = ({
  appointment,
  contact,
  detailed,
}: {
  appointment: Appointment;
  contact?: Contact;
  detailed?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const { actions, swipeLeft, swipeRight } = useAppointmentActions({
    appointment,
    contact,
    onOpen: () => setOpen(true),
  });
  return (
    <>
      <ActionRow
        title={appointment.title}
        subtitle={`${formatShopDay(shopDayKey(appointment.start_at), { weekday: "short", day: "numeric", month: "short" })}, ${formatShopTime(appointment.start_at)}`}
        actions={actions}
        swipeLeft={swipeLeft}
        swipeRight={swipeRight}
      >
        <Card
          role="button"
          tabIndex={0}
          aria-label={`${appointment.title}, ${formatShopTime(appointment.start_at)}`}
          onClick={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setOpen(true);
            }
          }}
          className={cn(
            "p-3 gap-1 cursor-pointer transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary outline-none",
            // Finished bookings sit back on a quieter background; fading the
            // whole card took the grey text under readable contrast
            appointment.status !== "booked" && "bg-muted/40",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold lab-num">
              {formatShopTime(appointment.start_at)}
              {detailed ? ` to ${formatShopTime(appointment.end_at)}` : ""}
            </span>
            <ResourceChip resource={appointment.resource} />
          </div>
          <p className="text-sm font-medium leading-snug">
            {appointment.title}
          </p>
          {contact ? (
            <p className="text-xs text-muted-foreground">
              {contactName(contact)}
            </p>
          ) : null}
          {appointment.vehicle ? (
            <p className="text-xs text-muted-foreground">
              {appointment.vehicle}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-1 mt-1">
            {appointment.status === "completed" ? (
              <span className="lab-chip lab-chip-muted">Done</span>
            ) : appointment.status === "no_show" ? (
              <span className="lab-chip lab-chip-danger">No-show</span>
            ) : (
              <DepositChip appointment={appointment} />
            )}
          </div>
          {detailed && appointment.notes ? (
            <p className="text-xs text-muted-foreground whitespace-pre-line mt-1 line-clamp-3">
              {appointment.notes}
            </p>
          ) : null}
        </Card>
      </ActionRow>
      {open ? (
        <AppointmentDetail
          appointment={appointment}
          contact={contact}
          open={open}
          onOpenChange={setOpen}
        />
      ) : null}
    </>
  );
};

const bayChip = (count: number) => {
  const load = bayLoad(count);
  return (
    <span
      className={cn(
        "lab-chip",
        load.over
          ? "lab-chip-danger"
          : count > 0
            ? "lab-chip-bay"
            : "lab-chip-muted",
      )}
    >
      {load.label}
    </span>
  );
};

const DayTasks = ({ tasks }: { tasks: Task[] }) =>
  tasks.length ? (
    <div className="flex flex-col gap-1 mt-1">
      {tasks.slice(0, 4).map((t) => (
        <p key={t.id} className="text-xs text-muted-foreground truncate">
          {t.text}
        </p>
      ))}
      {tasks.length > 4 ? (
        <p className="text-xs text-muted-foreground">
          +{tasks.length - 4} more tasks
        </p>
      ) : null}
    </div>
  ) : null;

/** Every booking in the stretch, day by day, with the empty days left out. */
const AgendaList = ({
  keys,
  byDay,
  todayKey,
  contactOf,
  onOpenDay,
}: {
  keys: string[];
  byDay: Map<string, { appts: Appointment[]; tasks: Task[] }>;
  todayKey: string;
  contactOf: (a: Appointment) => Contact | undefined;
  onOpenDay: (key: string) => void;
}) => {
  const days = keys.filter((key) => (byDay.get(key)?.appts.length ?? 0) > 0);
  if (!days.length)
    return (
      <p className="text-sm text-muted-foreground">
        No appointments in this stretch.
      </p>
    );
  return (
    <div className="flex flex-col gap-6">
      {days.map((key) => {
        const appts = byDay.get(key)!.appts;
        return (
          <section key={key} aria-label={key}>
            <div className="mb-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenDay(key)}
                className={cn(
                  "lab-eyebrow hover:text-foreground",
                  key === todayKey && "text-foreground",
                )}
              >
                {key === todayKey ? "Today · " : ""}
                {formatShopDay(key, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </button>
              <span className="lab-chip lab-chip-muted lab-num">
                {appts.length}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {appts.map((a) => (
                <AppointmentCard
                  key={a.id}
                  appointment={a}
                  contact={contactOf(a)}
                  detailed
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};

export const CalendarPage = () => {
  const { date, view, go } = useCalendarParams();
  const isMobile = useIsMobile();
  const [filters, setFilters] = useCalendarFilters();
  // A click on an empty spot of the grid opens the add form at that day and time
  const [create, setCreate] = useState<{ day: string; time: string } | null>(
    null,
  );
  const startCreate = (day: string, minutes: number) =>
    setCreate({ day, time: String(snapToSlot(minutes)) });
  const todayKey = shopDayKey(new Date());
  const monday = mondayOf(date);
  const monthKey = date.slice(0, 7);
  const monthKeys = view === "month" ? monthDays(date) : [];
  const startKey =
    view === "day" || view === "list"
      ? date
      : view === "month"
        ? monthKeys[0]
        : monday;
  const endKey =
    view === "day"
      ? addDays(date, 1)
      : view === "list"
        ? addDays(date, LIST_DAYS)
        : view === "month"
          ? addDays(monthKeys[monthKeys.length - 1], 1)
          : addDays(monday, 7);

  const { appointments, contactsById } = useAppointments(startKey, endKey);
  const { data: tasks = [] } = useGetList<Task>("tasks", {
    pagination: { page: 1, perPage: 500 },
    sort: { field: "due_date", order: "ASC" },
    filter: {
      "done_date@is": null,
      "due_date@gte": startOfShopDay(startKey).toISOString(),
      "due_date@lt": startOfShopDay(endKey).toISOString(),
    },
  });

  const byDay = useMemo(() => {
    const linkedTasks = new Set(
      appointments.map((a) => a.task_id).filter((id) => id != null),
    );
    const map = new Map<
      string,
      { appts: Appointment[]; all: Appointment[]; tasks: Task[] }
    >();
    const count = view === "day" ? 1 : view === "list" ? LIST_DAYS : 7;
    const first = view === "day" || view === "list" ? date : monday;
    const days =
      view === "month"
        ? monthDays(date)
        : Array.from({ length: count }, (_, i) => addDays(first, i));
    for (const key of days) map.set(key, { appts: [], all: [], tasks: [] });
    for (const a of appointments) {
      if (!VISIBLE.includes(a.status)) continue;
      const day = map.get(shopDayKey(a.start_at));
      if (!day) continue;
      day.all.push(a);
      if (matchesFilters(a, filters)) day.appts.push(a);
    }
    for (const t of tasks) {
      if (linkedTasks.has(t.id)) continue;
      map.get(shopDayKey(t.due_date))?.tasks.push(t);
    }
    return map;
  }, [appointments, tasks, view, date, monday, filters]);

  // Monday to Friday always; weekend days only when something is on them
  const dayKeys = [...byDay.keys()].filter((key, i) => {
    if (view !== "week" || i < 5) return true;
    const d = byDay.get(key)!;
    return d.appts.length + d.tasks.length > 0;
  });

  const contactOf = (a: Appointment) =>
    a.contact_id != null ? contactsById.get(a.contact_id) : undefined;

  // The day's load, so a full bay and a badly overbooked one don't look alike
  const dayAppts = byDay.get(date)?.appts ?? [];
  const dayAll = byDay.get(date)?.all ?? [];
  const hidden = dayAll.length - dayAppts.length;
  const kept = (list: Appointment[]) =>
    list.filter((a) => a.status !== "no_show").length;
  const dayBay = kept(dayAll.filter((a) => a.resource === "detailing-bay"));
  const dayEric = kept(dayAll.filter((a) => a.resource === "eric"));
  const dayOver = bayLoad(dayBay).over;
  // Today: what is still to come; another day: its first booking
  const upNext = [...dayAppts]
    .filter(
      (a) =>
        a.status === "booked" &&
        (date !== todayKey || new Date(a.end_at).getTime() > Date.now()),
    )
    .sort((a, b) => a.start_at.localeCompare(b.start_at))[0];

  const step = view === "day" ? 1 : view === "week" ? 7 : LIST_DAYS;
  const shift = (direction: 1 | -1) =>
    go({
      date:
        view === "month"
          ? shiftMonth(date, direction, todayKey)
          : addDays(date, direction * step),
    });
  const span = (from: string, days: number) =>
    `${formatShopDay(from, { month: "short", day: "numeric" })} to ${formatShopDay(addDays(from, days - 1), { month: "short", day: "numeric" })}`;
  const rangeLabel =
    view === "day"
      ? formatShopDay(date, { weekday: "long", month: "long", day: "numeric" })
      : view === "list"
        ? span(date, LIST_DAYS)
        : view === "month"
          ? formatShopDay(monthStart(date), { month: "long", year: "numeric" })
          : span(monday, 7);

  return (
    <div className="flex flex-col gap-4 mt-1">
      {isMobile ? (
        <>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={view}
            onValueChange={(v) => v && go({ view: v as View })}
            aria-label="View"
            className="w-full"
          >
            {(
              [
                ["day", "Day"],
                ["week", "Week"],
                ["month", "Month"],
                ["list", "Schedule"],
              ] as const
            ).map(([value, label]) => (
              <ToggleGroupItem
                key={value}
                value={value}
                className="flex-1 px-2"
              >
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {/* iOS Calendar: the range on the left, then filter, back, Today
              and forward as tinted bar buttons. New bookings live in the +. */}
          <div className="-mr-2 flex items-center gap-0.5">
            <p
              className="min-w-0 flex-1 truncate text-[1.0625rem] font-semibold"
              aria-live="polite"
            >
              {rangeLabel}
            </p>
            <CalendarFilterMenu
              filters={filters}
              onChange={setFilters}
              mobile
            />
            <button
              type="button"
              className="ios-bar-button"
              aria-label="Previous"
              onClick={() => shift(-1)}
            >
              <ChevronLeft className="size-6" strokeWidth={2.25} />
            </button>
            <button
              type="button"
              className="ios-bar-button"
              onClick={() => go({ date: todayKey })}
            >
              Today
            </button>
            <button
              type="button"
              className="ios-bar-button"
              aria-label="Next"
              onClick={() => shift(1)}
            >
              <ChevronRight className="size-6" strokeWidth={2.25} />
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex min-w-0 items-center gap-2">
              <CalendarDays className="size-6 shrink-0 text-muted-foreground max-md:hidden" />
              <h1 className="text-2xl max-md:hidden">Calendar</h1>
              <span className="truncate text-lg font-medium max-md:text-[1.0625rem] max-md:font-semibold">
                {rangeLabel}
              </span>
            </div>
            <div className="flex items-center gap-2 lg:hidden">
              <CalendarFilterMenu
                filters={filters}
                onChange={setFilters}
                mobile={isMobile}
              />
              <AddAppointment defaultDay={date} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <Button
                size="icon"
                variant="outline"
                aria-label="Previous"
                onClick={() => shift(-1)}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => go({ date: todayKey })}
              >
                Today
              </Button>
              <Button
                size="icon"
                variant="outline"
                aria-label="Next"
                onClick={() => shift(1)}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={view}
              onValueChange={(v) => v && go({ view: v as View })}
              aria-label="View"
              className={isMobile ? "w-full" : undefined}
            >
              {(
                [
                  ["day", "Day"],
                  ["week", "Week"],
                  ["month", "Month"],
                  ["list", "Schedule"],
                ] as const
              ).map(([value, label]) => (
                <ToggleGroupItem
                  key={value}
                  value={value}
                  className={isMobile ? "flex-1 px-2" : "px-3"}
                >
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </>
      )}
      <GoogleCalendarSync />

      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        <aside
          aria-label="Calendar tools"
          className="sticky top-[calc(var(--site-header-h)+1rem)] hidden max-h-[calc(100svh-var(--site-header-h)-2rem)] flex-col gap-5 overflow-y-auto pb-4 lg:flex"
        >
          <AddAppointment defaultDay={date} />
          <MiniMonth
            date={date}
            todayKey={todayKey}
            onSelect={(key) => go({ date: key })}
          />
          <FilterForm filters={filters} onChange={setFilters} />
        </aside>
        <div className="min-w-0">
          {view === "month" && isMobile ? (
            <div className="flex flex-col gap-4">
              <MonthCompact
                days={dayKeys}
                monthKey={monthKey}
                byDay={byDay}
                todayKey={todayKey}
                selected={date}
                onSelect={(key) => go({ date: key })}
              />
              <section
                aria-label="Selected day"
                className="flex flex-col gap-2"
              >
                <h2 className="lab-eyebrow">
                  {formatShopDay(date, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </h2>
                {dayAppts.map((a) => (
                  <AppointmentCard
                    key={a.id}
                    appointment={a}
                    contact={contactOf(a)}
                    detailed
                  />
                ))}
                {!dayAppts.length ? (
                  <p className="text-sm text-muted-foreground">
                    {hidden
                      ? `${hidden} hidden by the filters.`
                      : "Nothing booked."}
                  </p>
                ) : null}
              </section>
            </div>
          ) : view === "month" ? (
            <MonthGrid
              days={dayKeys}
              monthKey={monthKey}
              byDay={byDay}
              todayKey={todayKey}
              onOpenDay={(key) => go({ date: key, view: "day" })}
              contactOf={contactOf}
            />
          ) : view === "list" ? (
            <AgendaList
              keys={dayKeys}
              byDay={byDay}
              todayKey={todayKey}
              contactOf={contactOf}
              onOpenDay={(key) => go({ date: key, view: "day" })}
            />
          ) : view === "day" ? (
            <div className="flex flex-col gap-3">
              <p
                className="text-sm text-muted-foreground lab-num"
                aria-live="polite"
              >
                {dayAll.length}{" "}
                {dayAll.length === 1 ? "appointment" : "appointments"} ·{" "}
                {dayBay}/{bayLoad(dayBay).capacity} in the bay · {dayEric} with
                Eric
                {dayOver ? (
                  <span className="font-medium text-destructive">
                    {" "}
                    · {dayOver} over the bay's drop-offs
                  </span>
                ) : null}
                {hidden ? ` · ${hidden} hidden by the filters` : ""}
                {upNext
                  ? ` · next ${formatShopTime(upNext.start_at)}: ${upNext.title}`
                  : ""}
              </p>
              <TimeGrid
                days={[date]}
                byDay={byDay}
                todayKey={todayKey}
                contactOf={contactOf}
                onCreate={startCreate}
              />
              {byDay.get(date)!.tasks.length ? (
                <Card className="gap-1 p-4">
                  <h2 className="text-sm font-semibold text-muted-foreground">
                    Tasks due
                  </h2>
                  {byDay.get(date)!.tasks.map((t) => (
                    <p key={t.id} className="text-sm">
                      {t.text}
                    </p>
                  ))}
                </Card>
              ) : null}
            </div>
          ) : isMobile ? (
            <div
              className="grid gap-3"
              style={
                isMobile
                  ? undefined
                  : {
                      gridTemplateColumns: `repeat(${dayKeys.length}, minmax(0, 1fr))`,
                    }
              }
            >
              {dayKeys.map((key) => {
                const day = byDay.get(key)!;
                const bay = day.all.filter(
                  (a) =>
                    a.resource === "detailing-bay" && a.status !== "no_show",
                ).length;
                return (
                  <div key={key} className="flex flex-col gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => go({ date: key, view: "day" })}
                      className={cn(
                        "flex min-w-0 flex-wrap items-center justify-between gap-1 rounded-md px-2 py-1 text-left hover:bg-muted",
                        key === todayKey && "ring-1 ring-primary",
                      )}
                    >
                      <span
                        className={cn(
                          "text-sm",
                          key === todayKey
                            ? "font-semibold"
                            : "text-muted-foreground",
                        )}
                      >
                        {formatShopDay(key, {
                          weekday: "short",
                          day: "numeric",
                        })}
                      </span>
                      {bayChip(bay)}
                    </button>
                    {day.appts.map((a) => (
                      <AppointmentCard
                        key={a.id}
                        appointment={a}
                        contact={contactOf(a)}
                      />
                    ))}
                    {!day.appts.length ? (
                      <p className="text-xs text-muted-foreground px-2">
                        No bookings
                      </p>
                    ) : null}
                    <div className="px-2">
                      <DayTasks tasks={day.tasks} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <TimeGrid
              days={dayKeys}
              byDay={byDay}
              todayKey={todayKey}
              contactOf={contactOf}
              onCreate={startCreate}
              onOpenDay={(key) => go({ date: key, view: "day" })}
            />
          )}
        </div>
      </div>
      {create ? (
        <AppointmentCreateDialog
          open
          onOpenChange={(open) => !open && setCreate(null)}
          defaults={{ day: create.day, time: create.time }}
        />
      ) : null}
    </div>
  );
};

CalendarPage.path = "/calendar";
