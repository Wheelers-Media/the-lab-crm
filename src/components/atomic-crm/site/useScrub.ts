import { type KeyboardEvent, type PointerEvent, useState } from "react";

const STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
};

/**
 * Reading a chart by moving along it: a mouse hovers, a finger taps and
 * drags, the arrow keys step. `find` turns a place on the chart, 0 to 1
 * across and down, into the item there.
 */
export const useScrub = (
  count: number,
  find: (x: number, y: number) => number | null,
) => {
  const [picked, setActive] = useState<number | null>(null);
  // The list can shrink under a picked item when the period changes
  const active = picked != null && picked < count ? picked : null;
  const at = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    return find(
      (event.clientX - box.left) / box.width,
      (event.clientY - box.top) / box.height,
    );
  };
  return {
    active,
    bind: {
      onPointerMove: (event: PointerEvent) => setActive(at(event)),
      onPointerDown: (event: PointerEvent) => setActive(at(event)),
      onPointerLeave: (event: PointerEvent) => {
        if (event.pointerType === "mouse") setActive(null);
      },
      onBlur: () => setActive(null),
      onKeyDown: (event: KeyboardEvent) => {
        const step = STEPS[event.key];
        if (!step || !count) return;
        event.preventDefault();
        setActive((now) =>
          now == null
            ? count - 1
            : Math.min(count - 1, Math.max(0, now + step)),
        );
      },
    },
  };
};
