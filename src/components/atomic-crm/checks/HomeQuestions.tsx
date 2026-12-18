// The questions the CRM can't answer alone, front and centre on Home. Each one
// says why the CRM thinks so and offers the fix; nothing changes without a tap.
import { type ReactNode, useState } from "react";
import { useDataProvider, useNotify } from "ra-core";
import { Link } from "react-router";

import { Confirm } from "@/components/admin/confirm";

import { formatShopDay } from "../operations/shopTime";
import type { CrmDataProvider } from "../providers/types";
import { cleanPurchaseName } from "../shop/purchasesModel";
import type { OverbookedQuestion, TwiceQuestion } from "./bookings";
import type { PartsOnlyQuestion } from "./jobs";
import type { PeopleQuestion, PersonLike } from "./people";
import { useChecks, useDismissCheck } from "./useChecks";

const DAY = { weekday: "short", month: "short", day: "numeric" } as const;
const dayLink = (day: string) => `/calendar?date=${day}&view=day`;
const fullName = (p: PersonLike) =>
  `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || "No name";

interface CardProps {
  kind: string;
  question: string;
  reasons?: string[];
  step?: string;
  children?: ReactNode;
  actions: ReactNode;
  tone?: "warn";
}

const QuestionCard = ({
  kind,
  question,
  reasons = [],
  step,
  children,
  actions,
  tone,
}: CardProps) => (
  <li className="lab-q" data-tone={tone}>
    <div className="lab-q-top">
      <span className="lab-q-kind">{kind}</span>
      {step ? <span className="lab-q-step">{step}</span> : null}
    </div>
    <h3>{question}</h3>
    {reasons.length ? (
      <ul className="lab-q-why" aria-label="Why the CRM is asking">
        {reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    ) : null}
    {children}
    <div className="lab-q-do">{actions}</div>
  </li>
);

const Twice = ({ q }: { q: TwiceQuestion }) => {
  const { dismiss, isSaving } = useDismissCheck();
  const who = q.bookings[0].title;
  return (
    <QuestionCard
      kind="Booked twice?"
      tone={q.likelyMistake ? "warn" : undefined}
      question={
        q.likelyMistake
          ? `${who} looks entered twice on ${formatShopDay(q.day, DAY)}.`
          : `${who} has two bookings on ${formatShopDay(q.day, DAY)}.`
      }
      reasons={q.reasons}
      actions={
        <>
          <Link className="lab-q-main" to={dayLink(q.day)}>
            Open the day
          </Link>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => dismiss(q.key, "Kept both bookings.")}
          >
            Both are right
          </button>
        </>
      }
    />
  );
};

const Overbooked = ({ q }: { q: OverbookedQuestion }) => {
  const extra = q.booked - q.capacity;
  return (
    <QuestionCard
      kind="Bay overbooked"
      tone="warn"
      question={`${q.booked} drop-offs on ${formatShopDay(q.day, DAY)}. The bay takes ${q.capacity}.`}
      reasons={[
        q.moveTo
          ? `${formatShopDay(q.moveTo.day, DAY)} has ${q.moveTo.open} open`
          : "No open day in the next two weeks",
      ]}
      actions={
        <>
          <Link className="lab-q-main" to={dayLink(q.day)}>
            {q.moveTo
              ? `Move ${extra} to ${formatShopDay(q.moveTo.day, DAY)}`
              : "Open the day"}
          </Link>
          {q.moveTo ? (
            <Link to={dayLink(q.moveTo.day)}>See open day</Link>
          ) : null}
        </>
      }
    />
  );
};

const Person = ({ p, keep }: { p: PersonLike; keep: boolean }) => (
  <div className="lab-q-person" data-keep={keep ? "" : undefined}>
    <span className="lab-q-tag">{keep ? "Keep" : "Merge in"}</span>
    <strong>{fullName(p)}</strong>
    {(p.phone_jsonb ?? []).map((ph) => (
      <span key={ph.number}>{ph.number}</span>
    ))}
    {(p.email_jsonb ?? []).map((e) => (
      <span key={e.email}>{e.email}</span>
    ))}
    {p.first_seen ? (
      <span className="lab-q-dim">
        Since {formatShopDay(p.first_seen.slice(0, 10), DAY)}
      </span>
    ) : null}
    <Link className="lab-q-dim" to={`/contacts/${p.id}/show`}>
      Open profile
    </Link>
  </div>
);

const People = ({
  list,
  onMerged,
}: {
  list: PeopleQuestion[];
  onMerged: () => void;
}) => {
  const [index, setIndex] = useState(0);
  const [asking, setAsking] = useState(false);
  const [merging, setMerging] = useState(false);
  const { dismiss, isSaving } = useDismissCheck();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const q = list[Math.min(index, list.length - 1)];
  if (!q) return null;
  const others = q.people.filter((p) => p.id !== q.keep.id);

  const merge = async () => {
    setMerging(true);
    try {
      for (const p of others) await dataProvider.mergeContacts(p.id, q.keep.id);
      notify(`Merged into ${fullName(q.keep)}.`);
      onMerged();
    } catch {
      notify("Could not merge them. Nothing was lost; try again.", {
        type: "error",
      });
    } finally {
      setMerging(false);
      setAsking(false);
    }
  };

  return (
    <QuestionCard
      kind="Same customer?"
      step={`${index + 1} of ${list.length}`}
      question={`Are these ${q.people.length} profiles one person?`}
      reasons={q.reasons}
      actions={
        <>
          <button
            type="button"
            className="lab-q-main"
            disabled={merging}
            onClick={() => setAsking(true)}
          >
            Merge into {fullName(q.keep)}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => dismiss(q.key, "Kept them apart.")}
          >
            Not the same person
          </button>
          {list.length > 1 ? (
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % list.length)}
            >
              Skip
            </button>
          ) : null}
        </>
      }
    >
      <div className="lab-q-people">
        <Person p={q.keep} keep />
        {others.map((p) => (
          <Person key={p.id} p={p} keep={false} />
        ))}
      </div>
      <Confirm
        isOpen={asking}
        loading={merging}
        title={`Merge into ${fullName(q.keep)}?`}
        content={`Bookings, jobs, orders and notes from ${others.map(fullName).join(" and ")} move to the oldest profile. This can't be undone.`}
        confirm="Merge"
        onConfirm={merge}
        onClose={() => setAsking(false)}
      />
    </QuestionCard>
  );
};

const PartsOnly = ({
  list,
  nameOf,
}: {
  list: PartsOnlyQuestion[];
  nameOf: (o: PartsOnlyQuestion["order"]) => string;
}) => {
  const [index, setIndex] = useState(0);
  const { dismiss, isSaving } = useDismissCheck();
  const q = list[Math.min(index, list.length - 1)];
  if (!q) return null;
  const items = (q.order.line_items ?? [])
    .map((l) => cleanPurchaseName(String(l.name ?? "")))
    .join(", ");
  return (
    <QuestionCard
      kind="Parts, no install"
      step={list.length > 1 ? `${index + 1} of ${list.length}` : undefined}
      question={`${nameOf(q.order)} paid for parts. Install them, or ship them?`}
      reasons={[
        items,
        "No labour on the order",
        "No install booked",
        "Not shipped yet",
      ]}
      actions={
        <>
          <Link className="lab-q-main" to="/calendar">
            Book the install
          </Link>
          <Link to={`/orders/${q.order.id}/show`}>Open order</Link>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => dismiss(q.key, "Marked as shipping only.")}
          >
            It ships
          </button>
          {list.length > 1 ? (
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % list.length)}
            >
              Skip
            </button>
          ) : null}
        </>
      }
    />
  );
};

/** Home's questions. Shows nothing while loading or when all is in order. */
export const HomeQuestions = () => {
  const checks = useChecks();
  if (checks.isPending || !checks.total) return null;
  const { twice, overbooked, people, stuck, partsOnly } = checks;

  return (
    <section className="lab-block lab-qs" aria-labelledby="lab-qs-title">
      <div className="lab-block-head">
        <h2 id="lab-qs-title">Questions for you</h2>
        <p className="lab-read">
          <span>
            {checks.total} {checks.total === 1 ? "thing" : "things"} the CRM
            isn't sure about. Nothing changes until you tap.
          </span>
        </p>
      </div>
      <ul className="lab-q-list">
        {twice.map((q) => (
          <Twice key={q.key} q={q} />
        ))}
        {overbooked.map((q) => (
          <Overbooked key={q.key} q={q} />
        ))}
        {stuck.length ? (
          <QuestionCard
            kind="Jobs to move on"
            question={`${stuck.length} ${stuck.length === 1 ? "job still says" : "jobs still say"} Booked after the day passed.`}
            reasons={stuck
              .slice(0, 3)
              .map((d) => d.name)
              .concat(stuck.length > 3 ? [`and ${stuck.length - 3} more`] : [])}
            actions={
              <Link className="lab-q-main" to="/deals">
                Move them on
              </Link>
            }
          />
        ) : null}
        {partsOnly.length ? (
          <PartsOnly
            list={partsOnly}
            nameOf={(o) => {
              const c =
                o.contact_id != null
                  ? checks.contactsById.get(o.contact_id)
                  : undefined;
              return c ? fullName(c) : `Order ${o.order_number}`;
            }}
          />
        ) : null}
        {people.length ? (
          <People list={people} onMerged={checks.refetchPeople} />
        ) : null}
      </ul>
    </section>
  );
};
