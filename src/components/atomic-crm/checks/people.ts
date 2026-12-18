// Possible duplicate customers. Two profiles are compared on what a person
// keeps: their phone, their email and their name. Each match adds points and
// a reason; enough points and the CRM asks whether they are one person.
import type { Contact } from "../types";

/** Points for each kind of match. A phone or an email alone is enough to ask. */
export const PEOPLE_RULES = {
  phone: 3,
  email: 3,
  fullName: 2,
  lastNameAndInitial: 1,
  /** Ask when a pair reaches this. */
  ask: 3,
  /** A number or email on more profiles than this is the shop's own or a shared one. */
  sharedLimit: 4,
  /** A group bigger than this is a shared family number, not one person. */
  groupLimit: 4,
} as const;

/** The shop's own contact details, which turn up on many profiles. */
const SHOP_PHONES = new Set(["2502619502"]);
const SHOP_EMAIL = /thelabfsj|luxx/i;

export type PersonLike = Pick<
  Contact,
  | "id"
  | "first_name"
  | "last_name"
  | "phone_jsonb"
  | "email_jsonb"
  | "first_seen"
> &
  Partial<Pick<Contact, "last_seen" | "vehicle_label">>;

export interface PeopleQuestion {
  kind: "people";
  /** Stable while the same profiles match, so a "not the same" answer sticks. */
  key: string;
  people: PersonLike[];
  /** The profile to keep: the oldest, so its history leads. */
  keep: PersonLike;
  reasons: string[];
  score: number;
}

const phonesOf = (c: PersonLike) =>
  (c.phone_jsonb ?? [])
    .map((p) => (p.number ?? "").replace(/\D/g, "").slice(-10))
    .filter(
      (n) => n.length === 10 && !SHOP_PHONES.has(n) && !/^(\d)\1+$/.test(n),
    );

const emailsOf = (c: PersonLike) =>
  (c.email_jsonb ?? [])
    .map((e) => (e.email ?? "").trim().toLowerCase())
    .filter((e) => e.includes("@") && !SHOP_EMAIL.test(e));

const words = (text?: string | null) =>
  (text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z]+/g, " ")
    .trim();

const nameOf = (c: PersonLike) =>
  `${words(c.first_name)} ${words(c.last_name)}`.trim();

const formatPhone = (n: string) =>
  `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}`;

const FULL_NAME = "Same first and last name";
const INITIAL = "Same last name and first initial";

type Pair = { score: number; reasons: Set<string> };

export const peopleQuestions = (contacts: PersonLike[]): PeopleQuestion[] => {
  const pairs = new Map<string, Pair>();
  const add = (
    a: PersonLike,
    b: PersonLike,
    points: number,
    reason: string,
  ) => {
    if (a.id === b.id) return;
    const [x, y] = [a.id, b.id].sort((m, n) =>
      String(m).localeCompare(String(n)),
    );
    const key = `${x}|${y}`;
    const pair = pairs.get(key) ?? { score: 0, reasons: new Set<string>() };
    if (pair.reasons.has(reason)) return;
    // A full-name match already says the initials match
    if (reason === INITIAL && pair.reasons.has(FULL_NAME)) return;
    pairs.set(key, {
      score: pair.score + points,
      reasons: new Set([...pair.reasons, reason]),
    });
  };
  const byValue = (values: (c: PersonLike) => string[]) => {
    const index = new Map<string, PersonLike[]>();
    for (const c of contacts)
      for (const v of new Set(values(c)))
        index.set(v, [...(index.get(v) ?? []), c]);
    return index;
  };
  const each = (
    index: Map<string, PersonLike[]>,
    points: number,
    reason: (value: string) => string,
  ) => {
    for (const [value, group] of index) {
      if (group.length < 2 || group.length > PEOPLE_RULES.sharedLimit) continue;
      for (let i = 0; i < group.length; i++)
        for (let j = i + 1; j < group.length; j++)
          add(group[i], group[j], points, reason(value));
    }
  };
  each(
    byValue(phonesOf),
    PEOPLE_RULES.phone,
    (v) => `Same phone, ${formatPhone(v)}`,
  );
  each(byValue(emailsOf), PEOPLE_RULES.email, (v) => `Same email, ${v}`);
  each(
    byValue((c) => (nameOf(c).includes(" ") ? [nameOf(c)] : [])),
    PEOPLE_RULES.fullName,
    () => FULL_NAME,
  );
  each(
    byValue((c) => {
      const last = words(c.last_name);
      const first = words(c.first_name)[0];
      return last && first ? [`${first} ${last}`] : [];
    }),
    PEOPLE_RULES.lastNameAndInitial,
    () => INITIAL,
  );

  // Pairs that reach the bar join into groups: three profiles, one question
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    const up = parent.get(id) ?? id;
    return up === id ? id : find(up);
  };
  const strong = [...pairs].filter(([, p]) => p.score >= PEOPLE_RULES.ask);
  for (const [key] of strong) {
    const [a, b] = key.split("|");
    parent.set(find(a), find(b));
  }
  const byId = new Map(contacts.map((c) => [String(c.id), c]));
  const groups = new Map<string, { ids: Set<string>; pair: Pair[] }>();
  for (const [key, pair] of strong) {
    const root = find(key.split("|")[0]);
    const group = groups.get(root) ?? { ids: new Set<string>(), pair: [] };
    key.split("|").forEach((id) => group.ids.add(id));
    group.pair.push(pair);
    groups.set(root, group);
  }
  return [...groups.values()]
    .filter((g) => g.ids.size <= PEOPLE_RULES.groupLimit)
    .map((g) => {
      const people = [...g.ids]
        .map((id) => byId.get(id)!)
        .sort(
          (a, b) =>
            (a.first_seen ?? "").localeCompare(b.first_seen ?? "") ||
            Number(a.id) - Number(b.id),
        );
      return {
        kind: "people" as const,
        key: `people:${people
          .map((p) => p.id)
          .sort()
          .join(",")}`,
        people,
        keep: people[0],
        reasons: [...new Set(g.pair.flatMap((p) => [...p.reasons]))],
        score: Math.max(...g.pair.map((p) => p.score)),
      };
    })
    .sort((a, b) => b.score - a.score);
};
