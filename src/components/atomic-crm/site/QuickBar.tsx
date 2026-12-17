import { Home, Plus } from "lucide-react";
import { useStore } from "ra-core";
import { useState } from "react";
import { Link, useLocation } from "react-router";

import { ActionSheet } from "../misc/ActionSheet";
import { type CreateKind, useCreate } from "./createContext";
import { isCurrent, QUICK_LINKS, type SiteLink } from "./siteNav";
import { useQuickCounts } from "./useQuickCounts";

const NEW: Array<{ kind: CreateKind; label: string }> = [
  { kind: "customer", label: "Customer" },
  { kind: "booking", label: "Booking" },
  { kind: "job", label: "Job" },
  { kind: "task", label: "Task" },
  { kind: "note", label: "Note" },
];

const Badge = ({ count }: { count?: number }) =>
  count ? (
    <span className="lab-count">{count > 99 ? "99+" : count}</span>
  ) : null;

/** Intake opens the jobs board on its first stage, phone included. */
const useOpenIntake = () => {
  const [, setStage] = useStore<string>("deals.mobile.stage");
  return (link: SiteLink) =>
    link.label === "Intake" ? () => setStage("intake") : undefined;
};

/** Desktop: the website's bar under the header, with the most-used pages. */
export const QuickBar = () => {
  const { pathname } = useLocation();
  const counts = useQuickCounts();
  const onPick = useOpenIntake();
  const create = useCreate();
  return (
    <nav className="lab-quickbar" aria-label="Most used">
      <div className="lab-quickbar-in">
        {QUICK_LINKS.map((link) => {
          const { to, label, Icon, count } = link;
          return (
            <Link
              key={label}
              to={to}
              onClick={onPick(link)}
              aria-current={isCurrent(to, pathname) ? "page" : undefined}
              className="lab-quick"
            >
              {Icon ? <Icon aria-hidden="true" /> : null}
              {label}
              <Badge count={count && counts[count]} />
            </Link>
          );
        })}
        <div className="lab-quick-new">
          {NEW.slice(0, 3).map(({ kind, label }) => (
            <button key={kind} type="button" onClick={() => create(kind)}>
              <Plus aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
};

/** Phone: the same pages at the thumb, with Add in the middle. */
export const PhoneBar = () => {
  const { pathname } = useLocation();
  const counts = useQuickCounts();
  const onPick = useOpenIntake();
  const create = useCreate();
  const [adding, setAdding] = useState(false);
  const [orders, calendar, intake] = QUICK_LINKS;
  const item = (link: (typeof QUICK_LINKS)[number]) => {
    const { to, label, Icon, count } = link;
    return (
      <Link
        to={to}
        onClick={onPick(link)}
        aria-current={isCurrent(to, pathname) ? "page" : undefined}
      >
        {Icon ? <Icon aria-hidden="true" /> : null}
        <span>{label}</span>
        <Badge count={count && counts[count]} />
      </Link>
    );
  };
  return (
    <>
      <nav className="lab-phonebar" aria-label="Most used">
        {item({ to: "/", label: "Home", Icon: Home })}
        {item(orders)}
        <button
          type="button"
          onClick={() => setAdding(true)}
          aria-label="Add a customer, booking, job, task or note"
        >
          <Plus aria-hidden="true" />
        </button>
        {item(calendar)}
        {item(intake)}
      </nav>
      <ActionSheet
        open={adding}
        onOpenChange={setAdding}
        title="Add new"
        actions={NEW.map(({ kind, label }) => ({
          label,
          onSelect: () => create(kind),
        }))}
      />
    </>
  );
};
