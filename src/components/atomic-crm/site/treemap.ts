export interface TreemapItem {
  id: string;
  value: number;
}

/** Position and size in percent of the whole map. */
export interface TreemapTile {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const worstRatio = (areas: number[], side: number): number => {
  const sum = areas.reduce((s, a) => s + a, 0);
  const thickness = sum / side;
  return Math.max(
    ...areas.map((a) => {
      const length = a / thickness;
      return Math.max(length / thickness, thickness / length);
    }),
  );
};

/**
 * A squarified treemap: tiles sized by value and kept as near to square as
 * they go, biggest first. `aspect` is the map's width over its height.
 */
export const treemap = (
  items: TreemapItem[],
  aspect: number,
): TreemapTile[] => {
  const sorted = items
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = sorted.reduce((s, i) => s + i.value, 0);
  const tiles: TreemapTile[] = [];
  let box: Box = { x: 0, y: 0, w: aspect, h: 1 };
  let rest = sorted.map((i) => ({
    id: i.id,
    area: (i.value / total) * aspect,
  }));
  while (rest.length) {
    const side = Math.min(box.w, box.h);
    let take = 1;
    const areas = rest.map((r) => r.area);
    while (
      take < rest.length &&
      worstRatio(areas.slice(0, take + 1), side) <=
        worstRatio(areas.slice(0, take), side)
    ) {
      take += 1;
    }
    const row = rest.slice(0, take);
    const thickness = row.reduce((s, r) => s + r.area, 0) / side;
    const isColumn = box.w >= box.h;
    let along = 0;
    for (const { id, area } of row) {
      const length = area / thickness;
      const tile = isColumn
        ? { x: box.x, y: box.y + along, w: thickness, h: length }
        : { x: box.x + along, y: box.y, w: length, h: thickness };
      tiles.push({
        id,
        x: (tile.x / aspect) * 100,
        y: tile.y * 100,
        w: (tile.w / aspect) * 100,
        h: tile.h * 100,
      });
      along += length;
    }
    box = isColumn
      ? { ...box, x: box.x + thickness, w: box.w - thickness }
      : { ...box, y: box.y + thickness, h: box.h - thickness };
    rest = rest.slice(take);
  }
  return tiles;
};
