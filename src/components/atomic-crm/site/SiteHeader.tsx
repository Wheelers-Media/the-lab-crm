import { useGetList, useLogout } from "ra-core";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";

import type { ShopifyCheckout } from "../types";
import { isSitePage, photoUrl } from "./services";
import { BagIcon, CloseIcon, MenuIcon, SearchIcon } from "./siteIcons";
import {
  ABOUT_LINKS,
  BOUTIQUE_LINKS,
  CONTACT_LINKS,
  navGroupOf,
  PARTS_LINKS,
  type SiteLink,
} from "./siteNav";
import { SiteSearch } from "./SiteSearch";
import { useHeaderMotion } from "./useHeaderMotion";
import { PERIODS, useSitePeriod } from "./useSiteData";

const DAY_MS = 86_400_000;

const Links = ({ links }: { links: SiteLink[] }) =>
  links.map(({ to, label, soon }) => (
    <Link key={to} to={to}>
      {label} {soon ? <span className="site-soon">Soon</span> : null}
    </Link>
  ));

const NavItem = ({
  to,
  label,
  links,
  all,
  parts,
  current,
  children,
}: {
  to: string;
  label: string;
  links: SiteLink[];
  all?: string;
  parts?: boolean;
  current: boolean;
  children?: ReactNode;
}) => (
  <div
    className={`site-nav-item site-nav-item--${parts ? "parts" : "boutique"}`}
  >
    <Link
      className="site-nav-link"
      to={to}
      aria-current={current ? "page" : undefined}
    >
      {label}
    </Link>
    {links.length ? (
      <div className="site-drop">
        <Links links={links} />
        {children}
        {all ? (
          <Link className="site-drop-all" to={to}>
            {all}
          </Link>
        ) : null}
      </div>
    ) : null}
  </div>
);

const LogoutLink = () => {
  const logout = useLogout();
  return (
    <a
      href="#logout"
      onClick={(event) => {
        event.preventDefault();
        logout();
      }}
    >
      Log out
    </a>
  );
};

/** Carts left behind in the last two weeks, as on Home's attention list. */
const useOpenCarts = (): number => {
  const [since] = useState(() =>
    new Date(Date.now() - 14 * DAY_MS).toISOString(),
  );
  const { total = 0 } = useGetList<ShopifyCheckout>("shopify_checkouts", {
    pagination: { page: 1, perPage: 1 },
    sort: { field: "checkout_updated_at", order: "DESC" },
    filter: { "completed_at@is": null, "checkout_updated_at@gte": since },
  });
  return total;
};

/** The website's CAD / USD switch, switching the period instead. */
const PeriodSwitch = ({ drawer }: { drawer?: boolean }) => {
  const { period, setPeriod } = useSitePeriod();
  return (
    <div
      className={`site-currency ${drawer ? "site-currency--drawer" : ""}`}
      role="group"
      aria-label="Period"
    >
      <span>Showing</span>
      {PERIODS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === period.value}
          onClick={() => setPeriod(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
};

const PeriodMini = () => {
  const { period, setPeriod } = useSitePeriod();
  const next = PERIODS[(PERIODS.indexOf(period) + 1) % PERIODS.length];
  return (
    <button
      type="button"
      className="site-cur-mini"
      aria-label={`Figures for ${period.phrase}. Switch to ${next.phrase}`}
      onClick={() => setPeriod(next.value)}
    >
      {period.label}
    </button>
  );
};

const OffRoadNotice = () => (
  <div className="site-warn" role="region" aria-label="Off-road use notice">
    Warning: Off-road & sanctioned racing use only. Not legal for use on
    pollution-controlled vehicles driven on public roads.
  </div>
);

/** The website's header: same bar, same menus, same phone drawer. */
export const SiteHeader = () => {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const carts = useOpenCarts();
  const group = navGroupOf(pathname);
  const showsFigures = isSitePage(pathname);
  useHeaderMotion(ref, menuOpen);
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className="site-scope contents">
      {group === "store" ? <OffRoadNotice /> : null}
      <header className="site-header" id="site-header" ref={ref}>
        <div className="site-util">
          <div className="site-wrap">
            <p className="site-util-info">
              Fort St. John, BC <span aria-hidden="true">&middot;</span>{" "}
              Mon&ndash;Fri 8 a.m.&ndash;5 p.m.{" "}
              <span aria-hidden="true">&middot;</span>{" "}
              <a href="tel:+12502619502">(250) 261-9502</a>
            </p>
            {showsFigures ? <PeriodSwitch /> : null}
          </div>
        </div>
        <div className="site-bar site-wrap">
          <Link className="site-logo" to="/" aria-label="THE LAB home">
            <img
              src={photoUrl("LAB-LOGO-sm.png")}
              alt="THE LAB"
              width="68"
              height="34"
            />
          </Link>
          <nav className="site-nav" aria-label="Primary">
            <NavItem
              to="/boutique"
              label="The Boutique"
              links={BOUTIQUE_LINKS}
              all="All Boutique services"
              current={group === "boutique"}
            />
            <NavItem
              parts
              to="/store"
              label="The Performance Shop"
              links={PARTS_LINKS}
              all="Shop all parts"
              current={group === "store"}
            />
            <NavItem
              parts
              to="/gridiron"
              label="Gridiron"
              links={[]}
              current={group === "gridiron"}
            />
            <NavItem
              to="/overview"
              label="About"
              links={ABOUT_LINKS}
              current={group === "about"}
            >
              {/* Desktop only: the phone app has these inside Settings */}
              <Link to="/profile">My profile</Link>
              <Link to="/sales">Team</Link>
              <Link to="/import">Import data</Link>
              <LogoutLink />
            </NavItem>
            <NavItem
              to="/contacts"
              label="Contact"
              links={CONTACT_LINKS}
              current={group === "contact"}
            />
          </nav>
          <div className="site-actions">
            {showsFigures ? <PeriodMini /> : null}
            <button
              type="button"
              className="site-icon"
              aria-label="Search customers and jobs"
              onClick={() => setSearchOpen(true)}
            >
              <SearchIcon />
            </button>
            <Link
              className="site-icon"
              to="/shopify_checkouts"
              aria-label={`Abandoned carts, ${carts} open`}
            >
              <BagIcon />
              {carts ? <span className="site-badge">{carts}</span> : null}
            </Link>
            <Link className="site-book" to="/calendar">
              Book now
            </Link>
            <button
              type="button"
              className="site-icon site-burger"
              aria-expanded={menuOpen}
              aria-controls="mob-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>
        <div id="mob-menu" className="site-drawer" hidden={!menuOpen}>
          <div className="site-drawer-inner">
            <nav aria-label="Mobile">
              <p className="site-drawer-h">The Boutique</p>
              <div className="site-drawer-links site-drawer-links--boutique">
                <Links links={BOUTIQUE_LINKS} />
              </div>
              <p className="site-drawer-h site-drawer-h--parts">
                The Performance Shop
              </p>
              <div className="site-drawer-links">
                <Links links={PARTS_LINKS} />
              </div>
              <p className="site-drawer-h site-drawer-h--plain">THE LAB</p>
              <div className="site-drawer-links">
                <Links links={CONTACT_LINKS} />
                <Links links={ABOUT_LINKS} />
                <LogoutLink />
              </div>
            </nav>
            {showsFigures ? <PeriodSwitch drawer /> : null}
            <div className="site-drawer-cta">
              <Link className="primary" to="/calendar">
                Book now
              </Link>
            </div>
          </div>
        </div>
      </header>
      {searchOpen ? <SiteSearch onClose={() => setSearchOpen(false)} /> : null}
    </div>
  );
};
