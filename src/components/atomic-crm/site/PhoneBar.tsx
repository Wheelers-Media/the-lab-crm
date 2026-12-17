import { Home, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router";

import { ActionSheet } from "../misc/ActionSheet";
import { Count } from "./Count";
import { type CreateKind, useCreate } from "./createContext";
import { isCurrent, QUICK_LINKS, type SiteLink } from "./siteNav";
import { useOpenIntake } from "./useOpenIntake";
import { useQuickCounts } from "./useQuickCounts";

const NEW: Array<{ kind: CreateKind; label: string }> = [
  { kind: "customer", label: "Customer" },
  { kind: "booking", label: "Booking" },
  { kind: "job", label: "Job" },
  { kind: "task", label: "Task" },
  { kind: "note", label: "Note" },
];

/** Phone: the same pages at the thumb, with Add in the middle. */
export const PhoneBar = () => {
  const { pathname } = useLocation();
  const counts = useQuickCounts();
  const onIntake = useOpenIntake();
  const create = useCreate();
  const [adding, setAdding] = useState(false);
  const [orders, calendar, intake] = QUICK_LINKS;
  const item = (link: SiteLink) => {
    const { to, label, Icon, count } = link;
    return (
      <Link
        to={to}
        onClick={onIntake(link)}
        aria-current={isCurrent(to, pathname) ? "page" : undefined}
      >
        {Icon ? <Icon aria-hidden="true" /> : null}
        <span>{label}</span>
        <Count value={count && counts[count]} />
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
