import { describe, expect, it } from "vitest";

import { familyOf, familyOfText } from "./serviceColors";

describe("service colours", () => {
  it("groups the shop's pages into five kinds of work", () => {
    expect(familyOf("sxs")).toBe("tint");
    expect(familyOf("exhaust")).toBe("tuning");
    expect(familyOf("merch")).toBeNull();
  });

  it("reads a booking's kind of work from its title, then its notes", () => {
    expect(familyOfText("Complete De-Luxx Signature")).toBe("detailing");
    expect(familyOfText("Rodney", "Ceramic front roll-ups")).toBe("tint");
    expect(familyOfText("EZ Lynk tune, 6.7 Cummins")).toBe("tuning");
    expect(familyOfText("Rodney", null)).toBeNull();
  });
});
