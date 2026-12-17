// The Strip: a period's sales as a run down a drag strip. Every block is one
// order, as long as the money it brought in; the last period runs in the lane
// below, and the goal is the finish line.
import { type CSSProperties, useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { cn } from "@/lib/utils";

import { money } from "../operations/format";
import { shortMoney } from "../operations/forecast";
import { useInView } from "../operations/useInView";
import { type Block, type LaidBlock, layLane, totalOf } from "./blocks";
import { axisSteps, dayText, SIDE_NAMES } from "./siteFormat";
import { useScrub } from "./useScrub";

const Lane = ({
  blocks,
  max,
  dimAfter,
  active,
  ghostTo,
}: {
  blocks: LaidBlock[];
  max: number;
  /** Dollars after which the lane had not happened yet, at this point. */
  dimAfter?: number;
  active?: LaidBlock | null;
  /** Where this lane ends at the current pace. */
  ghostTo?: number | null;
}) => {
  const end = totalOf(blocks);
  const percent = (value: number) => `${(value / max) * 100}%`;
  return (
    <div className="lab-lane">
      {blocks.map((b) => (
        <i
          key={b.id}
          data-side={b.side}
          data-dim={dimAfter != null && b.from >= dimAfter ? "" : undefined}
          data-active={active?.id === b.id ? "" : undefined}
          style={{ left: percent(b.from), width: percent(b.amount) }}
        />
      ))}
      {ghostTo && ghostTo > end ? (
        <i
          className="lab-lane-ghost"
          style={{ left: percent(end), width: percent(ghostTo - end) }}
        />
      ) : null}
    </div>
  );
};

export const Strip = ({
  blocks,
  before,
  beforeToDate,
  goal,
  paceTo,
  words,
  split,
}: {
  blocks: Block[];
  /** The whole period before. */
  before: Block[];
  /** What it had sold by this point. */
  beforeToDate: number;
  goal?: number | null;
  paceTo?: number | null;
  words: { phrase: string; last: string };
  /** Says which colour is which side of the shop. */
  split?: boolean;
}) => {
  const navigate = useNavigate();
  const [ref, inView] = useInView<HTMLDivElement>();
  const lanes = useMemo(
    () => ({ now: layLane(blocks), before: layLane(before) }),
    [blocks, before],
  );
  const total = totalOf(blocks);
  const totalBefore = totalOf(before);
  const max = Math.max(1, goal ?? 0, paceTo ?? 0, total, totalBefore) * 1.015;
  const { active, bind } = useScrub(blocks.length, (x) => {
    const dollars = x * max;
    const i = lanes.now.findIndex(
      (b) => dollars >= b.from && dollars < b.from + b.amount,
    );
    return i < 0 ? null : i;
  });
  const picked = active == null ? null : lanes.now[active];
  const sides = split
    ? (["boutique", "parts", "other"] as const).filter((side) =>
        [...blocks, ...before].some((b) => b.side === side),
      )
    : [];
  const share = (value: number): CSSProperties => ({
    left: `${(value / max) * 100}%`,
  });
  const describe = (b: LaidBlock) =>
    `${dayText(b.at)}, ${money(b.amount)}${split ? `, ${SIDE_NAMES[b.side]}` : ""}`;

  return (
    <div className="lab-strip" ref={ref} data-in={inView ? "" : undefined}>
      <div className="lab-strip-head">
        <p aria-live="polite">
          {picked ? (
            <>
              <b>{money(picked.amount)}</b> on {dayText(picked.at)}{" "}
              <Link to={`/orders/${picked.id}/show`}>Open order</Link>
            </>
          ) : blocks.length ? (
            "Each block is one order, as long as what it brought in."
          ) : (
            `No sales ${words.phrase} yet.`
          )}
        </p>
        {sides.length > 1 ? (
          <ul className="lab-key">
            {sides.map((side) => (
              <li key={side}>
                <i data-side={side} />
                {SIDE_NAMES[side]}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div
        className={cn("lab-strip-track", goal ? "has-goal" : null)}
        style={{ "--goal": `${((goal ?? 0) / max) * 100}%` } as CSSProperties}
      >
        <div
          className="lab-strip-hit"
          role="slider"
          tabIndex={blocks.length ? 0 : -1}
          aria-label={`Orders ${words.phrase}, oldest to newest`}
          aria-valuemin={0}
          aria-valuemax={Math.max(0, blocks.length - 1)}
          aria-valuenow={active ?? Math.max(0, blocks.length - 1)}
          aria-valuetext={
            picked
              ? describe(picked)
              : `${blocks.length} orders, ${money(total)}`
          }
          {...bind}
          onClick={(event) => {
            // A tap only picks the block: the link above it opens the order
            const { pointerType } =
              event.nativeEvent as globalThis.PointerEvent;
            if (picked && pointerType === "mouse")
              navigate(`/orders/${picked.id}/show`);
          }}
        >
          <Lane blocks={lanes.now} max={max} active={picked} ghostTo={paceTo} />
        </div>
        <Lane blocks={lanes.before} max={max} dimAfter={beforeToDate} />
        {goal ? (
          <span
            className="lab-strip-goal"
            data-flip={goal / max > 0.6 ? "" : undefined}
          >
            Goal {money(goal)}
          </span>
        ) : null}
      </div>
      <div className="lab-axis" aria-hidden="true">
        {axisSteps(max).map((step) => (
          <span key={step} style={share(step)}>
            {shortMoney(step)}
          </span>
        ))}
      </div>
      <p className="lab-strip-last">
        Lower lane: <b>{money(totalBefore)}</b> in all of {words.last},{" "}
        <b>{money(beforeToDate)}</b> of it by this point.
      </p>
    </div>
  );
};
