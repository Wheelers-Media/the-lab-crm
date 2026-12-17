import { describe, expect, it } from "vitest";

import { treemap } from "./treemap";

const area = (t: { w: number; h: number }) => (t.w * t.h) / 100;

describe("treemap", () => {
  it("gives each tile its share of the map", () => {
    const tiles = treemap(
      [
        { id: "a", value: 50 },
        { id: "b", value: 30 },
        { id: "c", value: 20 },
      ],
      2,
    );

    expect(tiles.map((t) => [t.id, Math.round(area(t))])).toEqual([
      ["a", 50],
      ["b", 30],
      ["c", 20],
    ]);
  });

  it("keeps every tile inside the map", () => {
    const tiles = treemap(
      [40, 22, 13, 9, 7, 5, 3, 1].map((value, i) => ({ id: `${i}`, value })),
      2.4,
    );

    for (const t of tiles) {
      expect(t.x + t.w).toBeLessThanOrEqual(100.001);
      expect(t.y + t.h).toBeLessThanOrEqual(100.001);
    }
  });

  it("leaves out services with no sales", () => {
    expect(
      treemap(
        [
          { id: "a", value: 10 },
          { id: "b", value: 0 },
        ],
        2,
      ).map((t) => t.id),
    ).toEqual(["a"]);
    expect(treemap([], 2)).toEqual([]);
  });
});
