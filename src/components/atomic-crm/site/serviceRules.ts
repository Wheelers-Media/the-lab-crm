// Which page a sold line belongs to, by what THE LAB's own order lines say.
// Checked top to bottom and the first match wins, so the specific rules come
// before the broad ones: a Gridiron bumper with lights is a Gridiron sale,
// and "Speed Demon headlight bulbs" are lighting, not a headlight restoration.
// Built from every line the shop has sold; add a word here when a new
// product lands on the wrong page.
import type { ServiceId } from "./serviceModel";

/** null: shop rate, supplies, fees and gift cards belong to no page. */
type Rule = [RegExp, ServiceId | null];

export const SERVICE_RULES: Rule[] = [
  // Money that is not a piece of work
  [
    /gift (card|certificate)|shop (rate|suppl)|suppl(y|ies)|shipping|duty fees?|custom sale/i,
    null,
  ],
  // Mechanical repairs: done in the shop, sold on no page of the website
  [
    /rotors?\b|brake|bearing|antifreeze|\bhdx\b|49 north|coolant(?!\s*caps?)|spark|oil (cooler|pump)|gasket|cabin air filter|silicon boot|light truck rotate|\bltr\b/i,
    null,
  ],
  [/gridiron/i, "gridiron"],
  [/\bsxs\b|side[- ]by[- ]side|\butv\b|can-?am|polaris|cfmoto/i, "sxs"],
  [/\bppf\b|paint protection/i, "ppf"],
  [/ceramic coat/i, "coatings"],
  [
    /tint|suntek|roll-?ups?|\bbrows?\b|window film|\d+\s?% (carbon|ceramic)|windshield|rear glass|quarter glass|back pillar|(front|side|back) window|u ?force/i,
    "tint",
  ],
  [/head ?light restor/i, "detailing"],
  [
    /light bar|light kit|\blights?\b|\bled\b|bulbs?\b|hi-?lux|speed ?demon|diamond led|baja|kc hilites|high beam|\bpods?\b|\blamps?\b/i,
    "lighting",
  ],
  [
    /detail|signature|de-?luxx|maint[ae]n|one step|polish|membership|syndicate|wash|decontamination|ozone|odou?r|bio bomb|deodori[sz]|clean|engine bay|large suv/i,
    "detailing",
  ],
  [
    /tun(e|ing)|ez ?-?lynk|hp ?tuners|\bamdp\b|\bgdp\b|\bsotf\b|\bccs\b|\btcm\b|flash .*file|edge insight|\bcts3\b|mpvi|unlock/i,
    "power",
  ],
  [/\begr\b/i, "egr"],
  [/\bccv\b/i, "ccv"],
  [
    /exhaust|downpipe|delete pipe|muffler|silencer|exhaust tip|elbow|turbo back|up ?pipe|\bdpf\b|v ?band|dual wall|\btips?\b/i,
    "exhaust",
  ],
  [/hoodie|t-?shirt|\bshirt\b|\bhat\b|toque|sticker|decal/i, "merch"],
  [
    /flaps?\b|trigger|kick ?plate|air lift|leveling|seat covers?|running board|tailgate|vent ?(visor|shade)|mirror caps?|backing plates?|bumper|winch|grid heater|turbo|intake|can ?bus|cp4|shocks?\b|filter|flex plate|transmission pan|coolant caps?|resonator|cable|connector|sensor|injector|harness|polar|dieselr|dirty diesel|bd diesel|s&b|bilstein/i,
    "accessories",
  ],
];

/** The page a line's name points to, or undefined when no rule speaks. */
export const ruleFor = (name: string): ServiceId | null | undefined => {
  for (const [pattern, service] of SERVICE_RULES) {
    if (pattern.test(name)) return service;
  }
  return undefined;
};

/**
 * Google searches use the same order, so "gridiron bumper with light bar" is
 * counted once, on the Gridiron page, and not again under lighting.
 */
const SEARCH_ORDER: ServiceId[] = [
  "gridiron",
  "sxs",
  "ppf",
  "coatings",
  "tint",
  "detailing",
  "lighting",
  "power",
  "egr",
  "ccv",
  "exhaust",
  "merch",
  "accessories",
];

export const searchPageOf = (
  query: string,
  searches: Record<ServiceId, RegExp>,
): ServiceId | null =>
  SEARCH_ORDER.find((id) => searches[id]?.test(query)) ?? null;
