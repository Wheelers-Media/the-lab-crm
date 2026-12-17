import { Link } from "react-router";

import { money } from "../operations/format";
import type { SiteService } from "./services";
import type { SiteData } from "./useSiteData";

/** The rest of this side of the shop, one tap away at the foot of a page. */
export const MoreServices = ({
  title,
  services,
  data,
}: {
  title: string;
  services: SiteService[];
  data: SiteData;
}) => (
  <nav className="lab-block" aria-label={title}>
    <div className="lab-block-head">
      <h2>{title}</h2>
    </div>
    <ul className="lab-map-rest">
      {services.map(({ id, path, name, soon }) => (
        <li key={path}>
          <Link to={path}>
            {name}
            <b>
              {soon
                ? "Soon"
                : data.isPending
                  ? "..."
                  : money(data.figures([id]).amount)}
            </b>
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);
