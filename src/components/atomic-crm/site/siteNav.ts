// What sits behind each item of the website's menu. The bar reads exactly like
// the website's; the CRM's own tools open from About and Contact.
import { PAGES } from "../layout/navigation";
import { BOUTIQUE, PARTS } from "./services";

export interface SiteLink {
  to: string;
  label: string;
  soon?: boolean;
}

const links = (services: typeof BOUTIQUE): SiteLink[] =>
  services.map(({ path, name, soon }) => ({ to: path, label: name, soon }));

const page = ({ to, label }: { to: string; label: string }): SiteLink => ({
  to,
  label,
});

export const BOUTIQUE_LINKS = links(BOUTIQUE);
export const PARTS_LINKS = links(PARTS);

/** About: how the shop is doing. */
export const ABOUT_LINKS: SiteLink[] = [
  { to: "/overview", label: "Shop overview" },
  page(PAGES.numbers),
  page(PAGES.shopFloor),
  page(PAGES.orders),
  page(PAGES.packages),
  page(PAGES.reviews),
  page(PAGES.settings),
];

/** Contact: the people and what is owed to them. */
export const CONTACT_LINKS: SiteLink[] = [
  page(PAGES.calendar),
  page(PAGES.jobs),
  page(PAGES.customers),
  page(PAGES.businesses),
  page(PAGES.tasks),
  page(PAGES.carts),
];

/** Which top item lights up for an address. */
export const navGroupOf = (
  pathname: string,
): "boutique" | "store" | "gridiron" | "about" | "contact" | null => {
  if (pathname.startsWith("/boutique")) return "boutique";
  if (pathname.startsWith("/gridiron")) return "gridiron";
  if (/^\/(store|diesel)\b/.test(pathname)) return "store";
  const under = (list: SiteLink[]) =>
    list.some((l) => pathname === l.to || pathname.startsWith(`${l.to}/`));
  if (under(ABOUT_LINKS) || /^\/(sales|profile)\b/.test(pathname)) {
    return "about";
  }
  if (under(CONTACT_LINKS)) return "contact";
  return null;
};
