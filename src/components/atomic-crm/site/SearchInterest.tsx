import { useMemo } from "react";

import { searchGroups, type SearchQueryRow } from "../numbers/searchModel";
import { useAllRecords } from "../numbers/useAllRecords";
import { SectionCard } from "../numbers/widgets";
import { addDays, shopDayKey, startOfShopDay } from "../operations/shopTime";
import { RankBars } from "./RankBars";
import { plural } from "./siteFormat";
import { SERVICES, type SiteService } from "./services";
import { searchPageOf } from "./serviceRules";
import type { ServiceId } from "./serviceModel";

const SEARCHES = Object.fromEntries(
  SERVICES.map((s) => [s.id, s.searches]),
) as Record<ServiceId, RegExp>;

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
      searchGroups(data ?? [], range, (r) => r.query)
        .filter((g) => searchPageOf(g.label, SEARCHES) === service.id)
        .sort((a, b) => b.impressions - a.impressions),
    [data, range, service.id],
  );
  return (
    <SectionCard
      title="Searched on Google"
      hint="Times the website showed for each search, last four weeks."
    >
      <RankBars
        empty={
          error
            ? "Google's search figures could not be loaded."
            : isPending
              ? "Loading."
              : `No searches for ${service.noun} in the last four weeks.`
        }
        rows={rows.slice(0, SHOWN).map((row) => ({
          key: row.label,
          label: row.label,
          value: row.impressions,
          figure: row.impressions.toLocaleString("en-CA"),
          note: plural(row.clicks, "click"),
        }))}
      />
    </SectionCard>
  );
};
