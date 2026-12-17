import { Link } from "react-router";

import { money } from "../operations/format";
import { changeOf } from "../operations/trendsModel";
import { plural } from "./siteFormat";
import type { SiteService } from "./services";
import type { SiteData } from "./useSiteData";

const Change = ({ value }: { value: number | null }) =>
  value == null || Math.round(value) === 0 ? null : (
    <span
      className="lab-num text-xs font-semibold"
      style={{ color: value > 0 ? "var(--lab-pos)" : "var(--lab-neg)" }}
    >
      {value > 0 ? "▲" : "▼"} {Math.abs(Math.round(value))}%
    </span>
  );

/** Every service as one cell: what it took, how that compares, how many. */
export const ServiceGrid = ({
  title,
  to,
  services,
  data,
}: {
  title: string;
  to: string;
  services: SiteService[];
  data: SiteData;
}) => {
  const total = data.figures(services.map((s) => s.id)).amount;
  return (
    <section className="lab-grid" aria-label={title}>
      <Link to={to} className="lab-grid-head">
        <h2>{title}</h2>
        <span className="lab-num">
          {data.isPending ? "—" : money(total)} {data.period.phrase}
        </span>
      </Link>
      <div className="lab-grid-cells">
        {services.map(({ id, path, name, soon }) => {
          const now = data.figures([id]);
          const before = data.figures([id], data.previous);
          return (
            <Link key={id} to={path} className="lab-cell">
              <span className="lab-cell-name">{name}</span>
              {soon ? (
                <span className="text-sm text-muted-foreground">
                  Coming soon
                </span>
              ) : (
                <>
                  <span className="lab-cell-n">
                    {data.isPending ? "—" : money(now.amount)}
                  </span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    {plural(now.orders, "order")}
                    <Change value={changeOf(now.amount, before.amount)} />
                  </span>
                </>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
};
