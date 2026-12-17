// The top bar's drop-downs: a click on the name goes to the page, resting on
// it (or the arrow) opens the rest of what lives there.
import { ChevronDown } from "lucide-react";
import { useLogout } from "ra-core";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { money } from "../operations/format";
import { Count } from "./Count";
import { Counter } from "./Counter";
import { BOUTIQUE, PARTS, type SiteService } from "./services";
import type { CountKey, NavGroup, SiteLink } from "./siteNav";
import type { MenuState } from "./useNavMenus";
import { useServiceMenuFigures } from "./useServiceMenuFigures";

export type Counts = Partial<Record<CountKey, number>>;

export const NavMenu = ({
  group,
  current,
  counts,
  state,
  children,
}: {
  group: NavGroup;
  current: boolean;
  counts: Counts;
  state: MenuState;
  children: ReactNode;
}) => {
  const { isOpen, onToggle, ...hover } = state;
  return (
    <div className="lab-nav-item" data-nav-menu {...hover}>
      <Link
        to={group.to}
        className="site-nav-link lab-nav-link"
        aria-current={current ? "page" : undefined}
      >
        {group.label}
        <Count value={group.count && counts[group.count]} />
      </Link>
      <button
        type="button"
        id={`nav-${group.id}`}
        className="lab-nav-more"
        aria-expanded={isOpen}
        aria-controls={`panel-${group.id}`}
        aria-label={`More in ${group.label}`}
        onClick={onToggle}
      >
        <ChevronDown aria-hidden="true" />
      </button>
      {isOpen ? (
        <div
          id={`panel-${group.id}`}
          className="lab-panel"
          role="region"
          aria-label={group.label}
        >
          <div className="lab-panel-in">{children}</div>
        </div>
      ) : null}
    </div>
  );
};

export const PageLinks = ({
  links,
  counts,
  onPick,
}: {
  links: SiteLink[];
  counts: Counts;
  onPick: () => void;
}) => (
  <ul className="lab-panel-pages">
    {links.map(({ to, label, hint, Icon, count }) => (
      <li key={to}>
        <Link to={to} onClick={onPick}>
          {Icon ? <Icon aria-hidden="true" /> : null}
          <span>
            <b>
              {label} <Count value={count && counts[count]} />
            </b>
            <small>{hint}</small>
          </span>
        </Link>
      </li>
    ))}
  </ul>
);

const ServiceColumn = ({
  to,
  title,
  services,
  onPick,
}: {
  to: string;
  title: string;
  services: SiteService[];
  onPick: () => void;
}) => {
  const { amountOf } = useServiceMenuFigures(true);
  return (
    <div className="lab-panel-col">
      <Link to={to} onClick={onPick} className="lab-panel-colhead">
        {title}
      </Link>
      <ul>
        {services.map(({ id, path, name, soon }) => {
          const amount = amountOf(id);
          return (
            <li key={path}>
              <Link to={path} onClick={onPick} data-quiet={!amount}>
                <span className="lab-panel-name">{name}</span>
                <b>
                  {soon ? (
                    "Soon"
                  ) : amount == null ? (
                    "..."
                  ) : (
                    <Counter text={money(amount)} />
                  )}
                </b>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

/** Numbers: what came in, both sides of the shop service by service. */
export const NumbersPanel = ({
  group,
  counts,
  onPick,
}: {
  group: NavGroup;
  counts: Counts;
  onPick: () => void;
}) => {
  const { totalOf, period } = useServiceMenuFigures(true);
  const total = totalOf([...BOUTIQUE, ...PARTS].map((s) => s.id));
  return (
    <>
      <div className="lab-panel-lead">
        <span className="lab-panel-title">Sold {period.phrase}</span>
        <span className="lab-panel-total">
          {total == null ? "..." : <Counter text={money(total)} />}
        </span>
        <PageLinks links={group.links} counts={counts} onPick={onPick} />
      </div>
      <div className="lab-panel-cols">
        <ServiceColumn
          to="/boutique"
          title="The Boutique"
          services={BOUTIQUE}
          onPick={onPick}
        />
        <ServiceColumn
          to="/store"
          title="The Performance Shop"
          services={PARTS}
          onPick={onPick}
        />
      </div>
    </>
  );
};

export const LogoutLink = () => {
  const logout = useLogout();
  return (
    <button type="button" onClick={() => logout()}>
      Log out
    </button>
  );
};
