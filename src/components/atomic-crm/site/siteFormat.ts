import { money } from "../operations/format";
import { changeOf } from "../operations/trendsModel";

/** Past this a percentage only says the base was tiny. */
const HUGE_CHANGE = 1000;

export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString("en-CA")} ${n === 1 ? one : many}`;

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

/** A dollar figure, or a dash while it loads so nothing reads as $0. */
export const moneyOr = (value: number, isPending: boolean): string =>
  isPending ? "—" : money(value);
