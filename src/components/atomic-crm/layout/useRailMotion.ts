import { useLayoutEffect, useRef } from "react";

/** Rail and open sidebar widths, in rem (Tailwind w-16 / w-64, pl-16 / pl-64). */
const RAIL_REM = 4;
const OPEN_REM = 16;
const DURATION_MS = 220;
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

const remPx = () =>
  parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

const calm = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Motion rule: moving things animate transform, never width, padding, top or
 * left. The sidebar and page snap to their new layout once, then play the
 * change back with compositor-only animations (FLIP): the page slides with a
 * transform and the opening sidebar wipes in with a clip-path. Only a press
 * on the collapse button animates; a resize across the breakpoint just snaps.
 */
export const useRailMotion = <
  Page extends HTMLElement,
  Aside extends HTMLElement,
>(
  rail: boolean,
  wide: boolean,
) => {
  const pageRef = useRef<Page>(null);
  const asideRef = useRef<Aside>(null);
  const prev = useRef({ rail, wide });

  useLayoutEffect(() => {
    const before = prev.current;
    prev.current = { rail, wide };
    if (before.rail === rail || before.wide !== wide || calm()) return;

    const shift =
      ((before.rail ? RAIL_REM : OPEN_REM) - (rail ? RAIL_REM : OPEN_REM)) *
      remPx();
    const timing = { duration: DURATION_MS, easing: EASE };
    pageRef.current?.animate?.(
      [{ transform: `translateX(${shift}px)` }, { transform: "none" }],
      timing,
    );
    if (!rail) {
      asideRef.current?.animate?.(
        [
          { clipPath: `inset(0 calc(100% - ${RAIL_REM}rem) 0 0)` },
          { clipPath: "inset(0)" },
        ],
        timing,
      );
    }
  }, [rail, wide]);

  return { pageRef, asideRef };
};
