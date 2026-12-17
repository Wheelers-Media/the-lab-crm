// The Pulse: every shop day as one beat. The Boutique pushes up, The
// Performance Shop pushes down, on one dollar scale, so a busy week in the
// bay and a quiet one in the store show as a lopsided wave.
import { useMemo } from "react";
import { useIsMobile } from "@/hooks/use-mobile";

import { money } from "../operations/format";
import { formatShopDay } from "../operations/shopTime";
import { useInView } from "../operations/useInView";
import { type Block, type PulseDay, pulseDays } from "./blocks";
import { dayText, plural } from "./siteFormat";
import { useScrub } from "./useScrub";

const DAYS = 84;
const DAYS_ON_A_PHONE = 42;

const total = (d: PulseDay) => d.boutique + d.parts + d.other;

export const Pulse = ({
  blocks,
  now,
  both,
}: {
  blocks: Block[];
  now: Date;
  /** Both sides of the shop, up and down; otherwise everything goes up. */
  both?: boolean;
}) => {
  const isMobile = useIsMobile();
  const count = isMobile ? DAYS_ON_A_PHONE : DAYS;
  const days = useMemo(
    () => pulseDays(blocks, now, count),
    [blocks, now, count],
  );
  const [ref, inView] = useInView<HTMLDivElement>();
  const { active, bind } = useScrub(days.length, (x) =>
    Math.min(days.length - 1, Math.max(0, Math.floor(x * days.length))),
  );
  const up = (d: PulseDay) => (both ? d.boutique : total(d));
  const down = (d: PulseDay) => (both ? d.parts + d.other : 0);
  const highest = Math.max(1, ...days.map(up));
  const lowest = both ? Math.max(highest * 0.12, ...days.map(down)) : 0;
  const scale = highest + lowest;
  const best = days.reduce((a, b) => (total(b) > total(a) ? b : a), days[0]);
  const shown = active == null ? best : days[active];
  const quiet = total(best) === 0;
  const percent = (value: number) => `${(value / scale) * 100}%`;

  return (
    <section className="lab-block">
      <div className="lab-block-head">
        <h2>Day by day</h2>
        <p className="lab-read" aria-live="polite">
          {quiet ? (
            `No sales in the last ${count / 7} weeks.`
          ) : (
            <>
              <b>{money(total(shown))}</b>
              <span>
                {active == null ? "Best day: " : ""}
                {formatShopDay(shown.key, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
                , {plural(shown.orders, "order")}
                {both
                  ? `. ${money(shown.boutique)} Boutique, ${money(shown.parts)} parts`
                  : ""}
              </span>
            </>
          )}
        </p>
      </div>
      <div
        className="lab-pulse"
        data-in={inView ? "" : undefined}
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label={`Sales each day, last ${count / 7} weeks`}
        aria-valuemin={0}
        aria-valuemax={days.length - 1}
        aria-valuenow={active ?? days.length - 1}
        aria-valuetext={`${dayText(shown.key)}, ${money(total(shown))}`}
        {...bind}
      >
        {days.map((d, i) => (
          <span key={d.key} data-active={active === i ? "" : undefined}>
            <i
              data-side={both ? "boutique" : d.parts > 0 ? "parts" : "boutique"}
              className="up"
              style={{ bottom: percent(lowest), height: percent(up(d)) }}
            />
            {both ? (
              <>
                <i
                  data-side="parts"
                  className="down"
                  style={{ top: percent(highest), height: percent(d.parts) }}
                />
                <i
                  data-side="other"
                  className="down"
                  style={{
                    top: percent(highest + d.parts),
                    height: percent(d.other),
                  }}
                />
              </>
            ) : null}
          </span>
        ))}
        <hr style={{ top: percent(highest) }} />
        {both ? (
          <>
            <em style={{ bottom: `calc(${percent(lowest)} + 8px)` }}>
              The Boutique
            </em>
            <em style={{ top: `calc(${percent(highest)} + 8px)` }}>
              The Performance Shop
            </em>
          </>
        ) : null}
      </div>
      <div className="lab-axis" aria-hidden="true">
        {days.map((d, i) =>
          i % 14 === 0 ? (
            <span key={d.key} style={{ left: `${(i / days.length) * 100}%` }}>
              {dayText(d.key)}
            </span>
          ) : null,
        )}
      </div>
    </section>
  );
};
