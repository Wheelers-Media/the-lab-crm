import { blocksIn, serviceBlocks, sideOfService, totalOf } from "./blocks";
import type { SiteService } from "./services";
import type { SiteData } from "./useSiteData";

export interface MoneyLine {
  service: SiteService;
  side: "boutique" | "parts";
  amount: number;
  /** Whole percent of what these services brought in. */
  share: number;
  /** Against the same point last period: whole percent, null with no base. */
  change: number | null;
  /** Sales per period, oldest first; the last one is still running. */
  points: number[];
}

/** One line per service: its figure, share, change and recent run. */
export const moneyLines = (
  services: SiteService[],
  data: Pick<SiteData, "sales" | "buckets" | "figures" | "previous">,
): MoneyLine[] => {
  const rows = services
    .filter((s) => !s.soon)
    .map((service) => {
      const blocks = serviceBlocks(data.sales, [service.id]);
      const amount = data.figures([service.id]).amount;
      const before = data.figures([service.id], data.previous).amount;
      return {
        service,
        side: sideOfService(service.id) === "parts" ? "parts" : "boutique",
        amount,
        before,
        points: data.buckets.map((range) => totalOf(blocksIn(blocks, range))),
      } as const;
    });
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return rows
    .map(({ before, ...row }) => ({
      ...row,
      share: total ? Math.round((row.amount / total) * 100) : 0,
      change:
        before > 0 ? Math.round(((row.amount - before) / before) * 100) : null,
    }))
    .sort((a, b) => b.amount - a.amount);
};

/** Points along a 100 by 32 box, for an SVG line. */
export const linePath = (points: number[], max: number): string =>
  points
    .map((value, i) => {
      const x = points.length > 1 ? (i / (points.length - 1)) * 100 : 50;
      const y = 30 - (max > 0 ? (value / max) * 28 : 0);
      return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
