import { useStore } from "ra-core";
import { useMemo } from "react";

import {
  type DateRange,
  type Period,
  previousPeriodRange,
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

/** Sits where the website's CAD / USD switch does. */
export const PERIODS: Array<{
  value: Period;
  label: string;
  phrase: string;
  before: string;
}> = [
  {
    value: "today",
    label: "Today",
    phrase: "today",
    before: "yesterday at this time",
  },
  {
    value: "week",
    label: "Week",
    phrase: "this week",
    before: "last week at this point",
  },
  {
    value: "month",
    label: "Month",
    phrase: "this month",
    before: "last month at this point",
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
