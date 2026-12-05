import { describe, expect, test } from "vitest";

import {
  createVelocityTracker,
  rubberBand,
  springAt,
  unRubberBand,
} from "./spring";

describe("springAt", () => {
  test("starts at the release point with the release velocity", () => {
    const state = springAt(80, 0, -400, 0);
    expect(state.value).toBeCloseTo(80);
    expect(state.velocity).toBeCloseTo(-400);
  });

  test("settles on the target within about the spring duration", () => {
    const state = springAt(120, 0, 900, 0.7);
    expect(Math.abs(state.value)).toBeLessThan(2);
  });

  test("a fast flick carries further than a still release before settling", () => {
    const still = springAt(50, 0, 0, 0.05).value;
    const flicked = springAt(50, 0, 1500, 0.05).value;
    expect(flicked).toBeGreaterThan(still);
  });

  test("springs to a non-zero target", () => {
    expect(springAt(0, 64, 0, 1).value).toBeCloseTo(64, 0);
  });
});

describe("rubberBand", () => {
  test("resistance grows the further you pull", () => {
    const width = 400;
    const firstStep = rubberBand(50, width) - rubberBand(0, width);
    const laterStep = rubberBand(350, width) - rubberBand(300, width);
    expect(laterStep).toBeLessThan(firstStep);
  });

  test("never travels past the dimension and keeps the pull direction", () => {
    expect(rubberBand(100000, 400)).toBeLessThan(400);
    expect(rubberBand(-120, 400)).toBeLessThan(0);
  });

  test("unRubberBand recovers the finger distance", () => {
    expect(unRubberBand(rubberBand(180, 400), 400)).toBeCloseTo(180);
  });
});

describe("createVelocityTracker", () => {
  test("reports the velocity of the most recent movement in units per second", () => {
    const tracker = createVelocityTracker();
    tracker.push(0, 0);
    tracker.push(10, 50);
    tracker.push(40, 100);
    tracker.push(60, 150);
    // only the last 100ms count: 10 -> 60 over 100ms
    expect(tracker.velocity()).toBeCloseTo(500);
  });

  test("is zero with fewer than two samples", () => {
    const tracker = createVelocityTracker();
    tracker.push(5, 0);
    expect(tracker.velocity()).toBe(0);
  });
});
