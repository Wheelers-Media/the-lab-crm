import { type ReactNode, useMemo } from "react";

import { project } from "../operations/forecast";
import { money } from "../operations/format";
import { paceSentence, shortMoney } from "../operations/forecast";
import { periodRange } from "../operations/shopTime";
import { type Block, blocksIn, totalOf } from "./blocks";
import { PeriodToggle } from "./FigurePage";
import { photoUrl } from "./services";
import { changePhrase } from "./siteFormat";
import { Counter } from "./Counter";
import { Movement } from "./Movement";
import { Strip } from "./Strip";
import type { SiteData } from "./useSiteData";

const WEEK_MS = 7 * 86_400_000;
const ENDS_AT = { week: "the end of the week", month: "month end" };

const sentence = (text: string | null): string =>
  text ? `${text[0].toUpperCase()}${text.slice(1)}.` : "";

/**
 * The top of every page of figures: what came in, as big as it goes, then
 * the orders that made it up.
 */
export const Headline = ({
  title,
  photo,
  data,
  blocks,
  goal,
  split,
  children,
}: {
  title: string;
  photo?: string;
  data: SiteData;
  blocks: Block[];
  goal?: number | null;
  split?: boolean;
  /** A last line, beside the pace. */
  children?: ReactNode;
}) => {
  const { period, current, previous, buckets, shop, isPending } = data;
  const now = useMemo(() => blocksIn(blocks, current), [blocks, current]);
  const before = useMemo(
    () => blocksIn(blocks, buckets[buckets.length - 2]),
    [blocks, buckets],
  );
  const total = totalOf(now);
  const beforeToDate = totalOf(blocksIn(blocks, previous));
  const pace = useMemo(() => {
    if (period.value === "today" || !total) return null;
    const recent = totalOf(
      blocksIn(now, {
        start: new Date(shop.now.getTime() - WEEK_MS),
        end: shop.now,
      }),
    );
    return project(
      total,
      recent,
      periodRange(period.value, shop.now),
      shop.now,
    );
  }, [period.value, now, total, shop.now]);

  return (
    <section
      className="lab-headline"
      data-photo={photo ? "" : undefined}
      style={photo ? { backgroundImage: `url(${photoUrl(photo)})` } : undefined}
    >
      <div className="lab-headline-in">
        <div className="lab-headline-top">
          <h1>{title}</h1>
          <PeriodToggle />
        </div>
        <p className="lab-headline-n">
          {isPending ? "..." : <Counter text={money(total)} />}
        </p>
        {isPending ? null : <Movement now={total} before={beforeToDate} />}
        <p className="lab-headline-s">
          {isPending ? (
            "Adding up the orders."
          ) : (
            <>
              {sentence(changePhrase(total, beforeToDate, period.before))}{" "}
              {goal
                ? total >= goal
                  ? `${money(total - goal)} past the goal. `
                  : `${money(goal - total)} to go to the goal. `
                : null}
              {pace && period.value !== "today"
                ? sentence(
                    paceSentence(pace, shortMoney, ENDS_AT[period.value]),
                  )
                : null}{" "}
              {children}
            </>
          )}
        </p>
        {isPending ? (
          <div className="lab-strip-wait" aria-hidden="true" />
        ) : (
          <Strip
            blocks={now}
            before={before}
            beforeToDate={beforeToDate}
            goal={goal}
            paceTo={pace && pace.confidence !== "early" ? pace.projected : null}
            words={period}
            split={split}
          />
        )}
      </div>
    </section>
  );
};
