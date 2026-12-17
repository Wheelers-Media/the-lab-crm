import { useGetList } from "ra-core";
import { useMemo } from "react";

import { MEMBERSHIP_CHOICES } from "../contacts/customerProfile";
import { SectionCard } from "../numbers/widgets";
import { listLink, money } from "../operations/format";
import { shortMoney } from "../operations/forecast";
import { LoadError } from "../operations/LoadError";
import { AppointmentRow } from "../operations/OperationsWidgets";
import {
  formatShopDay,
  shopDayKey,
  startOfShopDay,
} from "../operations/shopTime";
import type { Contact } from "../types";
import { serviceBlocks, sideOfService } from "./blocks";
import { FigurePage } from "./FigurePage";
import { Headline } from "./Headline";
import { MoreServices } from "./MoreServices";
import { NumberWall, type WallNumber } from "./NumberWall";
import { Pulse } from "./Pulse";
import { RankBars } from "./RankBars";
import { JobRows, OrderRows } from "./RecordRows";
import { SearchInterest } from "./SearchInterest";
import { BOUTIQUE, PARTS, photoUrl, type SiteService } from "./services";
import {
  openJobs,
  ordersByWeekday,
  topSellers,
  upcomingBookings,
} from "./serviceModel";
import { plural } from "./siteFormat";
import { Towers } from "./Towers";
import { salesByPeriod, type SiteData, useSiteData } from "./useSiteData";

const BOOKINGS_SHOWN = 6;
const MEMBER_IDS = MEMBERSHIP_CHOICES.map((choice) => choice.id).join(",");
const OFF_ROAD =
  "Off-Road and Sanctioned Racing Use Only. Not legal for use on pollution-controlled vehicles driven on public roads.";

const useMembers = (enabled: boolean): number | undefined =>
  useGetList<Contact>(
    "contacts",
    {
      pagination: { page: 1, perPage: 1 },
      sort: { field: "id", order: "ASC" },
      filter: { "membership@in": `(${MEMBER_IDS})` },
    },
    { enabled },
  ).total;

const useServiceRecords = (service: SiteService, data: SiteData) => {
  const { shop, sales, orders } = data;
  return useMemo(() => {
    const blocks = serviceBlocks(sales, [service.id]);
    const ids = new Set(blocks.map((b) => b.id));
    return {
      blocks,
      orders: orders.filter((o) => ids.has(o.id)).reverse(),
      jobs: openJobs(shop.deals, service.jobs),
      bookings: upcomingBookings(
        shop.appointments,
        service.id,
        startOfShopDay(shopDayKey(shop.now)),
      ),
    };
  }, [sales, orders, shop.deals, shop.appointments, shop.now, service]);
};

const Figures = ({
  service,
  data,
  records,
}: {
  service: SiteService;
  data: SiteData;
  records: ReturnType<typeof useServiceRecords>;
}) => {
  const { shop, period, isPending } = data;
  const { blocks, orders, jobs, bookings } = records;
  const side = sideOfService(service.id) === "parts" ? "parts" : "boutique";
  const hasJobs = service.jobs.length > 0;
  const hasBookings = service.group === "boutique" || bookings.length > 0;

  return (
    <>
      <div className="lab-pair">
        <section className="lab-block">
          <div className="lab-block-head">
            <h2>What sold {period.phrase}</h2>
          </div>
          <RankBars
            empty={
              isPending
                ? "Adding up the orders."
                : `Nothing sold ${period.phrase} yet.`
            }
            rows={topSellers(data.sales, [service.id], data.current).map(
              (s) => ({
                key: s.name,
                label: s.name,
                value: s.amount,
                figure: money(s.amount),
                note: `${s.units} sold`,
              }),
            )}
          />
        </section>
        <Towers
          title={`${period.each[0].toUpperCase()}${period.each.slice(1)} by ${period.each}`}
          towers={salesByPeriod(data, blocks)}
          format={money}
          short={shortMoney}
          side={side}
          isRunning
        />
      </div>
      <Pulse blocks={blocks} now={shop.now} />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <OrderRows
          title="Latest orders"
          empty={`No ${service.noun} orders yet.`}
          isPending={isPending}
          orders={orders}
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
        <SearchInterest service={service} />
      </div>
      <Towers
        title="Orders by weekday"
        towers={ordersByWeekday(data.sales, service.id).map((d) => ({
          key: d.day,
          label: d.day,
          value: d.orders,
        }))}
        format={String}
        side={side}
      />
    </>
  );
};

/** One service: what it made, then the orders, work and days behind it. */
export const ServicePage = ({ service }: { service: SiteService }) => {
  const data = useSiteData();
  const records = useServiceRecords(service, data);
  const isDetailing = service.id === "detailing";
  const members = useMembers(isDetailing);
  const { period, isPending } = data;
  const now = data.figures([service.id]);
  const before = data.figures([service.id], data.previous);
  const siblings = service.group === "boutique" ? BOUTIQUE : PARTS;
  const waiting = <T,>(value: T) => (isPending ? undefined : value);

  const numbers: WallNumber[] = [
    {
      label: "Orders",
      value: waiting(now.orders),
      note: `${before.orders} ${period.before}`,
      to: "/orders",
    },
    {
      label: "Average order",
      value: waiting(now.average == null ? "None" : money(now.average)),
      note: plural(now.units, "item sold", "items sold"),
    },
    ...(service.group === "boutique" || records.bookings.length
      ? [
          {
            label: "Coming in",
            value: waiting(records.bookings.length),
            note: "booked, next 60 days",
            to: "/calendar",
          },
        ]
      : []),
    ...(service.jobs.length
      ? [
          {
            label: "Open jobs",
            value: waiting(records.jobs.length),
            note: `${money(records.jobs.reduce((s, j) => s + (Number(j.amount) || 0), 0))} in play`,
            to: "/deals",
          },
        ]
      : []),
    ...(isDetailing
      ? [
          {
            label: "Members",
            value: members,
            note: "on a monthly plan",
            to: listLink("contacts", { "membership@in": `(${MEMBER_IDS})` }),
          },
        ]
      : []),
  ];

  return (
    <FigurePage
      top={
        data.error ? null : service.soon ? (
          <section
            className="lab-headline"
            data-photo=""
            style={{ backgroundImage: `url(${photoUrl(service.photo)})` }}
          >
            <div className="lab-headline-in">
              <h1>{service.name}</h1>
              <p className="lab-headline-n">Coming soon</p>
              <p className="lab-headline-s">
                Not for sale yet, so there are no sales to show. This is who is
                already looking for it.
              </p>
            </div>
          </section>
        ) : (
          <>
            <Headline
              title={service.name}
              photo={service.photo}
              data={data}
              blocks={records.blocks}
            />
            <NumberWall label={service.name} numbers={numbers} />
          </>
        )
      }
    >
      {data.error ? (
        <LoadError onRetry={data.retry} />
      ) : service.soon ? (
        <SearchInterest service={service} />
      ) : (
        <Figures service={service} data={data} records={records} />
      )}
      <MoreServices
        title={
          service.group === "boutique"
            ? "More in The Boutique"
            : "More in The Performance Shop"
        }
        services={siblings.filter((s) => s.id !== service.id)}
        data={data}
      />
      {service.offRoad ? (
        <p className="text-xs text-muted-foreground">{OFF_ROAD}</p>
      ) : null}
    </FigurePage>
  );
};
