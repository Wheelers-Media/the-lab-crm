import { useMemo } from "react";
import { Link } from "react-router";

import { searchGroups, type SearchQueryRow } from "../numbers/searchModel";
import { useAllRecords } from "../numbers/useAllRecords";
import { addDays, shopDayKey, startOfShopDay } from "../operations/shopTime";
import { plural } from "./siteFormat";
import type { SiteService } from "./services";

const DAYS = 28;
const SHOWN = 6;

/** What people typed into Google to find this service, last four weeks. */
export const SearchInterest = ({ service }: { service: SiteService }) => {
  const range = useMemo(() => {
    const end = new Date();
    const start = startOfShopDay(addDays(shopDayKey(end), -DAYS));
    return { start, end };
  }, []);
  const { data, isPending, error } = useAllRecords<SearchQueryRow>(
    "search_console_queries",
    {
      filter: { "day@gte": shopDayKey(range.start) },
      sort: { field: "day", order: "ASC" },
    },
  );
  const rows = useMemo(
    () =>
      searchGroups(data ?? [], range, (r) => r.query).filter((g) =>
        service.searches.test(g.label),
      ),
    [data, range, service.searches],
  );
  const clicks = rows.reduce((s, r) => s + r.clicks, 0);
  const shown = rows.reduce((s, r) => s + r.impressions, 0);

  return (
    <section className="wrap proof pb-16" aria-labelledby="search-h">
      <h2 id="search-h" className="display bay-title">
        What people search.
      </h2>
      <p className="lede">
        {error
          ? "Google's search figures could not be loaded."
          : isPending
            ? "Loading Google's figures."
            : rows.length
              ? `Over the last four weeks the website showed ${plural(shown, "time")} for ${service.noun} on Google and got ${plural(clicks, "click")}.`
              : `No Google searches for ${service.noun} in the last four weeks.`}
      </p>
      {rows.length ? (
        <ul className="est-lines mt-6">
          {rows.slice(0, SHOWN).map((row) => (
            <li key={row.label}>
              <span>{row.label}</span>
              <b className="lab-num">
                {plural(row.clicks, "click")} · shown {row.impressions}
              </b>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="btns mt-6">
        <Link className="btn btn-ghost" to="/numbers">
          All search figures
        </Link>
      </div>
    </section>
  );
};
