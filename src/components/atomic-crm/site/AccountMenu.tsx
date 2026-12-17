import { useGetIdentity } from "ra-core";
import { Link } from "react-router";

import { LogoutLink } from "./SiteMenus";
import { ACCOUNT_LINKS } from "./siteNav";
import type { MenuState } from "./useNavMenus";

const initials = (name?: string) =>
  (name ?? "")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

/** The signed-in person: their profile, the team, settings, log out. */
export const AccountMenu = ({
  state,
  onPick,
}: {
  state: MenuState;
  onPick: () => void;
}) => {
  const { identity } = useGetIdentity();
  const { isOpen, onToggle } = state;
  return (
    <div className="lab-add" data-nav-menu>
      <button
        type="button"
        id="nav-account"
        className="lab-avatar"
        aria-expanded={isOpen}
        aria-controls="panel-account"
        aria-label={`Account, ${identity?.fullName ?? "signed in"}`}
        onClick={onToggle}
      >
        {initials(identity?.fullName)}
      </button>
      {isOpen ? (
        <div id="panel-account" className="lab-add-menu">
          <p>{identity?.fullName}</p>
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
};
