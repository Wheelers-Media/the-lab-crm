import { useStore } from "ra-core";
import { useMemo } from "react";

import {
  type DateRange,
  type Period,
  formatShopDay,
  previousPeriodRange,
  shopDayKey,
} from "../operations/shopTime";
import { periodBuckets } from "../operations/trendsModel";
import { useOperationsData } from "../operations/useOperationsData";
import { useTrendsData } from "../operations/useTrendsData";
import {
  type ServiceFigures,
  serviceFigures,
  type ServiceId,
  serviceSales,
} from "./serviceModel";

export const PERIODS: Array<{
  value: Period;
  label: string;
  phrase: string;
  before: string;
  /** "day", for "sales by day". */
  each: string;
}> = [
  {
    value: "today",
    label: "Today",
    phrase: "today",
    before: "yesterday at this time",
    each: "day",
  },
  {
    value: "week",
    label: "Week",
    phrase: "this week",
    before: "last week at this point",
    each: "week",
  },
  {
    value: "month",
    label: "Month",
    phrase: "this month",
    before: "last month at this point",
    each: "month",
  },
];

export const useSitePeriod = () => {
  const [value, setPeriod] = useStore<Period>("site.period", "month");
  const period = PERIODS.find((p) => p.value === value) ?? PERIODS[2];
  return { period, setPeriod };
};

/** Everything the website pages show, for the chosen period. */
export const useSiteData = () => {
  const { period } = useSitePeriod();
  const shop = useOperationsData(period.value);
  const history = useTrendsData(period.value, shop.now);
  const sales = useMemo(() => serviceSales(history.orders), [history.orders]);
  const { current, previous, buckets } = useMemo(() => {
    const ranges = periodBuckets(period.value, shop.now, 8);
    return {
      buckets: ranges,
      current: ranges[ranges.length - 1],
      previous: previousPeriodRange(period.value, shop.now),
    };
  }, [period.value, shop.now]);

  return {
    period,
    shop,
    /** Orders far enough back for the trends. */
    orders: history.orders,
    sales,
    current,
    previous,
    buckets,
    isPending: shop.isPending || history.isPending,
    error: shop.error ?? history.error,
    retry: () => {
      shop.retry();
      history.retry();
    },
    figures: (
      services: ServiceId[],
      range: DateRange = current,
    ): ServiceFigures => serviceFigures(sales, services, range),
  };
};

export type SiteData = ReturnType<typeof useSiteData>;

const bucketLabel = (start: Date, period: Period): string =>
  formatShopDay(
    shopDayKey(start),
    period === "month"
      ? { month: "short" }
      : { month: "short", day: "numeric" },
  );

/** Sales per day, week or month for the bar chart, each against the last. */
export const trendPoints = (data: SiteData, services: ServiceId[]) => {
  const amounts = data.buckets.map(
    (range) => data.figures(services, range).amount,
  );
  // The oldest period is only there to compare the next one with
  return data.buckets.slice(1).map((range, i) => ({
    key: shopDayKey(range.start),
    label: bucketLabel(range.start, data.period.value),
    value: amounts[i + 1],
    previous: amounts[i],
  }));
};
