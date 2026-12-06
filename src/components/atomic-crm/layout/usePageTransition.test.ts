import { describe, expect, it } from "vitest";

import { pathDepth, transitionBetween } from "./usePageTransition";

describe("page transitions", () => {
  it("counts show and edit as the same level as the record", () => {
    expect(pathDepth("/contacts")).toBe(1);
    expect(pathDepth("/contacts/12/show")).toBe(2);
    expect(pathDepth("/contacts/12/edit")).toBe(2);
    expect(pathDepth("/")).toBe(0);
  });

  it("pushes when opening a record from its list", () => {
    expect(transitionBetween("/contacts", "/contacts/12/show")).toBe(
      "ios-push",
    );
  });

  it("pops when going back to the list", () => {
    expect(transitionBetween("/contacts/12/show", "/contacts")).toBe(
      "ios-pop",
    );
  });

  it("cross-fades between tabs and on first load", () => {
    expect(transitionBetween("/contacts", "/deals")).toBe("ios-tab");
    expect(transitionBetween(null, "/contacts")).toBe("ios-tab");
  });
});
