// What sits behind each item of the website's menu, and the pages used all
// day that stay in view on every screen.
import { type NavIcon, PAGES } from "../layout/navigation";
import { BOUTIQUE, PARTS } from "./services";

export interface SiteLink {
  to: string;
  label: string;
  hint?: string;
  Icon?: NavIcon;
  soon?: boolean;
}

const links = (services: typeof BOUTIQUE): SiteLink[] =>
  services.map(({ path, name, soon }) => ({ to: path, label: name, soon }));

const page = ({ to, label, hint, Icon }: SiteLink): SiteLink => ({
  to,
  label,
  hint,
  Icon,
});

export const BOUTIQUE_LINKS = links(BOUTIQUE);
export const PARTS_LINKS = links(PARTS);

/** About: how the shop is doing and how the CRM is set up. */
export const ABOUT_LINKS: SiteLink[] = [
  page(PAGES.numbers),
  page(PAGES.shopFloor),
  page(PAGES.packages),
  page(PAGES.reviews),
  page(PAGES.settings),
];

/** Contact: the people and what is owed to them. */
export const CONTACT_LINKS: SiteLink[] = [
  page(PAGES.customers),
  page(PAGES.businesses),
  page(PAGES.jobs),
  page(PAGES.tasks),
  page(PAGES.carts),
];

export type CountKey = "orders" | "bookings" | "intake" | "tasks";

/** The most-used pages: the bar under the header, and the phone's bottom bar. */
export const QUICK_LINKS: Array<SiteLink & { count?: CountKey }> = [
  { ...page(PAGES.orders), count: "orders" },
  { ...page(PAGES.calendar), count: "bookings" },
  { ...page(PAGES.jobs), label: "Intake", count: "intake" },
  page(PAGES.customers),
  { ...page(PAGES.tasks), count: "tasks" },
  page(PAGES.shopFloor),
  page(PAGES.numbers),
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
  // These have their own place in the bar below
  if (isUnder(QUICK_LINKS, pathname)) return null;
  if (
    isUnder(ABOUT_LINKS, pathname) ||
    isCurrent("/sales", pathname) ||
    isCurrent("/profile", pathname)
  ) {
    return "about";
  }
  return isUnder(CONTACT_LINKS, pathname) ? "contact" : null;
};
