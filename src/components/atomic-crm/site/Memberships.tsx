import { useGetList } from "ra-core";

import { MEMBERSHIP_CHOICES } from "../contacts/customerProfile";
import { SectionCard } from "../numbers/widgets";
import { listLink } from "../operations/format";
import { KpiTile } from "../operations/OperationsWidgets";
import type { Contact } from "../types";

const Plan = ({ id, name }: { id: string; name: string }) => {
  const { total, error } = useGetList<Contact>("contacts", {
    pagination: { page: 1, perPage: 1 },
    sort: { field: "id", order: "ASC" },
    filter: { "membership@eq": id },
  });
  return (
    <KpiTile
      label={name}
      value={total == null ? "—" : String(total)}
      detail={error ? "Could not load" : "Customers marked as members"}
      to={listLink("contacts", { "membership@eq": id })}
    />
  );
};

/** How many customers are on each monthly maintenance plan. */
export const Memberships = () => (
  <SectionCard
    title="Monthly memberships"
    hint="Set on the customer's profile; the count follows."
  >
    <div className="grid grid-cols-2 gap-3">
      {MEMBERSHIP_CHOICES.map((choice) => (
        <Plan key={choice.id} {...choice} />
      ))}
    </div>
  </SectionCard>
);
