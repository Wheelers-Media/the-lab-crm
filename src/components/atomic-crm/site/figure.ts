const NUMBER = /^(\D*?)(-?\d[\d,]*(?:\.\d+)?)(.*)$/s;

export interface ParsedFigure {
  before: string;
  value: number;
  decimals: number;
  grouped: boolean;
  after: string;
}

/** "$5,317 so far" into its parts, so the number can move and the words stay. */
export const parseFigure = (text: string): ParsedFigure | null => {
  const match = NUMBER.exec(text);
  if (!match) return null;
  const [, before, digits, after] = match;
  return {
    before,
    value: Number(digits.replace(/,/g, "")),
    decimals: digits.split(".")[1]?.length ?? 0,
    grouped: digits.includes(","),
    after,
  };
};

export const formatFigure = (figure: ParsedFigure, value: number): string =>
  `${figure.before}${value.toLocaleString("en-CA", {
    minimumFractionDigits: figure.decimals,
    maximumFractionDigits: figure.decimals,
    useGrouping: figure.grouped || Math.abs(figure.value) >= 10_000,
  })}${figure.after}`;
