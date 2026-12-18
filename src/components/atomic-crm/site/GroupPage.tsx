import { useMemo } from "react";

import { money } from "../operations/format";
import { shortMoney } from "../operations/forecast";
import { LoadError } from "../operations/LoadError";
import { serviceBlocks } from "./blocks";
import { FigurePage } from "./FigurePage";
import { Headline } from "./Headline";
import { MoneyLines } from "./MoneyLines";
import { NumberWall } from "./NumberWall";
import { Pulse } from "./Pulse";
import { RankBars } from "./RankBars";
import { OrderRows } from "./RecordRows";
import { BOUTIQUE, PARTS } from "./services";
import { topSellers } from "./serviceModel";
import { plural } from "./siteFormat";
import { Towers } from "./Towers";
import { salesByPeriod, useSiteData } from "./useSiteData";

const GROUPS = {
  boutique: {
    services: BOUTIQUE,
    title: "The Boutique",
    photo: "boutique-coatings.jpg",
  },
  parts: {
    services: PARTS,
    title: "The Performance Shop",
    photo: "exhuast-systems.jpg",
  },
};

/** The Boutique or The Performance Shop as a whole. */
export const GroupPage = ({ group }: { group: "boutique" | "parts" }) => {
  const data = useSiteData();
  const { services, title, photo } = GROUPS[group];
  const { period, isPending } = data;
  const ids = services.map((s) => s.id);
  const now = data.figures(ids);
  const before = data.figures(ids, data.previous);
  const blocks = useMemo(
    () =>
      serviceBlocks(
        data.sales,
        GROUPS[group].services.map((s) => s.id),
      ),
    [data.sales, group],
  );
  const orderIds = new Set(blocks.map((b) => b.id));
  const shopTotal = blocks.length
    ? now.amount /
      Math.max(1, data.figures([...BOUTIQUE, ...PARTS].map((s) => s.id)).amount)
    : 0;
  return (
    <FigurePage
      top={
        data.error ? null : (
          <>
            <Headline title={title} photo={photo} data={data} blocks={blocks} />
            <NumberWall
              label={title}
              numbers={[
                {
                  label: "Orders",
                  value: isPending ? undefined : now.orders,
                  note: `${before.orders} ${period.before}`,
                  to: "/orders",
                },
                {
                  label: "Average order",
                  value: isPending
                    ? undefined
                    : now.average == null
                      ? "None"
                      : money(now.average),
                  note: plural(now.units, "item sold", "items sold"),
                },
                {
                  label: "Share of the shop",
                  value: isPending
                    ? undefined
                    : `${Math.round(shopTotal * 100)}%`,
                  note: `of sales ${period.phrase}`,
                  to: "/numbers",
                },
              ]}
            />
          </>
        )
      }
    >
      {data.error ? (
        <LoadError onRetry={data.retry} />
      ) : (
        <>
          <MoneyLines title="Every service" services={services} data={data} />
          <div className="lab-pair">
            <section className="lab-block">
              <div className="lab-block-head">
                <h2>Top sellers {period.phrase}</h2>
              </div>
              <RankBars
                empty={
                  isPending
                    ? "Adding up the orders."
                    : `Nothing sold ${period.phrase} yet.`
                }
                rows={topSellers(data.sales, ids, data.current).map((s) => ({
                  key: s.name,
                  label: s.name,
                  value: s.amount,
                  figure: money(s.amount),
                  note: `${s.units} sold`,
                }))}
              />
            </section>
            <Towers
              title={`${period.each[0].toUpperCase()}${period.each.slice(1)} by ${period.each}`}
              towers={salesByPeriod(data, blocks)}
              format={money}
              short={shortMoney}
              side={group}
              isRunning
            />
          </div>
          <Pulse blocks={blocks} now={data.shop.now} />
          <OrderRows
            title="Latest orders"
            empty="No orders yet."
            isPending={isPending}
            orders={data.orders.filter((o) => orderIds.has(o.id)).reverse()}
          />
        </>
      )}
    </FigurePage>
  );
};
