// Where the money comes from: one line per service. The thin split at the top
// is the whole shop; each row is a service's run over recent periods, with
// its figure, its share of the split and how it moved.
import { familyOf } from "./serviceColors";
import { ArrowDown, ArrowUp } from "lucide-react";
import { type CSSProperties, useMemo, useState } from "react";
import { Link } from "react-router";

import { money } from "../operations/format";
import { useInView } from "../operations/useInView";
import { Counter } from "./Counter";
import { linePath, moneyLines } from "./moneyLines";
import type { SiteService } from "./services";
import type { SiteData } from "./useSiteData";

const Change = ({ value }: { value: number | null }) => {
  if (value == null || value === 0) return <span className="lab-ml-c">-</span>;
  const Arrow = value > 0 ? ArrowUp : ArrowDown;
  return (
    <span className="lab-ml-c" data-up={value > 0 ? "" : undefined}>
      <Arrow aria-hidden="true" />
      {Math.abs(value)}%
    </span>
  );
};

export const MoneyLines = ({
  title,
  services,
  data,
}: {
  title: string;
  services: SiteService[];
  data: SiteData;
}) => {
  const [ref, inView] = useInView<HTMLDivElement>();
  const [hot, setHot] = useState<string | null>(null);
  const lines = useMemo(
    () => moneyLines(services, data),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [services, data.sales, data.buckets, data.previous],
  );
  const total = lines.reduce((s, l) => s + l.amount, 0);
  const max = Math.max(1, ...lines.flatMap((l) => l.points));
  const soon = services.filter((s) => s.soon);
  let from = 0;

  return (
    <section className="lab-block">
      <div className="lab-block-head">
        <h2>{title}</h2>
        <p className="lab-read">
          <span>
            Each line is a service, {data.period.each} by {data.period.each}, on
            one scale.
          </span>
        </p>
      </div>
      <div
        className="lab-ml"
        ref={ref}
        data-in={inView ? "" : undefined}
        onPointerLeave={() => setHot(null)}
      >
        <div className="lab-ml-split" aria-hidden="true">
          {lines.map((l) => {
            const style: CSSProperties = {
              left: `${(from / Math.max(1, total)) * 100}%`,
              width: `${(l.amount / Math.max(1, total)) * 100}%`,
            };
            from += l.amount;
            return l.amount ? (
              <i
                key={l.service.id}
                data-side={l.side}
                data-svc={familyOf(l.service.id) ?? "none"}
                data-hot={hot === l.service.id ? "" : undefined}
                data-dim={hot && hot !== l.service.id ? "" : undefined}
                style={style}
              />
            ) : null;
          })}
        </div>
        <div className="lab-ml-head" aria-hidden="true">
          <span>Service</span>
          <span>
            Last {lines[0]?.points.length ?? 0} {data.period.each}s
          </span>
          <span>{data.period.phrase}</span>
          <span>Share</span>
          <span>Change</span>
        </div>
        <ol>
          {lines.map((l) => {
            const quiet = !l.amount;
            const path = linePath(l.points, max);
            return (
              <li
                key={l.service.id}
                data-quiet={quiet ? "" : undefined}
                data-dim={hot && hot !== l.service.id ? "" : undefined}
                onPointerEnter={() => setHot(l.service.id)}
              >
                <Link
                  to={l.service.path}
                  onFocus={() => setHot(l.service.id)}
                  aria-label={`${l.service.name}: ${money(l.amount)}, ${l.share}% of sales`}
                >
                  <span className="lab-ml-name">
                    <i
                      data-side={l.side}
                      data-svc={familyOf(l.service.id) ?? "none"}
                    />
                    {l.service.name}
                  </span>
                  <svg
                    className="lab-ml-line"
                    viewBox="0 0 100 32"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    data-side={l.side}
                    data-svc={familyOf(l.service.id) ?? "none"}
                  >
                    <path className="lab-ml-floor" d="M0 30.5 L100 30.5" />
                    <path
                      className="lab-ml-run"
                      d={path}
                      pathLength={1}
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                  <b className="lab-ml-n">
                    <Counter text={money(l.amount)} />
                  </b>
                  <span className="lab-ml-s">{l.share}%</span>
                  <Change value={l.change} />
                </Link>
              </li>
            );
          })}
        </ol>
        {soon.length ? (
          <p className="lab-ml-soon">
            Coming soon: {soon.map((s) => s.name).join(", ")}
          </p>
        ) : null}
      </div>
    </section>
  );
};
