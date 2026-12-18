// Loads what the checks need and turns it into the questions Home asks.
import { useMemo, useState } from "react";
import { useDataProvider, useGetList, useNotify } from "ra-core";

import { useAppointments } from "../operations/useOperationsData";
import { addDays, shopDayKey } from "../operations/shopTime";
import type { CrmDataProvider } from "../providers/types";
import {
  useConfigurationContext,
  useConfigurationUpdater,
} from "../root/ConfigurationContext";
import type { Appointment, Contact, Deal, Order } from "../types";
import {
  BOOKING_RULES,
  type OverbookedQuestion,
  overbookedQuestions,
  type TwiceQuestion,
  twiceQuestions,
} from "./bookings";
import { journeyOf } from "./jobJourney";
import { type PartsOnlyQuestion, partsOnlyQuestions } from "./jobs";
import { type PeopleQuestion, peopleQuestions } from "./people";

const ALL = { page: 1, perPage: 5000 };
/** How far back a booking can still say a job was never moved on. */
const LOOK_BACK_DAYS = 120;

export interface Checks {
  twice: TwiceQuestion[];
  overbooked: OverbookedQuestion[];
  people: PeopleQuestion[];
  /** Jobs whose booking has passed but still say Booked. */
  stuck: Deal[];
  partsOnly: PartsOnlyQuestion[];
  total: number;
  isPending: boolean;
  refetchPeople: () => void;
  contactsById: Map<Contact["id"], Contact>;
}

const byKey = <T extends { id: Deal["id"] }>(
  rows: T[],
  keyOf: (row: T) => Deal["id"] | null | undefined,
) =>
  rows.reduce((map, row) => {
    const key = keyOf(row);
    if (key != null) map.set(key, [...(map.get(key) ?? []), row]);
    return map;
  }, new Map<Deal["id"], T[]>());

export const useChecks = (): Checks => {
  const now = useMemo(() => new Date(), []);
  const today = shopDayKey(now);
  const { checksDismissed = [] } = useConfigurationContext();

  const contacts = useGetList<Contact>("contacts", {
    pagination: ALL,
    sort: { field: "id", order: "ASC" },
  });
  const deals = useGetList<Deal>("deals", {
    pagination: ALL,
    sort: { field: "created_at", order: "DESC" },
    filter: { "archived_at@is": null },
  });
  const orders = useGetList<Order>("orders", {
    pagination: ALL,
    sort: { field: "ordered_at", order: "DESC" },
    filter: {
      "ordered_at@gte": new Date(
        `${addDays(today, -LOOK_BACK_DAYS)}T00:00:00Z`,
      ).toISOString(),
    },
  });
  const { appointments, isPending: appointmentsPending } = useAppointments(
    addDays(today, -LOOK_BACK_DAYS),
    addDays(today, BOOKING_RULES.ahead + 1),
  );

  const contactsById = useMemo(
    () => new Map((contacts.data ?? []).map((c) => [c.id, c])),
    [contacts.data],
  );

  const result = useMemo(() => {
    const dismissed = new Set(checksDismissed);
    const open = <T extends { key: string }>(list: T[]) =>
      list.filter((q) => !dismissed.has(q.key));

    const appointmentsByDeal = byKey<Appointment>(
      appointments,
      (a) => a.deal_id,
    );
    const ordersByDeal = byKey<Order>(orders.data ?? [], (o) => o.deal_id);
    const stuck = (deals.data ?? []).filter(
      (deal) =>
        deal.stage === "booked" &&
        journeyOf(
          deal,
          appointmentsByDeal.get(deal.id) ?? [],
          ordersByDeal.get(deal.id) ?? [],
          now,
        ).stillSaysBooked,
    );

    const twice = open(twiceQuestions(appointments, now));
    const overbooked = open(overbookedQuestions(appointments, now));
    const people = open(peopleQuestions(contacts.data ?? []));
    const partsOnly = open(partsOnlyQuestions(orders.data ?? [], appointments));
    return {
      twice,
      overbooked,
      people,
      stuck,
      partsOnly,
      total:
        twice.length +
        overbooked.length +
        people.length +
        partsOnly.length +
        (stuck.length ? 1 : 0),
    };
  }, [
    appointments,
    contacts.data,
    deals.data,
    orders.data,
    checksDismissed,
    now,
  ]);

  return {
    ...result,
    isPending:
      contacts.isPending ||
      deals.isPending ||
      orders.isPending ||
      appointmentsPending,
    refetchPeople: contacts.refetch,
    contactsById,
  };
};

/** Saves an answer like "not the same person" so the question stays gone. */
export const useDismissCheck = () => {
  const config = useConfigurationContext();
  const setConfig = useConfigurationUpdater();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const [isSaving, setSaving] = useState(false);

  const dismiss = async (key: string, message: string) => {
    const checksDismissed = [...(config.checksDismissed ?? []), key];
    setSaving(true);
    try {
      const saved = await dataProvider.updateConfiguration({
        ...config,
        checksDismissed,
      });
      setConfig({ ...config, ...saved, checksDismissed });
      notify(message);
    } catch {
      notify("Could not save that. Try again.", { type: "error" });
    } finally {
      setSaving(false);
    }
  };
  return { dismiss, isSaving };
};
