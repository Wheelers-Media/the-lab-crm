import { useMemo } from "react";

import { useAllRecords } from "../numbers/useAllRecords";
import { periodRange } from "../operations/shopTime";
import { trendsStart } from "../operations/trendsModel";
import type { Order } from "../types";
import { serviceFigures, serviceSales, type ServiceId } from "./serviceModel";
import { useSitePeriod } from "./useSiteData";

/**
 * Sales per service for the menus. Asks for the same orders as the pages do,
 * so the two share one download, and only once a menu has been opened.
 */
export const useServiceMenuFigures = (enabled: boolean) => {
  const { period } = useSitePeriod();
  const now = useMemo(() => new Date(), []);
  const { data } = useAllRecords<Order>("orders", {
    filter: {
      "ordered_at@gte": trendsStart(period.value, now).toISOString(),
    },
    sort: { field: "ordered_at", order: "ASC" },
    enabled,
  });
  const sales = useMemo(() => serviceSales(data ?? []), [data]);
  const range = useMemo(
    () => periodRange(period.value, now),
    [period.value, now],
  );
  return {
    period,
    totalOf: (ids: ServiceId[]): number | null =>
      data ? serviceFigures(sales, ids, range).amount : null,
    amountOf: (id: ServiceId): number | null =>
      data ? serviceFigures(sales, [id], range).amount : null,
  };
};
