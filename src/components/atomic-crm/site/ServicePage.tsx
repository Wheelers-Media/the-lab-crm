import { useMemo } from "react";
import { Card } from "@/components/ui/card";

import { TrendChart } from "../numbers/TrendChart";
import { SectionCard } from "../numbers/widgets";
import { money } from "../operations/format";
import { LoadError } from "../operations/LoadError";
import { AppointmentRow, KpiTile } from "../operations/OperationsWidgets";
import { PipelineSnapshot } from "../operations/PipelineSnapshot";
import {
  formatShopDay,
  shopDayKey,
  startOfShopDay,
} from "../operations/shopTime";
import { changeOf } from "../operations/trendsModel";
import { FigurePage } from "./FigurePage";
import { Memberships } from "./Memberships";
import { PageBand } from "./PageBand";
import { RankBars } from "./RankBars";
import { JobRows, OrderRows } from "./RecordRows";
import { SearchInterest } from "./SearchInterest";
import { BOUTIQUE, PARTS, type SiteService } from "./services";
import {
  openJobs,
  ordersByWeekday,
  topSellers,
  upcomingBookings,
} from "./serviceModel";
import { plural } from "./siteFormat";
import { type SiteData, trendPoints, useSiteData } from "./useSiteData";

const BOOKINGS_SHOWN = 6;
const OFF_ROAD =
  "Off-Road and Sanctioned Racing Use Only. Not legal for use on pollution-controlled vehicles driven on public roads.";

const Figures = ({
  service,
  data,
}: {
  service: SiteService;
  data: SiteData;
}) => {
  const { shop, period, isPending } = data;
  const ids = [service.id];
  const now = data.figures(ids);
  const before = data.figures(ids, data.previous);
  const bookings = useMemo(
    () =>
      upcomingBookings(
        shop.appointments,
        service.id,
        startOfShopDay(shopDayKey(shop.now)),
      ),
    [shop.appointments, shop.now, service.id],
  );
  const jobs = useMemo(
    () => openJobs(shop.deals, service.jobs),
    [shop.deals, service.jobs],
  );
  const orderIds = useMemo(
    () =>
      new Set(
        data.sales
          .filter((s) => s.service === service.id)
          .map((s) => s.orderId),
      ),
    [data.sales, service.id],
  );
  const hasJobs = service.jobs.length > 0;
  const hasBookings = service.group === "boutique" || bookings.length > 0;
  const show = (text: string) => (isPending ? "—" : text);

  return (
    <>
      <div className="lab-kpis">
        <KpiTile
          label="Sales"
          value={show(money(now.amount))}
          trend={changeOf(now.amount, before.amount)}
          detail={`${money(before.amount)} ${period.before}`}
          to="/numbers"
        />
        <KpiTile
          label="Orders"
          value={show(String(now.orders))}
          detail={`${before.orders} ${period.before}`}
          to="/orders"
        />
        <KpiTile
          label="Average order"
          value={show(now.average == null ? "-" : money(now.average))}
          detail={plural(now.units, "item sold", "items sold")}
        />
        {hasBookings ? (
          <KpiTile
            label="Coming up"
            value={show(String(bookings.length))}
            detail="Booked, next 60 days"
            to="/calendar"
          />
        ) : null}
        {hasJobs ? (
          <KpiTile
            label="Open jobs"
            value={show(String(jobs.length))}
            detail={`${money(jobs.reduce((s, j) => s + (Number(j.amount) || 0), 0))} in play`}
            to="/deals"
          />
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2 [&>*]:h-full">
          <SectionCard
            title={`Sales by ${period.each}`}
            hint={`The line on each bar is the ${period.each} before it.`}
          >
            <TrendChart
              points={trendPoints(data, ids)}
              isMoney
              label={`${service.name} sales by ${period.each}`}
            />
          </SectionCard>
        </div>
        <SectionCard title={`What sold ${period.phrase}`}>
          <RankBars
            empty={`Nothing sold ${period.phrase} yet.`}
            rows={topSellers(data.sales, ids, data.current).map((s) => ({
              key: s.name,
              label: s.name,
              value: s.amount,
              figure: `${money(s.amount)} · ${s.units} sold`,
            }))}
          />
        </SectionCard>
      </div>

      <div className="grid items-start grid-cols-1 gap-4 lg:grid-cols-2">
        <OrderRows
          title="Latest orders"
          empty={`No ${service.noun} orders yet.`}
          isPending={isPending}
          orders={data.orders.filter((o) => orderIds.has(o.id)).reverse()}
        />
        {hasJobs ? (
          <JobRows
            title="Open jobs"
            jobs={jobs}
            isPending={isPending}
            empty={`No open ${service.noun} jobs.`}
          />
        ) : null}
        {hasBookings ? (
          <SectionCard title="Coming into the shop">
            {bookings.length ? (
              <div className="divide-y divide-border">
                {bookings.slice(0, BOOKINGS_SHOWN).map((a) => (
                  <div key={a.id}>
                    <p className="pt-2 text-xs text-muted-foreground">
                      {formatShopDay(shopDayKey(a.start_at), {
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                    <AppointmentRow
                      appointment={a}
                      contact={
                        a.contact_id == null
                          ? undefined
                          : shop.contactsById.get(a.contact_id)
                      }
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-2 text-sm text-muted-foreground">
                Nothing booked in the next 60 days.
              </p>
            )}
          </SectionCard>
        ) : null}
        {hasJobs ? <PipelineSnapshot deals={jobs} /> : null}
        <SectionCard
          title="Busiest days"
          hint="Orders by the day of the week, as far back as the chart above."
        >
          <RankBars
            empty="Nothing sold yet."
            rows={ordersByWeekday(data.sales, service.id).map((d) => ({
              key: d.day,
              label: d.day,
              value: d.orders,
              figure: plural(d.orders, "order"),
            }))}
          />
        </SectionCard>
        <SearchInterest service={service} />
        {service.id === "detailing" ? <Memberships /> : null}
      </div>
    </>
  );
};

/** One service, in numbers and graphs. */
export const ServicePage = ({ service }: { service: SiteService }) => {
  const data = useSiteData();
  const siblings = service.group === "boutique" ? BOUTIQUE : PARTS;
  return (
    <FigurePage
      top={
        <PageBand
          title={service.name}
          photo={service.photo}
          services={siblings}
          showPeriod={!service.soon}
        />
      }
    >
      {data.error ? (
        <LoadError onRetry={data.retry} />
      ) : service.soon ? (
        <>
          <Card className="gap-1 p-4">
            <h2 className="text-lg font-semibold">Coming soon</h2>
            <p className="text-sm text-muted-foreground">
              Not for sale yet, so there are no sales to show. This is who is
              already looking for it.
            </p>
          </Card>
          <SearchInterest service={service} />
        </>
      ) : (
        <Figures service={service} data={data} />
      )}
      {service.offRoad ? (
        <p className="text-xs text-muted-foreground">{OFF_ROAD}</p>
      ) : null}
    </FigurePage>
  );
};
