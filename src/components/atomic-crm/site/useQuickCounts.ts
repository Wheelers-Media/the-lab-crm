import { useGetList } from "ra-core";
import { useMemo } from "react";

import { ATTENTION_WINDOW_DAYS } from "../operations/attentionModel";
import { addDays, shopDayKey, startOfShopDay } from "../operations/shopTime";
import type { CountKey } from "./siteNav";

const ONE = { page: 1, perPage: 1 };
const FRESH = { staleTime: 60_000 };
/** Carts left behind this recently, as on Home's attention list. */
const CART_DAYS = 14;

/** How many are waiting behind each most-used page, for its badge. */
export const useQuickCounts = (): Record<CountKey, number | undefined> => {
  const today = shopDayKey(new Date());
  const { start, end, oldest, cartsSince } = useMemo(
    () => ({
      start: startOfShopDay(today).toISOString(),
      end: startOfShopDay(addDays(today, 1)).toISOString(),
      oldest: startOfShopDay(
        addDays(today, -ATTENTION_WINDOW_DAYS),
      ).toISOString(),
      cartsSince: startOfShopDay(addDays(today, -CART_DAYS)).toISOString(),
    }),
    [today],
  );
  const newest = (field: string) => ({ field, order: "DESC" as const });
  const orders = useGetList(
    "orders",
    {
      pagination: ONE,
      sort: newest("ordered_at"),
      filter: {
        "ordered_at@gte": start,
        "cancelled_at@is": null,
        is_deposit: false,
      },
    },
    FRESH,
  );
  const bookings = useGetList(
    "appointments",
    {
      pagination: ONE,
      sort: newest("start_at"),
      filter: {
        "start_at@gte": start,
        "start_at@lt": end,
        "status@in": "(booked,completed)",
      },
    },
    FRESH,
  );
  const intake = useGetList(
    "deals",
    {
      pagination: ONE,
      sort: newest("created_at"),
      filter: { stage: "intake", "archived_at@is": null },
    },
    FRESH,
  );
  const tasks = useGetList(
    "tasks",
    {
      pagination: ONE,
      sort: newest("due_date"),
      // Older than that is backlog, as on the attention list
      filter: {
        "done_date@is": null,
        "due_date@lt": end,
        "due_date@gte": oldest,
      },
    },
    FRESH,
  );
  const carts = useGetList(
    "shopify_checkouts",
    {
      pagination: ONE,
      sort: newest("checkout_updated_at"),
      filter: {
        "completed_at@is": null,
        "checkout_updated_at@gte": cartsSince,
      },
    },
    FRESH,
  );
  return {
    orders: orders.total,
    bookings: bookings.total,
    intake: intake.total,
    tasks: tasks.total,
    carts: carts.total,
  };
};
