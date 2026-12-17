// The top of the CRM's own pages, in the website's language: the page's name
// and the few numbers that matter on it, counting up.
import { useGetList } from "ra-core";
import { useMemo } from "react";
import { useLocation } from "react-router";

import { money } from "../operations/format";
import { OPEN_STAGES } from "../operations/metrics";
import {
  addDays,
  mondayOf,
  shopDayKey,
  startOfShopDay,
} from "../operations/shopTime";
import { useAppointments } from "../operations/useOperationsData";
import type { Deal, Order, ShopifyCheckout } from "../types";
import { plural } from "./siteFormat";
import { NumberWall, type WallNumber } from "./NumberWall";
import { useQuickCounts } from "./useQuickCounts";
import { boardDays } from "./weekBoard";

const MANY = { page: 1, perPage: 1000 };
const ONE = { page: 1, perPage: 1 };
const FRESH = { staleTime: 60_000 };
const BIG_CART = 2000;
const sum = (values: number[]) => values.reduce((s, v) => s + (v || 0), 0);

const useDays = () =>
  useMemo(() => {
    const today = shopDayKey(new Date());
    const at = (key: string) => startOfShopDay(key).toISOString();
    return {
      today,
      tomorrow: at(addDays(today, 1)),
      startToday: at(today),
      week: at(mondayOf(today)),
      month: at(`${today.slice(0, 7)}-01`),
    };
  }, []);

const useTotal = (resource: string, filter: object, sort = "id") =>
  useGetList(
    resource,
    { pagination: ONE, sort: { field: sort, order: "DESC" }, filter },
    FRESH,
  ).total;

const OrdersTop = () => {
  const d = useDays();
  const counts = useQuickCounts();
  const { data: week } = useGetList<Order>(
    "orders",
    {
      pagination: MANY,
      sort: { field: "ordered_at", order: "DESC" },
      filter: {
        "ordered_at@gte": d.week,
        "cancelled_at@is": null,
        is_deposit: false,
      },
    },
    FRESH,
  );
  const toShip = useTotal("orders", {
    "fulfillment_status@is": null,
    "cancelled_at@is": null,
    is_deposit: false,
    "ordered_at@gte": d.month,
  });
  return [
    { label: "Today", value: counts.orders, note: "orders in" },
    {
      label: "This week",
      value: week && money(sum(week.map((o) => o.total - o.refunded_amount))),
      note: plural(week?.length ?? 0, "order"),
    },
    { label: "Not fulfilled", value: toShip, note: "this month" },
  ];
};

const CalendarTop = () => {
  const d = useDays();
  const { appointments, isPending } = useAppointments(
    d.today,
    addDays(d.today, 10),
  );
  const days = useMemo(
    () => boardDays(appointments, new Date()),
    [appointments],
  );
  const counts = useQuickCounts();
  const done = !isPending;
  return [
    { label: "Today", value: counts.bookings, note: "booked in" },
    {
      label: "Open spots",
      value: done ? sum(days.map((x) => x.free)) : undefined,
      note: "detailing, next five days",
    },
    {
      label: "Eric",
      value: done ? sum(days.map((x) => x.eric.length)) : undefined,
      note: "installs, next five days",
    },
  ];
};

const JobsTop = () => {
  const { data } = useGetList<Deal>(
    "deals",
    {
      pagination: MANY,
      sort: { field: "created_at", order: "DESC" },
      filter: { "archived_at@is": null },
    },
    FRESH,
  );
  // Filtered here: stage names have underscores the demo data cannot query
  const live = useMemo(
    () => data?.filter((x) => OPEN_STAGES.includes(x.stage)),
    [data],
  );
  const of = (stage: string) => live?.filter((x) => x.stage === stage);
  const quoted = of("quoted");
  const amount = (deals: Deal[]) =>
    money(sum(deals.map((x) => Number(x.amount))));
  return [
    {
      label: "Intake",
      value: of("intake")?.length,
      note: "waiting on a quote",
    },
    {
      label: "Quoted",
      value: quoted && amount(quoted),
      note: `${quoted?.length ?? 0} waiting on a yes`,
    },
    { label: "Booked", value: of("booked")?.length, note: "on the calendar" },
    {
      label: "In play",
      value: live && amount(live),
      note: plural(live?.length ?? 0, "open job"),
    },
  ];
};

const CustomersTop = () => {
  const d = useDays();
  return [
    { label: "Customers", value: useTotal("contacts", {}), note: "in the CRM" },
    {
      label: "New",
      value: useTotal("contacts", { "first_seen@gte": d.month }),
      note: "this month",
    },
    {
      label: "Members",
      value: useTotal("contacts", { "membership@not.is": null }),
      note: "on a monthly plan",
    },
  ];
};

const TasksTop = () => {
  const d = useDays();
  return [
    {
      label: "Due today",
      value: useTotal("tasks", {
        "done_date@is": null,
        "due_date@gte": d.startToday,
        "due_date@lt": d.tomorrow,
      }),
      note: "to do",
    },
    {
      label: "Overdue",
      value: useTotal("tasks", {
        "done_date@is": null,
        "due_date@lt": d.startToday,
      }),
      note: "past their date",
    },
    {
      label: "Done",
      value: useTotal("tasks", { "done_date@gte": d.week }),
      note: "this week",
    },
  ];
};

const FloorTop = () => {
  const open = { "archived_at@is": null };
  const inBay = useTotal("deals", { ...open, work_status: "in_shop" });
  const waiting = useTotal("deals", { ...open, work_status: "waiting_parts" });
  const ready = useTotal("deals", { ...open, work_status: "ready" });
  return [
    { label: "In the bay", value: inBay, note: "being worked on" },
    { label: "Waiting", value: waiting, note: "on parts" },
    { label: "Ready", value: ready, note: "for pickup" },
  ];
};

const CartsTop = () => {
  const d = useDays();
  const { data } = useGetList<ShopifyCheckout>(
    "shopify_checkouts",
    {
      pagination: MANY,
      sort: { field: "checkout_updated_at", order: "DESC" },
      filter: {
        "completed_at@is": null,
        "checkout_updated_at@gte": startOfShopDay(
          addDays(d.today, -14),
        ).toISOString(),
      },
    },
    FRESH,
  );
  return [
    { label: "Open carts", value: data?.length, note: "last two weeks" },
    {
      label: "Left behind",
      value: data && money(sum(data.map((c) => Number(c.total)))),
      note: "worth a call",
    },
    {
      label: "Big carts",
      value: data?.filter((c) => Number(c.total) >= BIG_CART).length,
      note: `over ${money(BIG_CART)}, Eric calls`,
    },
  ];
};

const PAGES: Record<string, { title: string; useNumbers: () => WallNumber[] }> =
  {
    "/orders": { title: "Orders", useNumbers: OrdersTop },
    "/calendar": { title: "Calendar", useNumbers: CalendarTop },
    "/deals": { title: "Jobs", useNumbers: JobsTop },
    "/contacts": { title: "Customers", useNumbers: CustomersTop },
    "/tasks": { title: "Tasks", useNumbers: TasksTop },
    "/shop-floor": { title: "Shop floor", useNumbers: FloorTop },
    "/shopify_checkouts": { title: "Abandoned carts", useNumbers: CartsTop },
  };

const Top = ({
  title,
  useNumbers,
}: {
  title: string;
  useNumbers: () => WallNumber[];
}) => (
  <div className="lab-tooltop">
    <h1>{title}</h1>
    <NumberWall label={title} numbers={useNumbers()} />
  </div>
);

/** Only on the list itself, not on a record opened from it. */
export const ToolTop = () => {
  const { pathname } = useLocation();
  const page = PAGES[pathname.replace(/\/$/, "")];
  return page ? <Top key={pathname} {...page} /> : null;
};
