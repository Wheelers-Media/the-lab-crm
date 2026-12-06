import { CalendarCheck } from "lucide-react";
import { useGetIdentity } from "ra-core";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { Card } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import {
  activeAppointments,
  dayLoads,
  isSale,
  openPipeline,
  depositsHeld,
  orderRevenue,
} from "./metrics";
import { AttentionCard } from "./AttentionCard";
import { bookingsToCheck, needsAttention } from "./attentionModel";
import { LoadError } from "./LoadError";
import { MoversCard } from "./MoversCard";
import { AppointmentRow, SectionTitle, WeekStrip } from "./OperationsWidgets";
import { Reveal } from "./Reveal";
import { RevenueMixCard } from "./RevenueMixCard";
import { GoalsCard } from "./GoalsCard";
import { elapsedShare, goalProgress, monthlyTargets } from "./goalsModel";
import { projectRecords } from "./forecast";
import { customerLedger } from "../numbers/customerModel";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { TrendTiles } from "./TrendTiles";
import { movers, trends, weeklyMix } from "./trendsModel";
import { useTrendsData } from "./useTrendsData";
import {
  addDays,
  formatShopDay,
  greetingFor,
  type Period,
  shopDayKey,
} from "./shopTime";

import { ShopFloorSummary } from "../shopfloor/ShopFloorSummary";
import { PipelineSnapshot } from "./PipelineSnapshot";
import { RevenueCard } from "./RevenueCard";
import { useOperationsData, useRunAutomations } from "./useOperationsData";

const PERIODS: Array<{
  value: Period;
  label: string;
  /** "this month" — titles the cards */
  thisPeriod: string;
  /** "last month" — the phrase inside a sentence */
  comparedWith: string;
  vs: string;
}> = [
  {
    value: "today",
    label: "Today",
    thisPeriod: "today",
    comparedWith: "yesterday",
    vs: "vs yesterday",
  },
  {
    value: "week",
    label: "Week",
    thisPeriod: "this week",
    comparedWith: "last week",
    vs: "vs last week",
  },
  {
    value: "month",
    label: "Month",
    thisPeriod: "this month",
    comparedWith: "last month",
    vs: "vs last month",
  },
];

const usePeriod = (): [Period, (p: Period) => void] => {
  const [params, setParams] = useSearchParams();
  const value = params.get("period");
  const period: Period =
    value === "today" || value === "week" || value === "month"
      ? value
      : "month";
  const setPeriod = (p: Period) => {
    const next = new URLSearchParams(params);
    next.set("period", p);
    setParams(next, { replace: true });
  };
  return [period, setPeriod];
};

/** Home screen: the shop's numbers, today's schedule and what needs doing. */
export const CommandCenter = ({
  variant = "desktop",
}: {
  variant?: "desktop" | "phone";
}) => {
  useRunAutomations();
  const { identity } = useGetIdentity();
  const [period, setPeriod] = usePeriod();
  const data = useOperationsData(period);
  const { now, range, previous } = data;
  const todayKey = shopDayKey(now);
  const periodLabel = PERIODS.find((p) => p.value === period)!;

  const kpis = useMemo(() => {
    const revenue = orderRevenue(data.orders, range);
    const revenueBefore = orderRevenue(data.orders, previous);
    const deposits = depositsHeld(data.orders, range);
    const pipeline = openPipeline(data.deals);
    return { revenue, revenueBefore, deposits, pipeline };
  }, [data.orders, data.deals, range, previous]);

  // Longer history for the trend lines, the revenue mix and the movers
  const history = useTrendsData(period, now);
  const trend = useMemo(
    () =>
      trends(
        {
          orders: history.orders,
          ledgerOrders: history.ledgerOrders,
          deals: data.deals,
          appointments: history.appointments,
        },
        period,
        now,
      ),
    [
      history.orders,
      history.ledgerOrders,
      history.appointments,
      data.deals,
      period,
      now,
    ],
  );
  // Last month's figures, for goals nobody has set yet
  const config = useConfigurationContext();
  const goals = useMemo(() => {
    const lastMonth = trends(
      {
        orders: history.orders,
        ledgerOrders: history.ledgerOrders,
        deals: data.deals,
        appointments: history.appointments,
      },
      "month",
      now,
      2,
    ).series[0];
    const monthly = monthlyTargets(config.targets, {
      revenue: lastMonth.revenue,
      orders: lastMonth.salesOrders,
      newCustomers: lastMonth.newCustomers,
    });
    const elapsed = elapsedShare(range, now);
    const current = trend.current;
    // Where each goal ends at this pace; not for a single day, which has no pace to speak of
    const projections =
      period === "today"
        ? undefined
        : {
            revenue: projectRecords(
              history.orders.filter(isSale),
              (o) => o.ordered_at,
              (o) =>
                Math.max(
                  0,
                  (Number(o.total) || 0) - (Number(o.refunded_amount) || 0),
                ),
              range,
              now,
            ),
            orders: projectRecords(
              history.orders.filter(isSale),
              (o) => o.ordered_at,
              () => 1,
              range,
              now,
            ),
            newCustomers: projectRecords(
              [...customerLedger(history.ledgerOrders).values()],
              (r) => r.firstOrderAt,
              () => 1,
              range,
              now,
            ),
          };
    return {
      elapsed,
      projections,
      monthly: {
        revenue: monthly.revenue.value,
        orders: monthly.orders.value,
        newCustomers: monthly.newCustomers.value,
      },
      list: [
        goalProgress(
          "revenue",
          current.revenue,
          monthly.revenue.value,
          period,
          elapsed,
          monthly.revenue.suggested,
        ),
        goalProgress(
          "orders",
          current.salesOrders,
          monthly.orders.value,
          period,
          elapsed,
          monthly.orders.suggested,
        ),
        goalProgress(
          "newCustomers",
          current.newCustomers,
          monthly.newCustomers.value,
          period,
          elapsed,
          monthly.newCustomers.suggested,
        ),
      ],
    };
  }, [
    history.orders,
    history.ledgerOrders,
    history.appointments,
    data.deals,
    config.targets,
    range,
    now,
    period,
    trend,
  ]);

  const mix = useMemo(
    () => weeklyMix(history.orders, now),
    [history.orders, now],
  );
  const moving = useMemo(
    () => movers(history.orders, range, previous),
    [history.orders, range, previous],
  );

  const today = useMemo(
    () =>
      activeAppointments(data.appointments).filter(
        (a) => shopDayKey(a.start_at) === todayKey,
      ),
    [data.appointments, todayKey],
  );

  const toCheck = useMemo(
    () => bookingsToCheck(data.appointments, now),
    [data.appointments, now],
  );
  const attention = useMemo(
    () =>
      needsAttention({
        deals: data.deals,
        appointments: data.appointments,
        checkouts: data.checkouts,
        tasks: data.tasks,
        now,
      }),
    [data.deals, data.appointments, data.checkouts, data.tasks, now],
  );

  const weekKeys = useMemo(() => {
    const keys = Array.from({ length: 7 }, (_, i) =>
      addDays(data.weekStartKey, i),
    );
    const loads = dayLoads(data.appointments, keys);
    // The shop is open Monday to Friday; show weekend days only when booked
    return loads.filter((l, i) => i < 5 || l.bay + l.eric > 0);
  }, [data.appointments, data.weekStartKey]);

  const firstName = identity?.fullName?.split(" ")[0];

  const headerBlock = (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div>
          <p className="lab-greeting-eyebrow text-sm text-muted-foreground">
            {formatShopDay(todayKey, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1 className="lab-greeting text-2xl">
            {greetingFor(now)}
            {firstName ? `, ${firstName}` : ""}
          </h1>
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={period}
          onValueChange={(v) => v && setPeriod(v as Period)}
          aria-label="Period"
          className="grid w-full grid-cols-3 sm:flex sm:w-auto"
        >
          {PERIODS.map((p) => (
            <ToggleGroupItem key={p.value} value={p.value} className="px-3">
              {p.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </>
  );
  const revenueCard = (
    <RevenueCard
      orders={data.orders}
      revenue={kpis.revenue}
      previousRevenue={kpis.revenueBefore}
      deposits={kpis.deposits}
      range={range}
      previous={previous}
      now={now}
      thisPeriod={periodLabel.thisPeriod}
      comparedWith={periodLabel.comparedWith}
      vs={periodLabel.vs}
      size={period === "today" ? "hour" : "day"}
    />
  );
  const trendBlock = (
    <TrendTiles
      trends={trend}
      isPending={history.isPending || data.isPending}
      vs={periodLabel.vs}
      pipeline={kpis.pipeline}
    />
  );
  const goalsCard = (
    <GoalsCard
      goals={goals.list}
      monthly={goals.monthly}
      projections={goals.projections}
      elapsed={goals.elapsed}
      periodLabel={periodLabel.thisPeriod}
      isPending={history.isPending || data.isPending}
    />
  );
  const mixCard = <RevenueMixCard weeks={mix} isPending={history.isPending} />;
  const moversCard = (
    <MoversCard
      movers={moving}
      isPending={history.isPending}
      thisPeriod={periodLabel.thisPeriod}
      comparedWith={periodLabel.comparedWith}
    />
  );
  const todayCard = (
    <>
      <Card className="p-4 gap-0">
        <SectionTitle
          icon={CalendarCheck}
          hint="Drop-offs and appointments on the shop clock."
          action={
            <Link
              to="/calendar"
              className="text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground"
            >
              Calendar
            </Link>
          }
        >
          Today at the bay
        </SectionTitle>
        {today.length ? (
          <div className="divide-y divide-border">
            {today.map((a) => (
              <AppointmentRow
                key={a.id}
                appointment={a}
                contact={
                  a.contact_id != null
                    ? data.contactsById.get(a.contact_id)
                    : undefined
                }
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-2">
            No drop-offs or appointments today. Cal.com bookings appear here
            automatically.
          </p>
        )}
      </Card>
    </>
  );
  const attentionCard = (
    <AttentionCard
      items={attention}
      now={now}
      toCheck={toCheck}
      contactsById={data.contactsById}
    />
  );
  const weekBlock = <WeekStrip loads={weekKeys} todayKey={todayKey} />;
  const floorCard = <ShopFloorSummary deals={data.deals} now={now} />;

  const loadError = data.error ?? history.error;
  if (loadError) {
    return (
      <div className="flex flex-col gap-4 mt-1">
        {headerBlock}
        <LoadError
          onRetry={() => {
            data.retry();
            history.retry();
          }}
        />
      </div>
    );
  }

  if (variant === "phone") {
    // Eric's phone: the money, the numbers under it, then what needs him.
    // Each block rises in as it scrolls into view.
    return (
      <div className="flex flex-col gap-4 mt-1">
        {headerBlock}
        {revenueCard}
        {goalsCard}
        <Reveal>{attentionCard}</Reveal>
        <Reveal>{todayCard}</Reveal>
        <Reveal>{trendBlock}</Reveal>
        <Reveal>{mixCard}</Reveal>
        <Reveal>{moversCard}</Reveal>
        <Reveal>{floorCard}</Reveal>
        <Reveal>
          <PipelineSnapshot deals={data.deals} />
        </Reveal>
        <Reveal>{weekBlock}</Reveal>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 mt-1">
      {headerBlock}
      {/* One grid, three rows. Each rail cell (right) shares a row with a block
          on the left and stretches to the row's height, so the bottoms line up
          and nothing leaves a hole. Below xl the rail drops above the numbers
          (what needs doing first), via `order`. */}
      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_24rem] xl:grid-rows-[auto_auto_auto] 2xl:grid-cols-[minmax(0,1fr)_28rem]">
        {/* Row 1: the money and the goal; what needs attention */}
        <div className="order-4 grid min-w-0 grid-cols-1 items-stretch gap-4 lg:grid-cols-5 xl:order-none xl:col-start-1 xl:row-start-1">
          <div className="min-w-0 lg:col-span-3 [&>*]:h-full">
            {revenueCard}
          </div>
          <div className="min-w-0 lg:col-span-2 [&>*]:h-full">{goalsCard}</div>
        </div>
        <Reveal className="order-1 min-w-0 xl:order-none xl:col-start-2 xl:row-start-1 [&>*]:h-full">
          {attentionCard}
        </Reveal>
        {/* Row 2: the trend tiles; today at the bay over the shop floor */}
        <Reveal className="order-5 min-w-0 xl:order-none xl:col-start-1 xl:row-start-2">
          {trendBlock}
        </Reveal>
        <div className="order-2 flex min-w-0 flex-col gap-4 xl:order-none xl:col-start-2 xl:row-start-2 [&>*]:flex-1">
          <Reveal delay={120} className="[&>*]:h-full">
            {todayCard}
          </Reveal>
          <Reveal className="[&>*]:h-full">{floorCard}</Reveal>
        </div>
        {/* Row 3: where the money comes from and what is moving; the pipeline
            over the week's bays */}
        <div className="order-6 grid min-w-0 grid-cols-1 items-stretch gap-4 lg:grid-cols-3 xl:order-none xl:col-start-1 xl:row-start-3">
          <Reveal className="lg:col-span-2 [&>*]:h-full">{mixCard}</Reveal>
          <Reveal delay={120} className="[&>*]:h-full">
            {moversCard}
          </Reveal>
        </div>
        <div className="order-7 flex min-w-0 flex-col gap-4 xl:order-none xl:col-start-2 xl:row-start-3 [&>*]:flex-1">
          <Reveal className="[&>*]:h-full">
            <PipelineSnapshot deals={data.deals} />
          </Reveal>
          <Reveal delay={120} className="[&>*]:h-full">
            {weekBlock}
          </Reveal>
        </div>
      </div>
    </div>
  );
};
