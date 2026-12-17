// The website's drop-down menus, doing more: services show what they have
// taken, and the CRM's pages say what they are for.
import { useLogout } from "ra-core";
import { useState } from "react";
import { Link } from "react-router";

import { money } from "../operations/format";
import type { SiteService } from "./services";
import type { SiteLink } from "./siteNav";
import { useServiceMenuFigures } from "./useServiceMenuFigures";

const NavLink = ({
  to,
  label,
  current,
}: {
  to: string;
  label: string;
  current: boolean;
}) => (
  <Link
    className="site-nav-link"
    to={to}
    aria-current={current ? "page" : undefined}
  >
    {label}
  </Link>
);

export const ServiceLinks = ({
  services,
  loaded,
}: {
  services: SiteService[];
  /** Fetch the figures: true once the menu has been opened. */
  loaded: boolean;
}) => {
  const { amountOf } = useServiceMenuFigures(loaded);
  return services.map(({ id, path, name, soon }) => {
    const amount = amountOf(id);
    return (
      <Link key={path} to={path}>
        {name}
        {soon ? (
          <span className="site-soon">Soon</span>
        ) : amount != null ? (
          <span className="lab-menu-figure">{money(amount)}</span>
        ) : null}
      </Link>
    );
  });
};

/** The Boutique and The Performance Shop, with each service's sales. */
export const ServiceMenu = ({
  to,
  label,
  services,
  all,
  parts,
  current,
}: {
  to: string;
  label: string;
  services: SiteService[];
  all: string;
  parts?: boolean;
  current: boolean;
}) => {
  const [opened, setOpened] = useState(false);
  return (
    <div
      className={`site-nav-item site-nav-item--${parts ? "parts" : "boutique"}`}
      onPointerEnter={() => setOpened(true)}
      onFocus={() => setOpened(true)}
    >
      <NavLink to={to} label={label} current={current} />
      <div className="site-drop">
        <ServiceLinks services={services} loaded={opened} />
        <Link className="site-drop-all" to={to}>
          {all}
        </Link>
      </div>
    </div>
  );
};

export const LogoutLink = () => {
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

/** About and Contact: the CRM's pages, each with a line on what it is for. */
export const ToolMenu = ({
  to,
  label,
  links,
  account,
  current,
}: {
  to: string;
  label: string;
  links: SiteLink[];
  /** Adds the signed-in person's own links. */
  account?: boolean;
  current: boolean;
}) => (
  <div className="site-nav-item site-nav-item--boutique">
    <NavLink to={to} label={label} current={current} />
    <div className="site-drop lab-tool-drop">
      {links.map(({ to: page, label: name, hint, Icon }) => (
        <Link key={page} to={page}>
          {Icon ? <Icon aria-hidden="true" /> : null}
          <span>
            <b>{name}</b>
            <small>{hint}</small>
          </span>
        </Link>
      ))}
      {account ? (
        <div className="lab-account">
          <Link to="/profile">My profile</Link>
          <Link to="/sales">Team</Link>
          <Link to="/import">Import data</Link>
          <LogoutLink />
        </div>
      ) : null}
    </div>
  </div>
);
