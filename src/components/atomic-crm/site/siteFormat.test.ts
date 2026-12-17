import { describe, expect, it } from "vitest";

import { changePhrase, plural } from "./siteFormat";
import { navGroupOf } from "./siteNav";
import { isSitePage } from "./services";

describe("changePhrase", () => {
  it.each([
    [120, 100, "up 20% on last week"],
    [80, 100, "down 20% on last week"],
    [100, 100, "level with last week"],
    [5000, 70, "up from $70 last week"],
    [100, 0, "nothing last week"],
    [0, 0, ""],
  ])("says how %d compares with %d", (now, before, phrase) => {
    expect(changePhrase(now, before, "last week")).toBe(phrase);
  });
});

describe("plural", () => {
  it("uses the singular for one only", () => {
    expect([
      plural(0, "order"),
      plural(1, "order"),
      plural(2, "order"),
    ]).toEqual(["0 orders", "1 order", "2 orders"]);
  });
});

describe("the website's menu", () => {
  it.each([
    ["/", null],
    ["/boutique/detailing", "boutique"],
    ["/diesel", "store"],
    ["/gridiron", "gridiron"],
    ["/orders/12/show", null],
    ["/companies/3/show", "contact"],
    ["/settings", "about"],
  ])("lights up the right item on %s", (path, group) => {
    expect(navGroupOf(path)).toBe(group);
  });

  it("gives only the website's own pages the full-width layout", () => {
    expect(isSitePage("/boutique/detailing/")).toBe(true);
    expect(isSitePage("/contacts")).toBe(false);
  });
});
