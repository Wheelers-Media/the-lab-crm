import { describe, expect, it } from "vitest";

import { formatFigure, parseFigure } from "./figure";

describe("parseFigure", () => {
  it.each([
    ["$5,317", 2500, "$2,500"],
    ["$4.1k", 2, "$2.0k"],
    ["44%", 12.4, "12%"],
    ["24", 7.6, "8"],
    ["$1,253.50", 3, "$3.00"],
  ])("moves the number in %s and keeps its words", (text, mid, shown) => {
    const figure = parseFigure(text)!;

    expect(formatFigure(figure, figure.value)).toBe(text);
    expect(formatFigure(figure, mid)).toBe(shown);
  });

  it("leaves text without a number alone", () => {
    expect(parseFigure("None")).toBeNull();
    expect(parseFigure("Soon")).toBeNull();
  });
});
