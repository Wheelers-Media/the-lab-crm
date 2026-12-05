import { useEffect } from "react";

import {
  createVelocityTracker,
  rubberBand,
  springTo,
  unRubberBand,
} from "@/lib/spring";

/** Finger travel before we can tell a sideways swipe from a scroll or a tap. */
const SLOP_PX = 6;
/** A touch that waited this long before moving on a card is a drag-and-drop, not a swipe. */
const HOLD_MS = 100;

/**
 * Carousel edges (THE LAB motion rules): swiping past the first or last item
 * stretches the track with resistance that grows the further you pull, then
 * springs back with the release velocity. Native scrolling is untouched in
 * between, and the listeners stay passive.
 *
 * Pass the scroller element (from a callback ref, so it also works when the
 * scroller mounts after the first render).
 */
export const useEdgePull = (track: HTMLElement | null): void => {
  useEffect(() => {
    if (!track) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const tracker = createVelocityTracker();
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let axis: "x" | "y" | null = null;
    let base: number | null = null;
    let edge = 0;
    let offset = 0;
    let stop: (() => void) | null = null;

    const put = (x: number) => {
      offset = x;
      track.style.transform = x ? `translate3d(${x.toFixed(2)}px,0,0)` : "";
    };

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      stop?.();
      stop = null;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startTime = e.timeStamp;
      axis = null;
      base = null;
      tracker.reset();
    };

    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const x = e.touches[0].clientX;
      const dx = x - startX;
      const dy = e.touches[0].clientY - startY;
      if (!axis) {
        if (Math.abs(dx) + Math.abs(dy) < SLOP_PX) return;
        const onCard =
          e.target instanceof Element &&
          e.target.closest("[data-rfd-drag-handle-draggable-id]");
        if (onCard && e.timeStamp - startTime > HOLD_MS) {
          axis = "y"; // a card being dragged: leave it to drag-and-drop
          return;
        }
        axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      }
      if (axis !== "x") return;
      if (base === null) {
        const max = track.scrollWidth - track.clientWidth;
        if (offset) edge = Math.sign(offset);
        else if (track.scrollLeft <= 0 && dx > 0) edge = 1;
        else if (track.scrollLeft >= max - 1 && dx < 0) edge = -1;
        else return;
        base = x - unRubberBand(offset, track.clientWidth);
      }
      const pull = x - base;
      if (pull * edge < 0) {
        // pushed back inside: native scrolling takes over
        put(0);
        base = null;
        tracker.reset();
        return;
      }
      put(rubberBand(pull, track.clientWidth));
      tracker.push(offset, e.timeStamp);
    };

    const onEnd = () => {
      base = null;
      if (!offset) return;
      stop = springTo({
        from: offset,
        velocity: tracker.velocity(),
        onUpdate: put,
        onComplete: () => {
          stop = null;
        },
      });
      tracker.reset();
    };

    track.addEventListener("touchstart", onStart, { passive: true });
    track.addEventListener("touchmove", onMove, { passive: true });
    track.addEventListener("touchend", onEnd, { passive: true });
    track.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      stop?.();
      put(0);
      track.removeEventListener("touchstart", onStart);
      track.removeEventListener("touchmove", onMove);
      track.removeEventListener("touchend", onEnd);
      track.removeEventListener("touchcancel", onEnd);
    };
  }, [track]);
};
