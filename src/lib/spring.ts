/**
 * Motion helpers for drags and flicks (THE LAB motion rules).
 *
 * `springTo` is a critically damped spring (no bounce) that keeps the release
 * velocity, the same feel as Motion's
 * `animate(y, 0, { type: "spring", duration: 0.5, bounce: 0, velocity })`.
 * Use it whenever a drag is let go, instead of a fixed-duration transition.
 */

/** Perceived duration of the spring, in seconds. */
export const SPRING_DURATION_S = 0.5;
/** Rubber-band constant: lower is stiffer. iOS uses 0.55. */
export const RUBBER_BAND_C = 0.55;
/** The spring stops once it is this close to the target (px) ... */
const REST_DISTANCE = 0.3;
/** ... and moving slower than this (px/s). */
const REST_SPEED = 20;
/** Only the last few samples count towards the release velocity. */
const VELOCITY_WINDOW_MS = 100;

/** Position and velocity of the spring `t` seconds after release. */
export const springAt = (
  from: number,
  to: number,
  velocity: number,
  t: number,
) => {
  const w = (2 * Math.PI) / SPRING_DURATION_S;
  const x0 = from - to;
  const b = velocity + w * x0;
  const e = Math.exp(-w * t);
  return { value: to + (x0 + b * t) * e, velocity: (b - w * (x0 + b * t)) * e };
};

/**
 * Springs a value from `from` to `to`, starting at `velocity` (units/s).
 * `onUpdate` runs every frame. Returns a function that stops the spring.
 */
export const springTo = ({
  from,
  to = 0,
  velocity = 0,
  onUpdate,
  onComplete,
}: {
  from: number;
  to?: number;
  velocity?: number;
  onUpdate: (value: number) => void;
  onComplete?: () => void;
}) => {
  let start: number | null = null;
  let frame = 0;
  const tick = (now: number) => {
    if (start === null) start = now;
    const state = springAt(from, to, velocity, (now - start) / 1000);
    if (
      Math.abs(state.value - to) < REST_DISTANCE &&
      Math.abs(state.velocity) < REST_SPEED
    ) {
      onUpdate(to);
      onComplete?.();
      return;
    }
    onUpdate(state.value);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
};

/** Tracks a dragged value so its velocity (units/s) can be read on release. */
export const createVelocityTracker = () => {
  let samples: Array<{ value: number; time: number }> = [];
  return {
    push(value: number, time: number) {
      samples = [...samples, { value, time }].filter(
        (s) => time - s.time <= VELOCITY_WINDOW_MS,
      );
    },
    velocity() {
      const first = samples[0];
      const last = samples[samples.length - 1];
      if (!first || !last || last.time === first.time) return 0;
      return ((last.value - first.value) / (last.time - first.time)) * 1000;
    },
    reset() {
      samples = [];
    },
  };
};

/**
 * Resistance that grows the further you pull: 1:1 at first, harder and harder,
 * never past `dimension`.
 */
export const rubberBand = (distance: number, dimension: number) => {
  const d = Math.max(dimension, 1);
  return (
    Math.sign(distance) *
    (1 - 1 / ((Math.abs(distance) * RUBBER_BAND_C) / d + 1)) *
    d
  );
};

/** Inverse of `rubberBand`: the finger distance that gives `offset`. */
export const unRubberBand = (offset: number, dimension: number) => {
  const d = Math.max(dimension, 1);
  const r = Math.min(Math.abs(offset) / d, 0.99);
  return Math.sign(offset) * (d / RUBBER_BAND_C) * (1 / (1 - r) - 1);
};
