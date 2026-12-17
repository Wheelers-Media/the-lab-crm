import { CalendarPlus, KanbanSquare, UserPlus } from "lucide-react";
import { useStore } from "ra-core";
import { Link } from "react-router";

import { type CreateKind, useCreate } from "./createContext";
import { type CountKey, QUICK_LINKS } from "./siteNav";
import { useQuickCounts } from "./useQuickCounts";

const SAYS: Record<CountKey, string> = {
  orders: "orders today",
  bookings: "booked today",
  intake: "waiting on a quote",
  tasks: "tasks due",
};

const ADD: Array<{
  kind: CreateKind;
  label: string;
  Icon: typeof UserPlus;
}> = [
  { kind: "customer", label: "Add a customer", Icon: UserPlus },
  { kind: "booking", label: "Add a booking", Icon: CalendarPlus },
  { kind: "job", label: "Add a job", Icon: KanbanSquare },
];

/** The jobs done most: four places with their count, then three new records. */
export const QuickTiles = () => {
  const counts = useQuickCounts();
  const create = useCreate();
  const [, setStage] = useStore<string>("deals.mobile.stage");
  return (
    <section className="lab-tiles" aria-label="Quick actions">
      {QUICK_LINKS.map(({ to, label, Icon, count }) =>
        count ? (
          <Link
            key={label}
            to={to}
            className="lab-tile"
            onClick={() => label === "Intake" && setStage("intake")}
          >
            <span className="lab-tile-top">
              {label} {Icon ? <Icon aria-hidden="true" /> : null}
            </span>
            <span className="lab-tile-n">{counts[count] ?? "—"}</span>
            <span className="lab-tile-s">{SAYS[count]}</span>
          </Link>
        ) : null,
      )}
      <div className="lab-tile-adds">
        {ADD.map(({ kind, label, Icon }) => (
          <button key={kind} type="button" onClick={() => create(kind)}>
            <Icon aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </section>
  );
};
