import type { DealPackageLine } from "../types";
import {
  confidenceOf,
  hasInstall,
  installEstimateFor,
  withInstall,
} from "./installEstimateModel";
import { quoteTotals } from "./quoteModel";

const part = (
  build: string,
  step: string,
  title = `${step} part`,
): DealPackageLine => ({
  package_id: `${build}-${step}-${title}`,
  title,
  price: 1000,
  quantity: 1,
  variant_id: "v1",
  kind: "part",
  build,
  step,
});

const build = (id: string, ...steps: string[]) => steps.map((s) => part(id, s));

const estimateOf = (id: string, lines: DealPackageLine[]) => {
  const lookup = installEstimateFor(id, lines);
  if (lookup.status !== "estimate") throw new Error(lookup.status);
  return lookup.estimate;
};

describe("installEstimateFor", () => {
  it("waits until the build has both a tune and an exhaust", () => {
    // Arrange
    const tuneOnly = build("l5p-2020-2023", "tune");

    // Act
    const lookup = installEstimateFor("l5p-2020-2023", tuneOnly);

    // Assert
    expect(lookup.status).toBe("incomplete");
  });

  it("prices a full L5P delete from past installs as a solid estimate", () => {
    const lines = build("l5p-2020-2023", "tune", "exhaust", "egr");

    const e = estimateOf("l5p-2020-2023", lines);

    expect(e.label).toBe("Full delete");
    expect(e.jobs).toBe(9);
    expect(e.solid).toBe(true);
    expect(e.confidence).toBe("Good");
    // 12 h at $125 + $150 supplies + $47 coolant
    expect(e.total).toBe(1697);
  });

  it("counts a delete pipe as the exhaust", () => {
    const lines = [
      part("l5p-2020-2023", "tune"),
      part("l5p-2020-2023", "downpipe", "2017-2025 Duramax 6.6L Delete Pipe"),
      part("l5p-2020-2023", "egr"),
    ];

    expect(installEstimateFor("l5p-2020-2023", lines).status).toBe("estimate");
  });

  it("does not count a plain downpipe as the exhaust", () => {
    const lines = [
      part("l5p-2020-2023", "tune"),
      part("l5p-2020-2023", "downpipe", "2017-2025 Duramax 6.6L Downpipe"),
    ];

    expect(installEstimateFor("l5p-2020-2023", lines).status).toBe(
      "incomplete",
    );
  });

  it("uses the grid heater installs when a heater is in the build", () => {
    const lines = build(
      "cummins-2022-2024",
      "tune",
      "exhaust",
      "egr",
      "heater",
    );

    const e = estimateOf("cummins-2022-2024", lines);

    expect(e.label).toBe("Full delete with grid heater");
    expect(e.hours).toBe(10);
    expect(e.truck).toBe("2019-2024 Ram 6.7L Cummins");
  });

  it("uses the CP4 installs when a fuel kit is in the build", () => {
    const lines = build(
      "powerstroke-2020-2022",
      "tune",
      "exhaust",
      "egr",
      "fuel",
    );

    expect(estimateOf("powerstroke-2020-2022", lines).label).toBe(
      "Full delete with CP4 kit",
    );
  });

  it("flags a build with fewer than 3 past installs as a guide only", () => {
    const lines = build("powerstroke-2023-2026", "tune", "exhaust", "egr");

    const e = estimateOf("powerstroke-2023-2026", lines);

    expect(e.jobs).toBe(2);
    expect(e.solid).toBe(false);
  });

  it("reports no data for a build the shop has never installed", () => {
    const lines = build("l5p-2024-2026", "tune", "exhaust", "egr");

    expect(installEstimateFor("l5p-2024-2026", lines).status).toBe("no-data");
  });
});

describe("withInstall", () => {
  it("adds labour, supplies and coolant as lines paid at pickup", () => {
    const id = "l5p-2020-2023";
    const parts = build(id, "tune", "exhaust", "egr");
    const e = estimateOf(id, parts);

    const quoted = withInstall(parts, id, e);

    expect(hasInstall(quoted, id)).toBe(true);
    expect(quoteTotals(quoted)).toEqual({
      parts: 3000,
      labour: 1697,
      total: 4697,
    });
    expect(quoted.map((l) => l.title)).toEqual([
      "tune part",
      "exhaust part",
      "egr part",
      "Install labour (Full delete)",
      "Shop supplies",
      "Coolant",
    ]);
  });

  it("replaces the install instead of adding it twice", () => {
    const id = "cummins-2019-2021";
    const parts = build(id, "tune", "exhaust", "egr");
    const e = estimateOf(id, parts);

    const twice = withInstall(withInstall(parts, id, e), id, e);

    expect(quoteTotals(twice).labour).toBe(e.total);
    // No coolant line when past installs never billed any
    expect(twice.some((l) => l.title === "Coolant")).toBe(false);
  });
});

describe("confidenceOf", () => {
  it("grows with the number of past installs", () => {
    expect([1, 2, 4, 8].map(confidenceOf)).toEqual([
      "One job",
      "Low",
      "Medium",
      "Good",
    ]);
  });
});
