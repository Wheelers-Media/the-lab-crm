import { useGetList } from "ra-core";
import { Link } from "react-router";

import { MEMBERSHIP_CHOICES } from "../contacts/customerProfile";
import type { Contact } from "../types";
import { listLink } from "../operations/format";

const EVERY: Record<string, string> = {
  "monthly-signature": "Service every 30 days.",
  "lab-syndicate": "Service every 14 days.",
};

const Plan = ({ id, name }: { id: string; name: string }) => {
  const { total, error } = useGetList<Contact>("contacts", {
    pagination: { page: 1, perPage: 1 },
    sort: { field: "id", order: "ASC" },
    filter: { "membership@eq": id },
  });
  return (
    <article className="plan">
      <h3 className="display tier-name">{name}</h3>
      <p className="tier-desc">{EVERY[id]}</p>
      <p className="display site-figure">{error ? "—" : (total ?? "—")}</p>
      <p className="tier-kick">
        {error
          ? "Could not load"
          : total === 1
            ? "Member on file"
            : "Members on file"}
      </p>
      <Link
        className="textlink"
        to={listLink("contacts", { "membership@eq": id })}
      >
        See who →
      </Link>
    </article>
  );
};

/** The website's membership band, with how many customers are on each plan. */
export const Memberships = () => (
  <section className="band" aria-labelledby="members-h">
    <div className="wrap membership">
      <div>
        <p className="cred">The LAB membership</p>
        <h2 id="members-h" className="display bay-title">
          Monthly maintenance programs
        </h2>
        <p className="lede">
          Customers marked as members on their profile. Set it there and the
          count follows.
        </p>
      </div>
      <div className="plans">
        {MEMBERSHIP_CHOICES.map((choice) => (
          <Plan key={choice.id} {...choice} />
        ))}
      </div>
    </div>
  </section>
);
