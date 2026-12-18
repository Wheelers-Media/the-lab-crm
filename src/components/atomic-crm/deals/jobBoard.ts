// The job board's columns: each job placed by what has really happened to it
// (booking passed, paid, picked up, parts shipped), not only by its saved stage.
import {
  type JobJourney,
  type JobStep,
  journeyOf,
  STEPS,
} from "../checks/jobJourney";
import type { Appointment, Deal, Order } from "../types";

/** Finished columns only show the last stretch, so they stay short. */
export const FINISHED_DAYS = 30;
const FINISHED = new Set<JobStep>(["picked_up", "shipped"]);

export interface BoardJob {
  deal: Deal;
  journey: JobJourney;
}

export interface BoardColumn {
  id: JobStep;
  label: string;
  hint: string;
  jobs: BoardJob[];
  total: number;
}

const groupBy = <T>(
  rows: T[],
  keyOf: (row: T) => Deal["id"] | null | undefined,
) =>
  rows.reduce((map, row) => {
    const key = keyOf(row);
    if (key != null) map.set(key, [...(map.get(key) ?? []), row]);
    return map;
  }, new Map<Deal["id"], T[]>());

const lastMoved = (d: Deal) =>
  d.work_status_changed_at ?? d.stage_changed_at ?? d.updated_at;

export const boardColumns = (
  deals: Deal[],
  appointments: Appointment[],
  orders: Order[],
  now: Date,
): BoardColumn[] => {
  const appointmentsByDeal = groupBy(appointments, (a) => a.deal_id);
  const ordersByDeal = groupBy(orders, (o) => o.deal_id);
  const since = new Date(
    now.getTime() - FINISHED_DAYS * 86_400_000,
  ).toISOString();

  const jobs = deals.map((deal) => ({
    deal,
    journey: journeyOf(
      deal,
      appointmentsByDeal.get(deal.id) ?? [],
      ordersByDeal.get(deal.id) ?? [],
      now,
    ),
  }));

  return STEPS.map((step) => {
    const inStep = jobs
      .filter(({ deal, journey }) => {
        if (journey.step !== step.id) return false;
        return !FINISHED.has(step.id) || (lastMoved(deal) ?? "") >= since;
      })
      .sort(
        (a, b) =>
          Number(b.journey.stillSaysBooked) -
            Number(a.journey.stillSaysBooked) ||
          (a.journey.booking?.start_at ?? "9").localeCompare(
            b.journey.booking?.start_at ?? "9",
          ),
      );
    return {
      ...step,
      jobs: inStep,
      total: inStep.reduce((sum, j) => sum + (Number(j.deal.amount) || 0), 0),
    };
  }).filter((column) => column.id !== "shipped" || column.jobs.length > 0);
};
