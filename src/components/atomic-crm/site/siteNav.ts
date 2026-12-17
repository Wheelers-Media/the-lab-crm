// What sits behind each item of the website's menu, and the pages used all
// day that stay one tap away on every screen.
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

const page = ({ to, label, hint, Icon }: SiteLink): SiteLink => ({
  to,
  label,
  hint,
  Icon,
});

/** About: how the shop is doing and how the CRM is set up. */
export const ABOUT_LINKS: SiteLink[] = [
  page(PAGES.numbers),
  page(PAGES.allCharts),
  page(PAGES.shopFloor),
  page(PAGES.packages),
  page(PAGES.reviews),
  page(PAGES.settings),
];

export const ACCOUNT_LINKS: SiteLink[] = [
  { to: "/profile", label: "My profile" },
  { to: "/sales", label: "Team" },
  { to: "/import", label: "Import data" },
];

/** Contact: the people and what is owed to them. */
export const CONTACT_LINKS: SiteLink[] = [
  page(PAGES.customers),
  page(PAGES.businesses),
  page(PAGES.jobs),
  { ...page(PAGES.tasks), count: "tasks" },
  { ...page(PAGES.carts), count: "carts" },
];

/** The most-used pages: beside the search, and on the phone's bottom bar. */
export const QUICK_LINKS: Array<SiteLink & { count: CountKey }> = [
  { ...page(PAGES.orders), count: "orders" },
  { ...page(PAGES.calendar), count: "bookings" },
  { ...page(PAGES.jobs), label: "Intake", count: "intake" },
];

const isUnder = (list: SiteLink[], pathname: string) =>
  list.some((l) => isCurrent(l.to, pathname));

export const isCurrent = (to: string, pathname: string): boolean =>
  pathname === to || (to !== "/" && pathname.startsWith(`${to}/`));

/** Which top item lights up for an address. */
export const navGroupOf = (
  pathname: string,
): "boutique" | "store" | "gridiron" | "about" | "contact" | null => {
  if (isCurrent("/boutique", pathname)) return "boutique";
  if (isCurrent("/gridiron", pathname)) return "gridiron";
  if (isCurrent("/store", pathname) || isCurrent("/diesel", pathname)) {
    return "store";
  }
  // These have their own place beside the search
  if (isUnder(QUICK_LINKS, pathname)) return null;
  if (isUnder(ABOUT_LINKS, pathname) || isUnder(ACCOUNT_LINKS, pathname)) {
    return "about";
  }
  return isUnder(CONTACT_LINKS, pathname) ? "contact" : null;
};
