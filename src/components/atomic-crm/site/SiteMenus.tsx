// The website's drop-downs from the owner's side: full width, one at a time,
// and led by the number that matters.
import { ChevronDown } from "lucide-react";
import { useLogout } from "ra-core";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { Counter } from "./Counter";
import { money } from "../operations/format";
import { Count } from "./Count";
import type { SiteService } from "./services";
import { ACCOUNT_LINKS, type CountKey, type SiteLink } from "./siteNav";
import type { MenuState } from "./useNavMenus";
import { useServiceMenuFigures } from "./useServiceMenuFigures";

/** A top item that opens a panel: the arrow says so. */
export const NavMenu = ({
  id,
  label,
  current,
  state,
  children,
}: {
  id: string;
  label: string;
  current: boolean;
  state: MenuState;
  children: ReactNode;
}) => {
  const { isOpen, onToggle, ...hover } = state;
  return (
    <div className="lab-nav-item" data-nav-menu {...hover}>
      <button
        type="button"
        id={`nav-${id}`}
        className="site-nav-link lab-nav-btn"
        aria-expanded={isOpen}
        aria-controls={`panel-${id}`}
        aria-current={current ? "page" : undefined}
        onClick={onToggle}
      >
        {label}
        <ChevronDown aria-hidden="true" />
      </button>
      {isOpen ? (
        <div
          id={`panel-${id}`}
          className="lab-panel"
          role="region"
          aria-label={label}
        >
          <div className="lab-panel-in">{children}</div>
        </div>
      ) : null}
    </div>
  );
};

/** The Boutique or The Performance Shop: the total, then every service. */
export const ServicePanel = ({
  to,
  title,
  services,
  onPick,
}: {
  to: string;
  title: string;
  services: SiteService[];
  /** Picking the page you are on closes the panel too. */
  onPick: () => void;
}) => {
  const { amountOf, totalOf, period } = useServiceMenuFigures(true);
  const total = totalOf(services.map((s) => s.id));
  return (
    <>
      <Link to={to} className="lab-panel-lead" onClick={onPick}>
        <span className="lab-panel-title">{title}</span>
        <span className="lab-panel-total">
          {total == null ? "..." : <Counter text={money(total)} />}
        </span>
        <span className="lab-panel-note">Sold {period.phrase}</span>
        <span className="lab-panel-all">See all of it</span>
      </Link>
      <ul className="lab-panel-grid">
        {services.map(({ id, path, name, soon }) => {
          const amount = amountOf(id);
          return (
            <li key={path}>
              <Link to={path} onClick={onPick} data-quiet={!amount}>
                <span>{name}</span>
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

/** About and Contact: the CRM's pages, each with what it is for. */
export const ToolPanel = ({
  links,
  counts,
  account,
  onPick,
}: {
  links: SiteLink[];
  counts: Partial<Record<CountKey, number>>;
  /** Adds the signed-in person's own links. */
  account?: boolean;
  onPick: () => void;
}) => (
  <div className="lab-panel-tools">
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
    {account ? (
      <div className="lab-panel-account">
        {ACCOUNT_LINKS.map(({ to, label }) => (
          <Link key={to} to={to} onClick={onPick}>
            {label}
          </Link>
        ))}
        <LogoutLink />
      </div>
    ) : null}
  </div>
);
