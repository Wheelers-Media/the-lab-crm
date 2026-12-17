import { TrendChart } from "../numbers/TrendChart";
import { SectionCard } from "../numbers/widgets";
import { money } from "../operations/format";
import { LoadError } from "../operations/LoadError";
import { KpiTile } from "../operations/OperationsWidgets";
import { changeOf } from "../operations/trendsModel";
import { FigurePage } from "./FigurePage";
import { PageBand } from "./PageBand";
import { RankBars } from "./RankBars";
import { OrderRows } from "./RecordRows";
import { ServiceGrid } from "./ServiceGrid";
import { BOUTIQUE, PARTS } from "./services";
import { topSellers } from "./serviceModel";
import { plural } from "./siteFormat";
import { trendPoints, useSiteData } from "./useSiteData";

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
  const ids = services.map((s) => s.id);
  const now = data.figures(ids);
  const before = data.figures(ids, data.previous);
  const orderIds = new Set(
    data.sales.filter((s) => ids.includes(s.service)).map((s) => s.orderId),
  );
  const best = services
    .map((s) => ({ service: s, amount: data.figures([s.id]).amount }))
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const show = (text: string) => (data.isPending ? "—" : text);
  return (
    <FigurePage
      top={<PageBand title={title} photo={photo} services={services} />}
    >
      {data.error ? (
        <LoadError onRetry={data.retry} />
      ) : (
        <>
          <div className="lab-kpis">
            <KpiTile
              label="Sales"
              value={show(money(now.amount))}
              trend={changeOf(now.amount, before.amount)}
              detail={`${money(before.amount)} ${data.period.before}`}
              to="/numbers"
            />
            <KpiTile
              label="Orders"
              value={show(String(now.orders))}
              detail={`${before.orders} ${data.period.before}`}
              to="/orders"
            />
            <KpiTile
              label="Average order"
              value={show(now.average == null ? "-" : money(now.average))}
              detail="Spent on this work"
            />
            <KpiTile
              label="Best seller"
              value={show(best[0]?.service.name ?? "-")}
              detail={best[0] ? money(best[0].amount) : "Nothing sold yet"}
              to={best[0]?.service.path}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2 [&>*]:h-full">
              <SectionCard title={`Sales by ${data.period.each}`}>
                <TrendChart
                  points={trendPoints(data, ids)}
                  isMoney
                  label={`${title} sales by ${data.period.each}`}
                />
              </SectionCard>
            </div>
            <SectionCard title="Where it comes from">
              <RankBars
                empty={`Nothing sold ${data.period.phrase} yet.`}
                rows={best.map(({ service, amount }) => ({
                  key: service.id,
                  label: service.name,
                  value: amount,
                  figure: `${money(amount)} · ${Math.round((amount / now.amount) * 100)}%`,
                  to: service.path,
                }))}
              />
            </SectionCard>
          </div>
          <ServiceGrid
            title="Every service"
            to="/numbers"
            services={services}
            data={data}
          />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <OrderRows
              title="Latest orders"
              empty="No orders yet."
              isPending={data.isPending}
              orders={data.orders.filter((o) => orderIds.has(o.id)).reverse()}
            />
            <SectionCard title={`Top sellers ${data.period.phrase}`}>
              <RankBars
                empty={`Nothing sold ${data.period.phrase} yet.`}
                rows={topSellers(data.sales, ids, data.current).map((s) => ({
                  key: s.name,
                  label: s.name,
                  value: s.amount,
                  figure: `${money(s.amount)} · ${plural(s.units, "sold", "sold")}`,
                }))}
              />
            </SectionCard>
          </div>
        </>
      )}
    </FigurePage>
  );
};
