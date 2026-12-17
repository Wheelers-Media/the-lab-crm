// A figure that counts up to itself when it comes into view, and rolls on
// from its last value when it changes, flashing when it went up.
import { useEffect, useRef } from "react";

import { useInView } from "../operations/useInView";
import { formatFigure, parseFigure } from "./figure";

const DURATION_MS = 900;
const FLASH_MS = 1200;

const easeOut = (t: number) => 1 - (1 - t) ** 4;

/** Before it is seen, a figure waits at zero so it can count up. */
const startText = (text: string, inView: boolean): string => {
  const figure = parseFigure(text);
  return inView || !figure || reducedMotion() ? text : formatFigure(figure, 0);
};

const reducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const Counter = ({ text }: { text: string | number }) => {
  const shown = String(text);
  const [watch, inView] = useInView<HTMLSpanElement>(0.3);
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef<number | null>(null);

  useEffect(() => {
    const node = ref.current;
    const figure = parseFigure(shown);
    if (!node || !inView) return;
    if (!figure || reducedMotion()) {
      node.textContent = shown;
      last.current = figure?.value ?? null;
      return;
    }
    const from = last.current ?? 0;
    const went = figure.value - from;
    last.current = figure.value;
    if (went === 0) {
      node.textContent = shown;
      return;
    }
    const wasCounted = from !== 0;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      node.textContent =
        t === 1 ? shown : formatFigure(figure, from + went * easeOut(t));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // A rise on a figure already on screen: the shop just made money
    let flash: ReturnType<typeof setTimeout> | undefined;
    if (wasCounted && went > 0) {
      node.dataset.up = "";
      flash = setTimeout(() => delete node.dataset.up, FLASH_MS);
    }
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(flash);
    };
  }, [shown, inView]);

  // One span: it settles on the real figure within a second of being seen
  return (
    <span
      className="lab-counter"
      ref={(node) => {
        ref.current = node;
        watch(node);
      }}
    >
      {startText(shown, inView)}
    </span>
  );
};
