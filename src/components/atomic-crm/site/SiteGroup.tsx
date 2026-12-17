import { Link } from "react-router";

import { LoadError } from "../operations/LoadError";
import { BOUTIQUE, PARTS, photoUrl } from "./services";
import { moneyOr, plural, salesSentence } from "./siteFormat";
import { OFF_ROAD, PageHero } from "./SiteParts";
import { useSiteData } from "./useSiteData";

const GROUPS = {
  boutique: {
    services: BOUTIQUE,
    photo: "boutique-coatings.jpg",
    alt: "Technician applying ceramic coating to a black pickup under white hex lights at THE LAB",
    headline: ["Flawless", "aesthetic", "preservation."],
    kicker: "Detailing, Tint & Lighting in Fort St. John, BC",
  },
  parts: {
    services: PARTS,
    photo: "exhuast-systems.jpg",
    alt: "Polished stainless diesel exhaust pipes laid out in front of white hex lights",
    headline: ["Built for", "diesel."],
    kicker: "The Performance Shop",
  },
};

/** The website's Boutique and Performance Shop pages: one spread per service. */
export const SiteGroup = ({ group }: { group: "boutique" | "parts" }) => {
  const data = useSiteData();
  const { services, photo, alt, headline, kicker } = GROUPS[group];
  if (data.error) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <LoadError onRetry={data.retry} />
      </div>
    );
  }
  return (
    <>
      <PageHero
        photo={photo}
        alt={alt}
        headline={headline}
        kicker={kicker}
        actions={
          <>
            <Link className="btn btn-primary" to="/calendar">
              Book service
            </Link>
            <Link className="btn btn-ghost" to="/numbers">
              All the numbers
            </Link>
          </>
        }
      >
        {salesSentence(data, services)}
      </PageHero>
      <div id="services">
        {services.map((service) => {
          const now = data.figures([service.id]);
          return (
            <article className="spread" key={service.id}>
              <figure className="spread-photo">
                <img
                  src={photoUrl(service.photo)}
                  width="1024"
                  height="572"
                  loading="lazy"
                  alt={service.photoAlt}
                />
              </figure>
              <div className="spread-body">
                <h2 className="display spread-title">{service.name}</h2>
                {service.soon ? (
                  <p>{service.line}</p>
                ) : (
                  <>
                    <p className="display site-figure">
                      {moneyOr(now.amount, data.isPending)}
                    </p>
                    <p>
                      {now.orders
                        ? `${plural(now.orders, "order")} ${data.period.phrase}. `
                        : ""}
                      {service.line}
                    </p>
                  </>
                )}
                <div className="btns">
                  <Link className="btn btn-primary" to={service.path}>
                    See {service.noun}
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {group === "parts" ? (
        <p className="wrap rail-offroad py-6">{OFF_ROAD}</p>
      ) : null}
    </>
  );
};
