// Every order as one block with a size, a day and a side of the shop. The
// Strip, the Pulse and the big figures are all made of these, so a page can
// never show a number its own chart does not add up to.
import type { Identifier } from "ra-core";

import { isSale } from "../operations/metrics";
import {
  addDays,
  type DateRange,
  inRange,
  shopDayKey,
} from "../operations/shopTime";
import type { Order } from "../types";
import type { ServiceId, ServiceSale } from "./serviceModel";
import { BOUTIQUE } from "./services";

/** "other" is gift cards, labour and anything else no page claims. */
export type Side = "boutique" | "parts" | "other";

export interface Block {
  id: Identifier;
  at: string;
  amount: number;
  side: Side;
}

const BOUTIQUE_IDS = new Set<ServiceId>(BOUTIQUE.map((s) => s.id));

export const sideOfService = (service: ServiceId): Side =>
  BOUTIQUE_IDS.has(service) ? "boutique" : "parts";

const oldestFirst = (a: Block, b: Block) => a.at.localeCompare(b.at);

/** Whole orders, on the side most of their money came from. */
export const orderBlocks = (orders: Order[], sales: ServiceSale[]): Block[] => {
  const bySide = sales.reduce((map, sale) => {
    const sums = map.get(sale.orderId) ?? { boutique: 0, parts: 0, other: 0 };
    const side = sideOfService(sale.service);
    return map.set(sale.orderId, {
      ...sums,
      [side]: sums[side] + sale.amount,
    });
  }, new Map<Identifier, Record<Side, number>>());
  return orders
    .filter(isSale)
    .map((o) => {
      const sums = bySide.get(o.id);
      return {
        id: o.id,
        at: o.ordered_at,
        amount: Math.max(
          0,
          (Number(o.total) || 0) - (Number(o.refunded_amount) || 0),
        ),
        side: !sums
          ? ("other" as const)
          : sums.boutique >= sums.parts
            ? ("boutique" as const)
            : ("parts" as const),
      };
    })
    .sort(oldestFirst);
};

/** The part of each order that belongs to these services. */
export const serviceBlocks = (
  sales: ServiceSale[],
  services: ServiceId[],
): Block[] => {
  const byOrder = sales
    .filter((s) => services.includes(s.service))
    .reduce((map, sale) => {
      const block = map.get(sale.orderId);
      return map.set(sale.orderId, {
        id: sale.orderId,
        at: sale.at,
        side: block?.side ?? sideOfService(sale.service),
        amount: (block?.amount ?? 0) + sale.amount,
      });
    }, new Map<Identifier, Block>());
  return [...byOrder.values()].sort(oldestFirst);
};

export const totalOf = (blocks: Block[]): number =>
  blocks.reduce((sum, b) => sum + b.amount, 0);

export const blocksIn = (blocks: Block[], range: DateRange): Block[] =>
  blocks.filter((b) => b.amount > 0 && inRange(b.at, range));

export interface LaidBlock extends Block {
  /** Dollars already on the lane before this one. */
  from: number;
}

/** Blocks end to end, in the order they were sold. */
export const layLane = (blocks: Block[]): LaidBlock[] => {
  let from = 0;
  return blocks.map((block) => {
    const laid = { ...block, from };
    from += block.amount;
    return laid;
  });
};

export interface PulseDay {
  key: string;
  boutique: number;
  parts: number;
  other: number;
  orders: number;
}

/** Sales per shop day for the last `days` days, quiet days included. */
export const pulseDays = (
  blocks: Block[],
  now: Date,
  days: number,
): PulseDay[] => {
  const today = shopDayKey(now);
  const empty = new Map<string, PulseDay>(
    Array.from({ length: days }, (_, i) => {
      const key = addDays(today, i - days + 1);
      return [key, { key, boutique: 0, parts: 0, other: 0, orders: 0 }];
    }),
  );
  const filled = blocks.reduce((map, block) => {
    const key = shopDayKey(block.at);
    const day = map.get(key);
    if (!day) return map;
    return map.set(key, {
      ...day,
      [block.side]: day[block.side] + block.amount,
      orders: day.orders + 1,
    });
  }, empty);
  return [...filled.values()];
};
