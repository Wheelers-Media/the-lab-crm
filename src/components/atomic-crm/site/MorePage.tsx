import { Link } from "react-router";

import { money } from "../operations/format";
import { Count } from "./Count";
import { BOUTIQUE, PARTS, type SiteService } from "./services";
import { LogoutLink } from "./SiteMenus";
import { ACCOUNT_LINKS, NAV, type SiteLink } from "./siteNav";
import { useQuickCounts } from "./useQuickCounts";
import { useServiceMenuFigures } from "./useServiceMenuFigures";

const Services = ({ services }: { services: SiteService[] }) => {
  const { amountOf } = useServiceMenuFigures(true);
  return services.map(({ id, path, name, soon }) => {
    const amount = amountOf(id);
    return (
      <Link key={path} to={path}>
        {name}
        <b>{soon ? "Soon" : amount == null ? "..." : money(amount)}</b>
      </Link>
    );
  });
};

/** The app's More tab: every page, grouped as in the top bar. */
export const MorePage = () => {
  const counts = useQuickCounts();
  const pages = (links: SiteLink[]) =>
    links.map(({ to, label, count }) => (
      <Link key={to} to={to}>
        {label}
        <Count value={count && counts[count]} />
      </Link>
    ));
  return (
    <div className="lab-more">
      <h1>More</h1>
      <nav aria-label="All pages">
        {NAV.map((group) => (
          <div key={group.id} className="lab-more-group">
            <h2>{group.label}</h2>
            <div>{pages(group.links)}</div>
          </div>
        ))}
        <div className="lab-more-group">
          <h2>
            <Link to="/boutique">The Boutique</Link>
          </h2>
          <div>
            <Services services={BOUTIQUE} />
          </div>
        </div>
        <div className="lab-more-group">
          <h2>
            <Link to="/store">The Performance Shop</Link>
          </h2>
          <div>
            <Services services={PARTS} />
          </div>
        </div>
        <div className="lab-more-group">
          <h2>Account</h2>
          <div>
            {pages(ACCOUNT_LINKS)}
            <LogoutLink />
          </div>
        </div>
      </nav>
    </div>
  );
};
