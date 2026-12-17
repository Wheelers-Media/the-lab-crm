import { useMemo } from "react";
import { Link } from "react-router";

import { LoadError } from "../operations/LoadError";
import {
  formatShopDay,
  type Period,
  shopDayKey,
  startOfShopDay,
} from "../operations/shopTime";
import { TrendChart } from "../numbers/TrendChart";
import { photoUrl, type SiteService } from "./services";
import { openJobs, topSellers, upcomingBookings } from "./serviceModel";
import { BookingsSection, JobsSection } from "./ServiceWork";
import { SearchInterest } from "./SearchInterest";
import { Memberships } from "./Memberships";
import { changePhrase, moneyOr, plural, salesSentence } from "./siteFormat";
import { OFF_ROAD, PageHero } from "./SiteParts";
import { type SiteData, useSiteData } from "./useSiteData";

const BAY_PHOTOS: Array<[file: string, w: number, h: number, caption: string]> =
  [
    ["headrest-before.jpg", 750, 1000, "Before"],
    ["headrest-after.jpg", 750, 1000, "After a deep clean"],
    ["headlight-restoration.jpg", 1350, 1688, "Headlight restoration"],
  ];

const bucketLabel = (start: Date, period: Period): string => {
  const key = shopDayKey(start);
  return period === "month"
    ? formatShopDay(key, { month: "short" })
    : formatShopDay(key, { month: "short", day: "numeric" });
};

const Figure = ({
  name,
  value,
  note,
  to,
}: {
  name: string;
  value: string;
  note: string;
  to: string;
}) => (
  <Link className="film" to={to}>
    <strong className="display film-name">{name}</strong>
    <span className="display site-figure">{value}</span>
    <p className="tier-desc">{note}</p>
  </Link>
);

/** Where the website builds a detail, the CRM shows how detailing is doing. */
const Figures = ({
  service,
  data,
  bookings,
  jobs,
}: {
  service: SiteService;
  data: SiteData;
  bookings: number;
  jobs: number;
}) => {
  const now = data.figures([service.id]);
  const before = data.figures([service.id], data.previous);
  const { period, isPending } = data;
  const amounts = data.buckets.map(
    (range) => data.figures([service.id], range).amount,
  );
  // The oldest period is only there to compare the next one with
  const points = data.buckets.slice(1).map((range, i) => ({
    key: shopDayKey(range.start),
    label: bucketLabel(range.start, period.value),
    value: amounts[i + 1],
    previous: amounts[i],
  }));
  const each = { today: "day", week: "week", month: "month" }[period.value];
  const sellers = topSellers(data.sales, service.id, data.current);
  return (
    <section id="build" className="wz" aria-labelledby="figures-h">
      <div className="wrap">
        <header className="wz-head">
          <h2 id="figures-h" className="display bay-title">
            Your {service.noun}.
          </h2>
          <p className="wz-count">Figures for {period.phrase}</p>
        </header>
        <div className="films">
          <Figure
            name="Sales"
            value={moneyOr(now.amount, isPending)}
            note={
              isPending
                ? "Loading."
                : changePhrase(now.amount, before.amount, period.before) ||
                  "Nothing sold yet."
            }
            to="/numbers"
          />
          <Figure
            name="Orders"
            value={isPending ? "—" : String(now.orders)}
            note={
              now.average == null
                ? `${plural(before.orders, "order")} ${period.before}`
                : `${moneyOr(now.average, isPending)} each on average`
            }
            to="/orders"
          />
          <Figure
            name="Coming up"
            value={isPending ? "—" : String(bookings)}
            note="Booked in the next 60 days"
            to="/calendar"
          />
          {service.jobs.length ? (
            <Figure
              name="Open jobs"
              value={isPending ? "—" : String(jobs)}
              note="From first request to booked"
              to="/deals"
            />
          ) : null}
        </div>

        <h3 className="display wz-h2 mt-10">
          Sales, {each} by {each}.
        </h3>
        <TrendChart
          points={points}
          isMoney
          compare={false}
          label={`${service.name} sales by ${each}`}
        />

        <h3 className="display wz-h2 mt-10">What sold {period.phrase}.</h3>
        {sellers.length ? (
          <ul className="est-lines">
            {sellers.map((s) => (
              <li key={s.name}>
                <span>
                  {s.name} <small>x{s.units}</small>
                </span>
                <b className="lab-num">{moneyOr(s.amount, false)}</b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="wz-sub">
            {isPending ? "Loading." : `Nothing sold ${period.phrase} yet.`}
          </p>
        )}
        {service.offRoad ? <p className="rail-offroad">{OFF_ROAD}</p> : null}
      </div>
    </section>
  );
};

/** One service or parts page of the website, showing how that work is doing. */
export const ServicePage = ({ service }: { service: SiteService }) => {
  const data = useSiteData();
  const { shop } = data;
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

  if (data.error) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <LoadError onRetry={data.retry} />
      </div>
    );
  }
  const back = service.group === "boutique" ? "/boutique" : "/store";
  return (
    <>
      <PageHero
        photo={service.photo}
        alt={service.photoAlt}
        headline={service.headline}
        kicker={service.kicker}
        soon={service.soon}
        actions={
          <>
            <Link
              className="btn btn-primary"
              to={service.soon ? back : "/calendar"}
            >
              {service.soon ? "All Boutique services" : "Book it in"}
            </Link>
            {service.soon ? null : (
              <Link className="btn btn-ghost" to="/deals/create">
                Add a job
              </Link>
            )}
          </>
        }
      >
        {service.soon
          ? "Not for sale yet, so there are no sales to show. Below is who is already looking for it on Google."
          : salesSentence(data, [service])}
      </PageHero>
      {service.soon ? null : (
        <>
          <Figures
            service={service}
            data={data}
            bookings={bookings.length}
            jobs={jobs.length}
          />
          {service.group === "boutique" || bookings.length ? (
            <BookingsSection
              service={service}
              bookings={bookings}
              contactsById={shop.contactsById}
            />
          ) : null}
          {service.jobs.length ? (
            <JobsSection service={service} jobs={jobs} />
          ) : null}
        </>
      )}
      {service.id === "detailing" ? (
        <>
          <section className="wrap results" aria-labelledby="photos-h">
            <h2 id="photos-h" className="display bay-title">
              Work from our bay.
            </h2>
            <div className="results-grid">
              {BAY_PHOTOS.map(([file, width, height, caption], i) => (
                <figure key={file} className={i === 2 ? "results-wide" : ""}>
                  <img
                    src={photoUrl(file)}
                    width={width}
                    height={height}
                    loading="lazy"
                    alt={caption}
                  />
                  <figcaption>{caption}</figcaption>
                </figure>
              ))}
            </div>
          </section>
          <Memberships />
        </>
      ) : null}
      <SearchInterest service={service} />
    </>
  );
};
