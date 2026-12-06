import { useEffect } from "react";
import { useNavigate } from "react-router";

import { createVelocityTracker, springTo } from "@/lib/spring";

import { setNavDirection } from "./useIosViewTransitions";

// Start within this distance of the left edge, like iOS
const EDGE_PX = 24;
// Release past this share of the width to go back
const COMMIT_SHARE = 0.33;
// ...or flick faster than this (px/s)
const FLICK_PX_S = 500;

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as { standalone?: boolean }).standalone === true;

const dialogOpen = () =>
  Boolean(document.querySelector('[role="dialog"][data-state="open"]'));

/**
 * Swipe from the left edge to go back, as on any iPhone screen. Installed
 * on the home screen the CRM has no browser swipe, so it brings its own;
 * in Safari the browser already does this and this stays off.
 */
export const SwipeBack = () => {
  const navigate = useNavigate();

  useEffect(() => {
    if (!isStandalone()) return;
    let startX = 0;
    let startY = 0;
    let dx = 0;
    let tracking = false;
    let horizontal = false;
    const tracker = createVelocityTracker();
    let stopSpring: (() => void) | null = null;
    const page = () => document.getElementById("main-content");
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      const idx = (window.history.state as { idx?: number } | null)?.idx;
      if (t.clientX > EDGE_PX || !idx || dialogOpen()) return;
      stopSpring?.();
      stopSpring = null;
      tracking = true;
      horizontal = false;
      startX = t.clientX;
      startY = t.clientY;
      dx = 0;
      tracker.reset();
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const t = e.touches[0];
      dx = Math.max(0, t.clientX - startX);
      const dy = Math.abs(t.clientY - startY);
      if (!horizontal) {
        if (dy > dx) {
          tracking = false;
          return;
        }
        if (dx > 8) horizontal = true;
      }
      const el = page();
      if (horizontal && el && !reduced) {
        el.style.transition = "none";
        el.style.transform = `translateX(${dx}px)`;
        tracker.push(dx, e.timeStamp);
      }
    };
    const onEnd = () => {
      if (!tracking) return;
      tracking = false;
      const el = page();
      const velocity = tracker.velocity();
      // A quick flick goes back even when it did not travel far
      const commit =
        horizontal &&
        (dx > window.innerWidth * COMMIT_SHARE || velocity > FLICK_PX_S);
      const finish = () => {
        stopSpring = null;
        if (!commit) return;
        // The finger already moved the page: no second slide on arrival
        setNavDirection("swipe");
        navigate(-1);
        if (el) el.style.transform = "";
      };
      if (!el || reduced || !horizontal) {
        if (el) el.style.transform = "";
        finish();
        return;
      }
      // Hand the release velocity to a spring instead of a fixed-length transition
      stopSpring?.();
      stopSpring = springTo({
        from: dx,
        to: commit ? window.innerWidth : 0,
        velocity,
        onUpdate: (x) => {
          el.style.transform = x ? `translateX(${x}px)` : "";
        },
        onComplete: finish,
      });
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
      stopSpring?.();
    };
  }, [navigate]);

  return null;
};
