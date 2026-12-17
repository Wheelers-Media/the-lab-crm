import { ArrowDown, ArrowUp } from "lucide-react";

import { money } from "../operations/format";
import { changeOf } from "../operations/trendsModel";
import { Counter } from "./Counter";

/** How far the figure moved since the same point last period, as a badge. */
export const Movement = ({ now, before }: { now: number; before: number }) => {
  const change = changeOf(now, before);
  if (change == null || before <= 0 || Math.round(change) === 0) return null;
  const up = change > 0;
  const Arrow = up ? ArrowUp : ArrowDown;
  return (
    <p className="lab-move" data-up={up ? "" : undefined}>
      <Arrow aria-hidden="true" />
      <Counter text={`${Math.abs(Math.round(change))}%`} />
      <span>
        {up ? "+" : "-"}
        {money(Math.abs(now - before))}
      </span>
    </p>
  );
};
