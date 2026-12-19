// One colour per kind of work, used the same way everywhere: calendar rows,
// job cards, order rows and the money lines. Problems are red and done is
// green, so no service uses either. The colours live in service-colors.css.
import { ruleFor } from "./serviceRules";
import type { ServiceId } from "./serviceModel";

export type ServiceFamily =
  | "detailing"
  | "tuning"
  | "tint"
  | "lighting"
  | "gridiron";

export const FAMILIES: { id: ServiceFamily; label: string }[] = [
  { id: "detailing", label: "Detailing" },
  { id: "tuning", label: "Tuning & diesel" },
  { id: "tint", label: "Tint" },
  { id: "lighting", label: "Lighting" },
  { id: "gridiron", label: "Gridiron & installs" },
];

const BY_SERVICE: Record<ServiceId, ServiceFamily | null> = {
  detailing: "detailing",
  coatings: "detailing",
  ppf: "detailing",
  tint: "tint",
  sxs: "tint",
  lighting: "lighting",
  power: "tuning",
  egr: "tuning",
  exhaust: "tuning",
  ccv: "tuning",
  accessories: "gridiron",
  gridiron: "gridiron",
  merch: null,
};

export const familyOf = (service: ServiceId): ServiceFamily | null =>
  BY_SERVICE[service] ?? null;

/** The family a booking or job belongs to, read from its own words. */
export const familyOfText = (
  ...texts: (string | null | undefined)[]
): ServiceFamily | null => {
  for (const text of texts) {
    if (!text) continue;
    const service = ruleFor(text);
    if (service) return familyOf(service);
  }
  return null;
};
