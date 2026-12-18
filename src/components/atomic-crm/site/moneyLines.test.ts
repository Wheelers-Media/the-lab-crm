import { describe, expect, it } from "vitest";

import { linePath, moneyLines } from "./moneyLines";
import type { ServiceSale } from "./serviceModel";
import { SERVICES } from "./services";

const range = (start: string, end: string) => ({
  start: new Date(start),
  end: new Date(end),
});
const NOV = range("2026-11-01T07:00:00Z", "2026-12-01T07:00:00Z");
const DEC = range("2026-12-01T07:00:00Z", "2027-01-01T07:00:00Z");

const sale = (over: Partial<ServiceSale>): ServiceSale => ({
  service: "detailing",
  name: "Detail",
  amount: 100,
  units: 1,
  orderId: 1,
  at: "2026-12-10T18:00:00Z",
  ...over,
});

const sales = [
  sale({ amount: 300 }),
  sale({ orderId: 2, at: "2026-11-10T18:00:00Z", amount: 200 }),
  sale({ orderId: 3, service: "exhaust", amount: 100 }),
];
const data = {
  sales,
  buckets: [NOV, DEC],
  previous: NOV,
  figures: (ids: string[], r = DEC) => ({
    amount: sales
      .filter((s) => ids.includes(s.service))
      .filter((s) => new Date(s.at) >= r.start && new Date(s.at) < r.end)
      .reduce((t, s) => t + s.amount, 0),
  }),
} as unknown as Parameters<typeof moneyLines>[1];

describe("moneyLines", () => {
  const lines = moneyLines(SERVICES, data);

  it("puts the biggest earner first with its share of the total", () => {
    expect(lines[0]).toMatchObject({
      amount: 300,
      share: 75,
      side: "boutique",
    });
    expect(lines[0].service.id).toBe("detailing");
  });

  it("draws each service's run period by period and compares it", () => {
    expect(lines[0].points).toEqual([200, 300]);
    expect(lines[0].change).toBe(50);
  });

  it("has no change to show where last period sold nothing", () => {
    const exhaust = lines.find((l) => l.service.id === "exhaust");

    expect(exhaust).toMatchObject({ side: "parts", change: null });
  });

  it("leaves out services that are not for sale yet", () => {
    expect(lines.some((l) => l.service.soon)).toBe(false);
  });
});

describe("linePath", () => {
  it("runs left to right and keeps a quiet line on the floor", () => {
    expect(linePath([0, 10], 10)).toBe("M0.00 30.00 L100.00 2.00");
    expect(linePath([0, 0], 0)).toBe("M0.00 30.00 L100.00 30.00");
  });
});
