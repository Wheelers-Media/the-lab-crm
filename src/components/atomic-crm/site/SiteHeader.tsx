import { useGetList } from "ra-core";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { useIsMobile } from "@/hooks/use-mobile";

import type { ShopifyCheckout } from "../types";
import { useCreate } from "./createContext";
import { QuickBar } from "./QuickBar";
import { BOUTIQUE, PARTS, photoUrl } from "./services";
import { BagIcon, CloseIcon, MenuIcon, SearchIcon } from "./siteIcons";
import { LogoutLink, ServiceLinks, ServiceMenu, ToolMenu } from "./SiteMenus";
import {
  ABOUT_LINKS,
  CONTACT_LINKS,
  navGroupOf,
  type SiteLink,
} from "./siteNav";
import { SiteSearch } from "./SiteSearch";
import { useHeaderMotion } from "./useHeaderMotion";

const DAY_MS = 86_400_000;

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

const DrawerLinks = ({ links }: { links: SiteLink[] }) =>
  links.map(({ to, label }) => (
    <Link key={to} to={to}>
      {label}
    </Link>
  ));

const Drawer = () => (
  <div id="mob-menu" className="site-drawer">
    <div className="site-drawer-inner">
      <nav aria-label="All pages">
        <p className="site-drawer-h site-drawer-h--plain">THE LAB</p>
        <div className="site-drawer-links lab-drawer-grid">
          <DrawerLinks links={CONTACT_LINKS} />
          <DrawerLinks links={ABOUT_LINKS} />
          <LogoutLink />
        </div>
        <p className="site-drawer-h">The Boutique</p>
        <div className="site-drawer-links site-drawer-links--boutique">
          <ServiceLinks services={BOUTIQUE} loaded />
        </div>
        <p className="site-drawer-h site-drawer-h--parts">
          The Performance Shop
        </p>
        <div className="site-drawer-links">
          <ServiceLinks services={PARTS} loaded />
        </div>
      </nav>
    </div>
  </div>
);

/** The website's header from the owner's side, with the most-used bar. */
export const SiteHeader = () => {
  const { pathname } = useLocation();
  const isMobile = useIsMobile();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const carts = useOpenCarts();
  const create = useCreate();
  const group = navGroupOf(pathname);
  useHeaderMotion(ref, menuOpen || !isMobile);
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className="site-scope contents">
      <header className="site-header" id="site-header" ref={ref}>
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
            <ServiceMenu
              to="/boutique"
              label="The Boutique"
              services={BOUTIQUE}
              all="All Boutique figures"
              current={group === "boutique"}
            />
            <ServiceMenu
              parts
              to="/store"
              label="The Performance Shop"
              services={PARTS}
              all="All parts figures"
              current={group === "store"}
            />
            <div className="site-nav-item site-nav-item--parts">
              <Link
                className="site-nav-link"
                to="/gridiron"
                aria-current={group === "gridiron" ? "page" : undefined}
              >
                Gridiron
              </Link>
            </div>
            <ToolMenu
              account
              to="/numbers"
              label="About"
              links={ABOUT_LINKS}
              current={group === "about"}
            />
            <ToolMenu
              to="/contacts"
              label="Contact"
              links={CONTACT_LINKS}
              current={group === "contact"}
            />
          </nav>
          <div className="site-actions">
            <button
              type="button"
              className="site-icon"
              aria-label="Find an order, customer or job"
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
            <button
              type="button"
              className="site-book"
              onClick={() => create("booking")}
            >
              Book now
            </button>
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
        {menuOpen ? <Drawer /> : null}
        {isMobile ? null : <QuickBar />}
      </header>
      {searchOpen ? <SiteSearch onClose={() => setSearchOpen(false)} /> : null}
    </div>
  );
};
