import { Link, useLocation } from "react-router";

import { PeriodToggle } from "./FigurePage";
import { photoUrl, type SiteService } from "./services";

/** The website's photo hero, cut down to a band: where you are, the period,
 * and one tap to the next service. */
export const PageBand = ({
  title,
  photo,
  services,
  showPeriod = true,
}: {
  title: string;
  photo: string;
  services: SiteService[];
  showPeriod?: boolean;
}) => {
  const { pathname } = useLocation();
  return (
    <header
      className="lab-band"
      style={{ backgroundImage: `url(${photoUrl(photo)})` }}
    >
      <div className="lab-band-in">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1>{title}</h1>
          {showPeriod ? <PeriodToggle /> : null}
        </div>
        <nav className="lab-band-tabs" aria-label="Services">
          {services.map(({ path, name }) => (
            <Link
              key={path}
              to={path}
              aria-current={path === pathname ? "page" : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
};
