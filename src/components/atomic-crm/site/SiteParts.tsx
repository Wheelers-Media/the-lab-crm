// Pieces the website pages share: the photo hero and the list of services.
import type { ReactNode } from "react";
import { Link } from "react-router";

import { moneyOr, plural } from "./siteFormat";
import { photoUrl, type SiteService } from "./services";
import type { SiteData } from "./useSiteData";

export const PageHero = ({
  photo,
  alt,
  headline,
  kicker,
  soon,
  children,
  actions,
}: {
  photo: string;
  alt: string;
  headline: string[];
  kicker: string;
  soon?: boolean;
  children: ReactNode;
  actions: ReactNode;
}) => (
  <section className="page-hero" aria-labelledby="site-h1">
    <img
      className="page-hero-img"
      src={photoUrl(photo)}
      width="1024"
      height="572"
      alt={alt}
    />
    <div className="wrap page-hero-body">
      {soon ? <p className="soon">Coming soon</p> : null}
      <p className="display page-h1">
        {headline.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </p>
      <h1 id="site-h1" className="cred">
        {kicker}
      </h1>
      <p className="lede">{children}</p>
      <div className="btns">{actions}</div>
    </div>
  </section>
);

/** One row per service, as on the website's home page, with its sales. */
export const ServiceRail = ({
  services,
  data,
}: {
  services: SiteService[];
  data: SiteData;
}) => (
  <ul className="rail">
    {services.map((service) => {
      const now = data.figures([service.id]);
      return (
        <li key={service.id}>
          <Link className="rail-row" to={service.path}>
            <span className="rail-name display">
              {service.name}{" "}
              {service.soon ? (
                <span className="tag tag--soon">Coming soon</span>
              ) : null}
            </span>
            <span className="rail-desc">
              {service.soon ? (
                service.line
              ) : (
                <>
                  <strong className="lab-num text-white">
                    {moneyOr(now.amount, data.isPending)}
                  </strong>{" "}
                  {data.period.phrase}
                  {now.orders
                    ? ` from ${plural(now.orders, "order")}`
                    : ""}. {service.line}
                </>
              )}
            </span>
            <span className="rail-go" aria-hidden="true">
              →
            </span>
          </Link>
        </li>
      );
    })}
  </ul>
);

export const OFF_ROAD =
  "Off-Road and Sanctioned Racing Use Only. Not legal for use on pollution-controlled vehicles driven on public roads.";
