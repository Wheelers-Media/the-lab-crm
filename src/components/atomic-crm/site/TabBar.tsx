import { Ellipsis, Home } from "lucide-react";
import { Link, useLocation } from "react-router";

import { Count } from "./Count";
import { isCurrent, QUICK_LINKS, type SiteLink } from "./siteNav";
import { useOpenIntake } from "./useOpenIntake";
import { useQuickCounts } from "./useQuickCounts";

const MORE = "/more";

/**
 * The app's tab bar: places only, as on iOS. Adding something is the plus in
 * the bar at the top; everything else is under More.
 */
export const TabBar = () => {
  const { pathname } = useLocation();
  const counts = useQuickCounts();
  const onIntake = useOpenIntake();
  const tabs: Array<SiteLink & { count?: keyof typeof counts }> = [
    { to: "/", label: "Home", Icon: Home },
    ...QUICK_LINKS,
    { to: MORE, label: "More", Icon: Ellipsis },
  ];
  const onTab = (to: string) =>
    to === "/"
      ? pathname === "/"
      : to === MORE
        ? pathname === MORE
        : isCurrent(to, pathname);
  return (
    <nav className="lab-tabbar" aria-label="Tabs">
      {tabs.map((tab) => {
        const { to, label, Icon, count } = tab;
        const current = onTab(to);
        return (
          <Link
            key={to}
            to={to}
            onClick={onIntake(tab)}
            aria-current={current ? "page" : undefined}
          >
            {Icon ? (
              <Icon aria-hidden="true" strokeWidth={current ? 2.4 : 1.8} />
            ) : null}
            <span>{label}</span>
            <Count value={count && counts[count]} />
          </Link>
        );
      })}
    </nav>
  );
};
