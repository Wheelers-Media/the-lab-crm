// The owner's top bar, named for the daily work: where each page lives, and
// the counts beside the busiest ones. The website's own words (The Boutique,
// The Performance Shop) stay, inside Numbers, where they are sales by service.
import { type NavIcon, PAGES } from "../layout/navigation";

export type CountKey = "orders" | "bookings" | "intake" | "tasks" | "carts";

export interface SiteLink {
  to: string;
  label: string;
  hint?: string;
  Icon?: NavIcon;
  /** The count shown beside it. */
  count?: CountKey;
}

export interface NavGroup {
  id: "calendar" | "jobs" | "orders" | "customers" | "numbers";
  /** Where a click on the name goes. */
  to: string;
  label: string;
  count?: CountKey;
  links: SiteLink[];
  /** Addresses that light this item up besides its links. */
  also?: string[];
}

const page = ({ to, label, hint, Icon }: SiteLink): SiteLink => ({
  to,
  label,
  hint,
  Icon,
});

export const NAV: NavGroup[] = [
  {
    id: "calendar",
    to: "/calendar",
    label: "Calendar",
    count: "bookings",
    links: [page(PAGES.calendar), page(PAGES.shopFloor)],
    also: ["/appointments"],
  },
  {
    id: "jobs",
    to: "/deals",
    label: "Jobs",
    count: "intake",
    links: [
      { ...page(PAGES.jobs), label: "Jobs board", count: "intake" },
      { ...page(PAGES.tasks), count: "tasks" },
    ],
    also: ["/quotes"],
  },
  {
    id: "orders",
    to: "/orders",
    label: "Orders",
    count: "orders",
    links: [
      page(PAGES.orders),
      { ...page(PAGES.carts), count: "carts" },
      { ...page(PAGES.packages), label: "Products" },
    ],
  },
  {
    id: "customers",
    to: "/contacts",
    label: "Customers",
    links: [page(PAGES.customers), page(PAGES.businesses), page(PAGES.reviews)],
  },
  {
    id: "numbers",
    to: "/numbers",
    label: "Numbers",
    links: [
      page(PAGES.numbers),
      { ...page(PAGES.allCharts), label: "Goals and trends" },
    ],
    also: ["/boutique", "/store", "/diesel", "/gridiron", "/overview"],
  },
];

export const ACCOUNT_LINKS: SiteLink[] = [
  { to: "/settings", label: "Settings" },
  { to: "/profile", label: "My profile" },
  { to: "/sales", label: "Team" },
  { to: "/import", label: "Import data" },
];

/** Every page, for the search. */
export const ALL_LINKS: SiteLink[] = NAV.flatMap((g) => g.links);

/** The phone's tabs, in the same order as the bar. */
export const QUICK_LINKS: Array<SiteLink & { count: CountKey }> = [
  { ...page(PAGES.calendar), count: "bookings" },
  { ...page(PAGES.jobs), count: "intake" },
  { ...page(PAGES.orders), count: "orders" },
];

export const isCurrent = (to: string, pathname: string): boolean =>
  pathname === to || (to !== "/" && pathname.startsWith(`${to}/`));

/** Which top item lights up for an address. */
export const navGroupOf = (pathname: string): NavGroup["id"] | null =>
  NAV.find((g) =>
    [...g.links.map((l) => l.to), ...(g.also ?? [])].some((to) =>
      isCurrent(to, pathname),
    ),
  )?.id ?? null;
