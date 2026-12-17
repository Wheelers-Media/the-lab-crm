import { describe, expect, it } from "vitest";

import { serviceOf } from "./serviceModel";
import { searchPageOf } from "./serviceRules";
import { SERVICES } from "./services";
import type { ServiceId } from "./serviceModel";

// Real lines from THE LAB's orders, each with the page it belongs on
describe("serviceOf on the shop's own order lines", () => {
  it.each([
    [
      "GRIDIRON 2019-2026 RAM 2500/3500 BTS Street Series Front Bumper",
      "gridiron",
    ],
    ["Gridiron Prerunner Front Bumper with LED light bar", "gridiron"],
    ["KC Hilites Bumper Light Bar- GEN5 2019+ RAM 2500/3500", "lighting"],
    [
      "SpeedDemon - LED - Replacement Headlight Bulbs 5K (H11) - Pair",
      "lighting",
    ],
    ["Headlight Restoration", "detailing"],
    ["5” v band clamp", "exhaust"],
    ["Light Truck Rotate (LTR)", null],
    ["Suntek 45%", "tint"],
    ["Custom 1 piece Brow", "tint"],
    ["50% ceramic Windshield Skid Steer", "tint"],
    ["Polaris SxS ceramic tint", "sxs"],
    ["Decontamination Wash", "detailing"],
    ["Engine Bay Clean", "detailing"],
    ['Trigger 13" Kickback Mudflap Standard Length, Set of 4', "accessories"],
    ["2020+ GMC 2500/3500HD Install Kit - Standard Flaps.", "accessories"],
    ["Edge Insight CTS3 Monitor", "power"],
    ["AMDP SOTF Switch - 2010-2021 6.7L Cummins EZ LYNK (CCV)", "power"],
    ["2011-2026 Ford Powerstroke 6.7L - Polar - CCV Delete Kit", "ccv"],
    ["2017-2025 Duramax 6.6L - Polar - EGR Delete Kit", "egr"],
    ['2019-2024 Cummins 6.7L - Polar - 4" Exhaust', "exhaust"],
    ["5-8” dual wall black powder coat polar", "exhaust"],
    ["PPF 12” hood, cab rockers and 10” body line", "ppf"],
    ["The Lab - Where Legends Are Made Hoodie - Extra Large", "merch"],
    ["Shop Supplies Full Delete", null],
    ["Duty Fees Baja Lights", null],
    ["The Lab Gift Card - $200.00", null],
    ["NAPA PREMIUM COATED ROTORS", null],
  ])("files %s under %s", (name, service) => {
    expect(serviceOf(name)).toBe(service);
  });
});

describe("searchPageOf", () => {
  const searches = Object.fromEntries(
    SERVICES.map((s) => [s.id, s.searches]),
  ) as Record<ServiceId, RegExp>;

  it.each([
    ["gridiron bumper with light bar", "gridiron"],
    ["headlight restoration fort st john", "detailing"],
    ["led light bar install", "lighting"],
    ["polaris rzr tint", "sxs"],
    ["window tint near me", "tint"],
    ["pizza", null],
  ])("puts the search %s on one page only", (query, page) => {
    expect(searchPageOf(query, searches)).toBe(page);
  });
});
