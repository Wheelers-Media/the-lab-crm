import { useMemo } from "react";
import { Link, Navigate, useLocation } from "react-router";

import { LoadError } from "../operations/LoadError";
import { useRunAutomations } from "../operations/useOperationsData";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { homeSlides } from "./homeSlides";
import { BOUTIQUE, PARTS, photoUrl } from "./services";
import { moneyOr, salesSentence } from "./siteFormat";
import { OFF_ROAD, ServiceRail } from "./SiteParts";
import { Slideshow } from "./Slideshow";
import { type SiteData, useSiteData } from "./useSiteData";

const Door = ({
  kind,
  title,
  photo,
  alt,
  services,
  data,
  actions,
}: {
  kind: "boutique" | "parts";
  title: string;
  photo: string;
  alt: string;
  services: typeof BOUTIQUE;
  data: SiteData;
  actions: Array<{ to: string; label: string }>;
}) => {
  const { amount } = data.figures(services.map((s) => s.id));
  return (
    <article className={`door door--${kind}`}>
      <img
        className="door-img"
        src={photoUrl(photo)}
        width="1024"
        height="572"
        alt={alt}
      />
      <div className="door-body">
        <h2 className="display door-title">{title}</h2>
        <p className="display site-figure">{moneyOr(amount, data.isPending)}</p>
        <p className="door-line">{salesSentence(data, services)}</p>
        <div className="btns">
          {actions.map(({ to, label }, i) => (
            <Link
              key={to}
              className={`btn ${i ? "btn-ghost" : "btn-primary"}`}
              to={to}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>
    </article>
  );
};

/** The website's home page, with the shop's own figures in it. */
export const SiteHome = () => {
  useRunAutomations();
  const data = useSiteData();
  const { attentionSnoozed } = useConfigurationContext();
  const { search } = useLocation();
  const slides = useMemo(
    () => homeSlides(data, attentionSnoozed),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.shop, data.sales, data.period, attentionSnoozed],
  );
  // The 4:30 p.m. "who showed up?" alert opens Home; its sheet is on the overview
  if (new URLSearchParams(search).get("check") === "shows") {
    return <Navigate to="/overview?check=shows" replace />;
  }
  if (data.error) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <LoadError onRetry={data.retry} />
      </div>
    );
  }
  return (
    <>
      {data.isPending ? (
        <section className="promo" aria-hidden="true" />
      ) : (
        <Slideshow slides={slides} />
      )}

      <section className="hero wrap" aria-labelledby="home-h1">
        <h1 id="home-h1" className="display hero-h1">
          <span className="pg-kick hero-kick">
            Detailing, Tint & Diesel Performance in Fort St. John
          </span>
          Where <span className="hero-grit">Grit</span>
          <br />
          Meets <span className="hero-lux">Luxury.</span>
        </h1>
        <div className="doors">
          <Door
            kind="boutique"
            title="The Boutique"
            photo="boutique-detailing.jpg"
            alt="Black Chevrolet Silverado being washed under white hex lights in THE LAB detailing bay"
            services={BOUTIQUE}
            data={data}
            actions={[
              { to: "/calendar", label: "Book a service" },
              { to: "/boutique", label: "See services" },
            ]}
          />
          <Door
            kind="parts"
            title="The Performance Shop"
            photo="exhuast-systems.jpg"
            alt="Polished stainless diesel exhaust pipes laid out in front of white hex lights"
            services={PARTS}
            data={data}
            actions={[
              { to: "/diesel", label: "Power packages" },
              { to: "/store", label: "Shop parts" },
            ]}
          />
        </div>
      </section>

      <section className="bay bay--boutique" aria-labelledby="boutique-h">
        <div className="wrap">
          <div className="bay-head">
            <h2 id="boutique-h" className="display bay-title">
              Vehicle aesthetics & protection
            </h2>
            <Link className="textlink" to="/boutique">
              All Boutique services →
            </Link>
          </div>
          <div className="bay-grid">
            <figure className="bay-photo">
              <img
                src={photoUrl("boutique-tinting.jpg")}
                width="1024"
                height="572"
                loading="lazy"
                alt="THE LAB technician fitting window tint film under hex lighting"
              />
            </figure>
            <ServiceRail services={BOUTIQUE} data={data} />
          </div>
        </div>
      </section>

      <section className="bay bay--parts" aria-labelledby="parts-h">
        <div className="wrap">
          <div className="bay-head">
            <h2 id="parts-h" className="display bay-title">
              Diesel performance
            </h2>
            <Link className="textlink" to="/store">
              Shop all parts →
            </Link>
          </div>
          <div className="bay-grid bay-grid--flip">
            <figure className="bay-photo">
              <img
                src={photoUrl("tuning.jpg")}
                width="1024"
                height="1024"
                loading="lazy"
                alt="THE LAB tuner working on a laptop calibration inside a Ford Super Duty"
              />
            </figure>
            <ServiceRail services={PARTS} data={data} />
          </div>
          <p className="rail-offroad">{OFF_ROAD}</p>
        </div>
      </section>

      <section className="shop" aria-label="The shop">
        <img
          src={photoUrl("HERO-IMAGE.jpg")}
          width="1024"
          height="527"
          loading="lazy"
          alt="THE LAB shop at dusk with a lifted GMC, a Ford pickup, an SUV and a side-by-side parked out front"
        />
      </section>

      <section className="close wrap" aria-labelledby="close-h">
        <h2 id="close-h" className="display close-title">
          Ready to build?
        </h2>
        <p>
          Everything else about the shop is one tap away: goals, trends, the
          week ahead and the latest activity.
        </p>
        <div className="btns">
          <Link className="btn btn-primary" to="/overview">
            Open the shop overview
          </Link>
          <Link className="btn btn-ghost" to="/deals">
            See the jobs board
          </Link>
        </div>
      </section>
    </>
  );
};
