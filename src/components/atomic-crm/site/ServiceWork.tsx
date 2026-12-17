// The bookings and jobs on a service page, on the website's review cards.
import type { Identifier } from "ra-core";
import { Link } from "react-router";

import { useCustomerNames } from "../numbers/useNumbersData";
import { contactName, money } from "../operations/format";
import {
  formatShopDay,
  formatShopTime,
  shopDayKey,
} from "../operations/shopTime";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Appointment, Contact, Deal } from "../types";
import { plural } from "./siteFormat";
import type { SiteService } from "./services";

const SHOWN = 6;

const Card = ({
  to,
  name,
  when,
  badge,
  text,
}: {
  to: string;
  name: string;
  when: string;
  badge?: string;
  text: string;
}) => (
  <article className="rv-card">
    <div className="rv-who">
      <span className="rv-avatar" aria-hidden="true">
        {name.charAt(0)}
      </span>
      <div className="rv-meta">
        <p className="rv-name">
          <Link className="rv-name-link" to={to}>
            {name}
          </Link>
        </p>
        <p className="rv-when">{when}</p>
      </div>
      {badge ? <span className="rv-badge">{badge}</span> : null}
    </div>
    <p className="rv-text">{text}</p>
  </article>
);

export const BookingsSection = ({
  service,
  bookings,
  contactsById,
}: {
  service: SiteService;
  bookings: Appointment[];
  contactsById: Map<Identifier, Contact>;
}) => (
  <section className="wrap proof" aria-labelledby="bookings-h">
    <h2 id="bookings-h" className="display bay-title">
      Coming into the shop.
    </h2>
    {bookings.length ? (
      <div className="rv-list">
        {bookings.slice(0, SHOWN).map((a) => {
          const contact =
            a.contact_id == null ? undefined : contactsById.get(a.contact_id);
          return (
            <Card
              key={a.id}
              to={contact ? `/contacts/${contact.id}/show` : "/calendar"}
              name={contactName(contact) || a.title}
              when={`${formatShopDay(shopDayKey(a.start_at), { weekday: "short", month: "short", day: "numeric" })}, ${formatShopTime(a.start_at)}`}
              badge={a.resource === "detailing-bay" ? "Bay" : "Eric"}
              text={[a.title, a.vehicle].filter(Boolean).join(" · ")}
            />
          );
        })}
      </div>
    ) : (
      <p className="lede">No {service.noun} is booked in the next 60 days.</p>
    )}
    <div className="btns mt-6">
      <Link className="btn btn-ghost" to="/calendar">
        Open the calendar
      </Link>
    </div>
  </section>
);

export const JobsSection = ({
  service,
  jobs,
}: {
  service: SiteService;
  jobs: Deal[];
}) => {
  const { dealStages } = useConfigurationContext();
  const shown = jobs.slice(0, SHOWN);
  const names = useCustomerNames(shown.flatMap((d) => d.contact_ids ?? []));
  const more = jobs.length - shown.length;
  return (
    <section className="wrap proof" aria-labelledby="jobs-h">
      <h2 id="jobs-h" className="display bay-title">
        Open jobs.
      </h2>
      {shown.length ? (
        <div className="rv-list">
          {shown.map((job) => (
            <Card
              key={job.id}
              to={`/deals/${job.id}/show`}
              name={contactName(names.get(job.contact_ids?.[0])) || job.name}
              when={job.amount ? money(job.amount) : "No price yet"}
              badge={
                dealStages.find((s) => s.value === job.stage)?.label ??
                job.stage
              }
              text={job.name}
            />
          ))}
        </div>
      ) : (
        <p className="lede">No open {service.noun} jobs.</p>
      )}
      <div className="btns mt-6">
        <Link className="btn btn-ghost" to="/deals">
          {more > 0 ? `See ${plural(more, "more job")}` : "Open the jobs board"}
        </Link>
      </div>
    </section>
  );
};
