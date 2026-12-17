// Orders and jobs as tight rows: who, what, how much, where it stands.
import { useGetList } from "ra-core";
import { Link } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";

import { SectionCard } from "../numbers/widgets";
import { useCustomerNames } from "../numbers/useNumbersData";
import { contactName, money } from "../operations/format";
import { formatShopDay, shopDayKey } from "../operations/shopTime";
import { useConfigurationContext } from "../root/ConfigurationContext";
import {
  formatMoney,
  orderNet,
  orderStatusLabel,
  summarizeLines,
} from "../shop/shopFormat";
import type { Deal, Order } from "../types";

const SHOWN = 6;

const day = (iso: string) => {
  const key = shopDayKey(iso);
  const isThisYear = key.slice(0, 4) === shopDayKey(new Date()).slice(0, 4);
  return formatShopDay(key, {
    month: "short",
    day: "numeric",
    ...(isThisYear ? {} : { year: "numeric" }),
  });
};

const Row = ({
  to,
  title,
  detail,
  figure,
  status,
}: {
  to: string;
  title: string;
  detail: string;
  figure: string;
  status: string;
}) => (
  <li>
    <Link
      to={to}
      className="-mx-2 flex min-h-12 items-center gap-3 rounded-md px-2 py-2 hover:bg-muted"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {detail}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="lab-num block text-sm font-semibold">{figure}</span>
        <span className="block text-xs text-muted-foreground">{status}</span>
      </span>
    </Link>
  </li>
);

const All = ({ to, label }: { to: string; label: string }) => (
  <Link
    to={to}
    className="inline-flex min-h-11 shrink-0 items-center text-sm text-[var(--lab-blue-text)] hover:underline"
  >
    {label}
  </Link>
);

const Waiting = () => (
  <div className="flex flex-col gap-2" aria-busy="true">
    {Array.from({ length: 4 }, (_, i) => (
      <Skeleton key={i} className="h-11 w-full" />
    ))}
  </div>
);

const Empty = ({ children }: { children: string }) => (
  <p className="py-2 text-sm text-muted-foreground">{children}</p>
);

export const OrderRows = ({
  orders,
  title,
  empty,
  isPending,
}: {
  orders: Order[];
  title: string;
  empty: string;
  isPending?: boolean;
}) => {
  const shown = orders.slice(0, SHOWN);
  const names = useCustomerNames(
    shown.flatMap((o) => (o.contact_id == null ? [] : [o.contact_id])),
  );
  return (
    <SectionCard
      title={title}
      actions={<All to="/orders" label="All orders" />}
    >
      {isPending ? (
        <Waiting />
      ) : shown.length ? (
        <ul className="divide-y divide-border">
          {shown.map((o) => {
            const number = `#${o.order_number.replace(/^#/, "")}`;
            const who =
              o.contact_id == null ? "" : contactName(names.get(o.contact_id));
            return (
              <Row
                key={o.id}
                to={`/orders/${o.id}/show`}
                title={who ? `${number} ${who}` : number}
                detail={`${day(o.ordered_at)} · ${summarizeLines(o.line_items, 1)}`}
                figure={formatMoney(orderNet(o), o.currency)}
                status={orderStatusLabel(o)}
              />
            );
          })}
        </ul>
      ) : (
        <Empty>{empty}</Empty>
      )}
    </SectionCard>
  );
};

export const JobRows = ({
  jobs,
  title,
  empty,
  isPending,
}: {
  jobs: Deal[];
  title: string;
  empty: string;
  isPending?: boolean;
}) => {
  const { dealStages } = useConfigurationContext();
  const shown = jobs.slice(0, SHOWN);
  const names = useCustomerNames(
    shown.flatMap((d) => d.contact_ids?.slice(0, 1) ?? []),
  );
  return (
    <SectionCard title={title} actions={<All to="/deals" label="Jobs board" />}>
      {isPending ? (
        <Waiting />
      ) : shown.length ? (
        <ul className="divide-y divide-border">
          {shown.map((job) => {
            const who = contactName(names.get(job.contact_ids?.[0]));
            return (
              <Row
                key={job.id}
                to={`/deals/${job.id}/show`}
                title={who || job.name}
                detail={`${day(job.created_at)} · ${job.name}`}
                figure={job.amount ? money(job.amount) : "No price"}
                status={
                  dealStages.find((s) => s.value === job.stage)?.label ??
                  job.stage
                }
              />
            );
          })}
        </ul>
      ) : (
        <Empty>{empty}</Empty>
      )}
    </SectionCard>
  );
};

/** The newest orders, whatever the period, so "where is that order" is here. */
export const LatestOrders = () => {
  const {
    data = [],
    isPending,
    error,
  } = useGetList<Order>("orders", {
    pagination: { page: 1, perPage: SHOWN },
    sort: { field: "ordered_at", order: "DESC" },
  });
  return (
    <OrderRows
      title="Latest orders"
      orders={data}
      isPending={isPending}
      empty={error ? "Orders could not be loaded." : "No orders yet."}
    />
  );
};
