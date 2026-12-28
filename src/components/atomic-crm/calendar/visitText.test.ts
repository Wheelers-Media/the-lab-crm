import { describe, expect, it } from "vitest";

import type { Appointment } from "../types";
import { visitText } from "./visitText";

const NOW = new Date("2026-12-30T18:00:00Z");
const visit = (over: Partial<Appointment> = {}) => ({
  start_at: "2026-12-31T15:00:00Z",
  status: "booked" as const,
  resource: "detailing-bay" as const,
  ...over,
});

describe("visitText", () => {
  it("gives a detailing customer their time and the belongings fee", () => {
    const text = visitText(visit(), { first_name: "Sam" }, NOW);

    expect(text).toContain(
      "Hi Sam, you're booked in at THE LAB on Thursday, December 31 at 8:00 a.m.",
    );
    expect(text).toContain("$25 charge");
  });

  it("leaves the fee out for other work", () => {
    expect(visitText(visit({ resource: "eric" }), null, NOW)).not.toContain(
      "belongings",
    );
  });

  it("has nothing to send once the visit is off or under way", () => {
    expect(visitText(visit({ status: "cancelled" }), null, NOW)).toBeNull();
    expect(
      visitText(visit(), null, new Date("2026-12-31T16:00:00Z")),
    ).toBeNull();
  });
});
