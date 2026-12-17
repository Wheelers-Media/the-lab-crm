import { money } from "../operations/format";
import { formatShopDay, shopDayKey } from "../operations/shopTime";
import { changeOf } from "../operations/trendsModel";
import type { Side } from "./blocks";

/** Past this a percentage only says the base was tiny. */
const HUGE_CHANGE = 1000;

export const SIDE_NAMES: Record<Side, string> = {
  boutique: "The Boutique",
  parts: "The Performance Shop",
  other: "Everything else",
};

export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString("en-CA")} ${n === 1 ? one : many}`;

/** "Dec 17" on the shop's clock, from a moment or a day. */
export const dayText = (at: string): string =>
  formatShopDay(at.length > 10 ? shopDayKey(at) : at, {
    month: "short",
    day: "numeric",
  });

/** "up 20% on last month at this point", or what there was when there is no base. */
export const changePhrase = (
  now: number,
  before: number,
  beforeLabel: string,
): string => {
  const change = changeOf(now, before);
  if (change == null || before <= 0) {
    return now > 0 ? `nothing ${beforeLabel}` : "";
  }
  if (change >= HUGE_CHANGE) return `up from ${money(before)} ${beforeLabel}`;
  if (Math.round(change) === 0) return `level with ${beforeLabel}`;
  return `${change > 0 ? "up" : "down"} ${Math.abs(Math.round(change))}% on ${beforeLabel}`;
};

/** Round dollar marks for an axis: at most four between 0 and `max`. */
export const axisSteps = (max: number): number[] => {
  if (!(max > 0)) return [];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? rough;
  return Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
};
