// The website's service and parts pages, as they appear in the CRM: the same
// addresses, headlines and photos, plus what each page counts as its own work.
import type { ServiceId } from "./serviceModel";

export interface SiteService {
  id: ServiceId;
  /** Same address as on thelabfsj.ca. */
  path: string;
  group: "boutique" | "parts";
  /** As the website's menu says it. */
  name: string;
  /** What it is called inside a sentence. */
  noun: string;
  /** One line for the list on Home. */
  line: string;
  headline: string[];
  kicker: string;
  photo: string;
  photoAlt: string;
  /** Job categories on the Jobs page that belong here. */
  jobs: string[];
  /** Google searches that are about this work. */
  searches: RegExp;
  /** Not for sale yet: no sales to show, only interest. */
  soon?: boolean;
  /** Emissions parts: the website's off-road notice goes on the page. */
  offRoad?: boolean;
}

export const SERVICES: SiteService[] = [
  {
    id: "detailing",
    path: "/boutique/detailing",
    group: "boutique",
    name: "Premium Detailing",
    noun: "detailing",
    line: "Details, add-ons and memberships.",
    headline: ["Every inch.", "Every time."],
    kicker: "Car & Truck Detailing in Fort St. John, BC",
    photo: "boutique-detailing.jpg",
    photoAlt:
      "Black Chevrolet Silverado being washed under white hex lights in THE LAB detailing bay",
    jobs: ["detailing", "membership"],
    searches: /detail|car wash|interior clean|headlight restor|pet hair/i,
  },
  {
    id: "tint",
    path: "/boutique/tinting",
    group: "boutique",
    name: "Window Tinting",
    noun: "window tint",
    line: "Ceramic and carbon film.",
    headline: ["Tinted", "different."],
    kicker: "Window Tinting in Fort St. John, BC",
    photo: "boutique-tinting.jpg",
    photoAlt: "THE LAB technician fitting window tint film under hex lighting",
    jobs: ["window-tint"],
    searches: /tint|window film|suntek/i,
  },
  {
    id: "lighting",
    path: "/boutique/lighting",
    group: "boutique",
    name: "Custom Lighting",
    noun: "custom lighting",
    line: "Headlights, light bars and starlight headliners.",
    headline: ["See", "further."],
    kicker: "Custom Vehicle Lighting in Fort St. John, BC",
    photo: "boutique-lighting.jpg",
    photoAlt: "Custom lighting installed by THE LAB",
    jobs: ["lighting"],
    searches: /light|\bled\b|morimoto|baja designs|diode dynamics|retrofit/i,
  },
  {
    id: "sxs",
    path: "/boutique/sxs",
    group: "boutique",
    name: "SxS Services",
    noun: "SxS work",
    line: "Tint and lighting for Polaris, Can-Am and CFMOTO.",
    headline: ["Off-road", "& SxS"],
    kicker: "SxS Tint & Lighting in Fort St. John, BC",
    photo: "sxs-hero-image.jpg",
    photoAlt: "Side-by-side with tint at THE LAB",
    jobs: ["sxs-tint"],
    searches: /sxs|side by side|side-by-side|utv|polaris|can-?am|cfmoto/i,
  },
  {
    id: "coatings",
    path: "/boutique/coatings",
    group: "boutique",
    name: "Ceramic Coatings",
    noun: "ceramic coatings",
    line: "Not booked yet. Search interest only.",
    headline: ["Ceramic", "coatings"],
    kicker: "Ceramic Coatings in Fort St. John, BC",
    photo: "boutique-coatings.jpg",
    photoAlt:
      "Technician applying ceramic coating to a black pickup under white hex lights at THE LAB",
    jobs: [],
    searches: /coating|ceramic (?!tint|window)/i,
    soon: true,
  },
  {
    id: "ppf",
    path: "/boutique/ppf",
    group: "boutique",
    name: "Paint Protection Film",
    noun: "paint protection film",
    line: "Not booked yet. Search interest only.",
    headline: ["Paint", "protection", "film"],
    kicker: "Paint Protection Film in Fort St. John, BC",
    photo: "boutique-ppf.jpg",
    photoAlt: "Paint protection film being fitted at THE LAB",
    jobs: [],
    searches: /\bppf\b|paint protection|clear bra/i,
    soon: true,
  },
  {
    id: "power",
    path: "/diesel",
    group: "parts",
    name: "Power Packages",
    noun: "tuning",
    line: "Tunes and tuning devices.",
    headline: ["Build your", "power package."],
    kicker: "Diesel Power Packages",
    photo: "promo-power.jpg",
    photoAlt:
      "THE LAB tuner working on a laptop calibration inside a Ford Super Duty",
    jobs: ["tuning"],
    searches: /tun(e|ing|er)|ez ?lynk|hp tuners|amdp|efi ?live|power package/i,
    offRoad: true,
  },
  {
    id: "gridiron",
    path: "/gridiron",
    group: "parts",
    name: "Gridiron Bumpers",
    noun: "Gridiron bumpers",
    line: "Steel bumpers sold and fitted.",
    headline: ["Gridiron", "steel bumpers."],
    kicker: "Gridiron Bumpers, Sold and Installed in Fort St. John",
    photo: "gridiron-hero.jpg",
    photoAlt:
      "White Ford Super Duty with a Gridiron steel bumper, winch and LED light bar parked outside THE LAB shop",
    jobs: ["gridiron"],
    searches: /gridiron|bumper/i,
  },
  {
    id: "egr",
    path: "/store/egr",
    group: "parts",
    name: "EGR Solutions",
    noun: "EGR parts",
    line: "Kits, coolers and plates.",
    headline: ["EGR", "solutions."],
    kicker: "Powerstroke, Cummins and Duramax",
    photo: "egr-block-plate.jpg",
    photoAlt: "EGR block-off plate",
    jobs: [],
    searches: /\begr\b/i,
    offRoad: true,
  },
  {
    id: "exhaust",
    path: "/store/exhaust",
    group: "parts",
    name: "Exhaust Systems",
    noun: "exhaust",
    line: "Pipes, mufflers and tips.",
    headline: ["Exhaust", "systems."],
    kicker: "Powerstroke, Cummins and Duramax",
    photo: "exhuast-systems.jpg",
    photoAlt:
      "Polished stainless diesel exhaust pipes laid out in front of white hex lights",
    jobs: [],
    searches: /exhaust|muffler|downpipe|\bdpf\b/i,
    offRoad: true,
  },
  {
    id: "ccv",
    path: "/store/ccv",
    group: "parts",
    name: "CCV Solutions",
    noun: "CCV parts",
    line: "Crankcase ventilation reroutes.",
    headline: ["CCV", "solutions."],
    kicker: "Crankcase ventilation",
    photo: "CCV-Reroutes.jpg",
    photoAlt: "CCV reroute kit parts",
    jobs: [],
    searches: /\bccv\b|crankcase/i,
    offRoad: true,
  },
  {
    id: "accessories",
    path: "/store/accessories",
    group: "parts",
    name: "Bumpers & Accessories",
    noun: "accessories",
    line: "Everything else for the truck.",
    headline: ["Bumpers &", "accessories."],
    kicker: "Truck accessories",
    photo: "bumpers-accessories.jpg",
    photoAlt: "Truck bumpers and accessories",
    jobs: [],
    searches: /accessor|mud ?flap|winch|grid heater|fender/i,
  },
  {
    id: "merch",
    path: "/store/merch",
    group: "parts",
    name: "THE LAB Merch",
    noun: "merch",
    line: "Apparel and essentials.",
    headline: ["THE LAB", "merch."],
    kicker: "Apparel & essentials",
    photo: "HERO-IMAGE.jpg",
    photoAlt: "THE LAB shop at dusk with trucks parked out front",
    jobs: [],
    searches: /hoodie|t-?shirt|\bhat\b|merch/i,
  },
];

export const BOUTIQUE = SERVICES.filter((s) => s.group === "boutique");
export const PARTS = SERVICES.filter((s) => s.group === "parts");

export const serviceByPath = (pathname: string): SiteService | undefined =>
  SERVICES.find((s) => s.path === pathname.replace(/\/$/, ""));

/** The pages of figures, which bring their own container. */
export const isSitePage = (pathname: string): boolean => {
  const path = pathname.replace(/\/$/, "") || "/";
  return (
    ["/", "/boutique", "/store", "/overview"].includes(path) ||
    serviceByPath(path) !== undefined
  );
};

export const photoUrl = (file: string): string =>
  `${import.meta.env.BASE_URL}site/${file}`;
