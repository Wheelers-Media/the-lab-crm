// Pure helpers for THE LAB connectors: no network or database access, so they
// run unchanged in Deno (edge functions) and Node (vitest).

export type ContactInput = {
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  company?: string;
};

export const DETAILING_BAY = "detailing-bay";
export const ERIC = "eric";

const MAX = { name: 80, email: 254, phone: 40, text: 8000, short: 200 };

export const clip = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export const normalizeEmail = (value: unknown): string => {
  const email = clip(value, MAX.email).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
};

/** 10 digits (an optional leading 1 is dropped) -> "(250) 261-9502"; anything else -> "" */
export const formatPhone = (value: unknown): string => {
  const digits = String(value ?? "")
    .replace(/\D/g, "")
    .replace(/^1(?=\d{10}$)/, "");
  return digits.length === 10
    ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    : "";
};

/** Capitalise the first letter of each name part; leave the rest as typed. */
export const capName = (value: unknown): string =>
  clip(value, MAX.name).replace(
    /(^|[\s'-])(\p{L})/gu,
    (_m, a: string, b: string) => a + b.toUpperCase(),
  );

export const splitName = (
  full: string,
): { firstName: string; lastName: string } => {
  const parts = capName(full).split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
};

/** Parses "$1,234.50 CAD" or "1234.5" into whole dollars; 0 when absent. */
export const parseAmount = (value: unknown): number => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const match = String(value ?? "")
    .replace(/,/g, "")
    .match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : 0;
};

// ---------------------------------------------------------------------------
// Website quote and booking form (thelabfsj.ca intake.js)
// ---------------------------------------------------------------------------

/** One priced line of the website estimate: "Ceramic front roll-ups", 260. */
export type QuoteLine = { label: string; price: number; priceText: string };

/** What the customer saw and chose on the website, kept on the job. */
export type WebsiteQuote = {
  total: string;
  lines: QuoteLine[];
  choices: Array<{ label: string; value: string }>;
  summary: string;
  source: "quote" | "walkthrough" | "form";
  page: string;
  /** The customer agreed to the off-road / sanctioned racing use disclaimer. */
  offroad?: true;
};

export type WebsiteLead = {
  contact: ContactInput;
  intent: "quote" | "book";
  form: "boutique" | "build";
  service: string;
  category: string;
  vehicle: string;
  vehicleParts: { year: number | null; make: string; model: string };
  vin: string;
  estimateTotal: number;
  estimateText: string;
  details: string;
  smsConsent: boolean;
  offroadAgreed: boolean;
  page: string;
  /** Where the visitor first came from; becomes the deal's lead source. */
  channel: string;
  /** Human line for the note, e.g. "Instagram (spring-tint), landed on /boutique/tinting/". */
  cameFrom: string;
  quote: WebsiteQuote;
  /** A partner's referral tag (?ref=nw&kw=L5P) the visitor carried, if any. */
  referral: Referral | null;
};

/** A partner's referral tag: the program code and the keyword of the link. */
export type Referral = { code: string; keyword: string };

/** A valid tag from untrusted input, else null. Unknown codes are dropped later, against the programs table. */
export const referralFrom = (
  code: unknown,
  keyword: unknown,
): Referral | null => {
  const c = clip(code, 20).toLowerCase();
  if (!/^[a-z0-9]{1,20}$/.test(c)) return null;
  return { code: c, keyword: clip(keyword, 40).replace(/[^\w-]/g, "") };
};

/** Lead sources the site can report; anything else is plain "website". */
export const LEAD_CHANNELS = ["website", "facebook", "instagram", "google"];

const MAX_QUOTE_ITEMS = 40;

const quoteLinesFrom = (value: unknown): QuoteLine[] =>
  (Array.isArray(value) ? value : [])
    .slice(0, MAX_QUOTE_ITEMS)
    .map((raw) => {
      const line = (raw ?? {}) as Record<string, unknown>;
      const priceText = clip(String(line.price ?? ""), 40);
      return {
        label: clip(line.label, MAX.short),
        price: Math.max(0, parseAmount(priceText)),
        priceText,
      };
    })
    .filter((line) => line.label);

/** "Label: value" lines (what the form already sends as details) as pairs. */
export const choicesFrom = (
  value: unknown,
  details: string,
): Array<{ label: string; value: string }> => {
  const pairs = Array.isArray(value)
    ? value.map((raw) => {
        const pair = (raw ?? {}) as Record<string, unknown>;
        return {
          label: clip(pair.label, MAX.short),
          value: clip(pair.value, MAX.short * 5),
        };
      })
    : details.split("\n").map((line) => {
        const at = line.indexOf(":");
        return at > 0
          ? {
              label: line.slice(0, at).trim(),
              value: line.slice(at + 1).trim(),
            }
          : { label: "", value: line.trim() };
      });
  return pairs.filter((p) => p.value).slice(0, MAX_QUOTE_ITEMS);
};

const SERVICE_CATEGORY: Array<[RegExp, string]> = [
  [/detail/i, "detailing"],
  [/sxs|side-by-side|off-road sxs/i, "sxs-tint"],
  [/tint/i, "window-tint"],
  [/light/i, "lighting"],
  [/tuning|egr|ccv/i, "tuning"],
  [/exhaust/i, "diesel-parts"],
  [/bumper|gridiron/i, "gridiron"],
  [/install|lift|accessor|other/i, "install"],
];

export const serviceToCategory = (service: string): string => {
  for (const [pattern, category] of SERVICE_CATEGORY) {
    if (pattern.test(service)) return category;
  }
  return "other";
};

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export const parseWebsiteLead = (body: unknown): ParseResult<WebsiteLead> => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Invalid request" };
  }
  const b = body as Record<string, unknown>;
  if (clip(b.website, 10)) return { ok: false, error: "Rejected" }; // honeypot

  const email = normalizeEmail(b.email);
  const phone = formatPhone(b.phone);
  if (!email && !phone)
    return { ok: false, error: "An email or phone number is required" };

  let firstName = capName(b.first);
  let lastName = capName(b.last);
  if (!firstName && !lastName && b.name)
    ({ firstName, lastName } = splitName(String(b.name)));

  const year = Number(clip(b.year, 4));
  const vehicleParts = {
    year: Number.isInteger(year) && year >= 1900 && year <= 2100 ? year : null,
    make: capName(clip(b.make, 40)),
    model: clip(b.model, 60),
  };
  const vehicle = [vehicleParts.year, vehicleParts.make, vehicleParts.model]
    .filter(Boolean)
    .join(" ");
  const service = clip(b.service, MAX.short) || "General request";
  const estimate = (b.estimate ?? {}) as Record<string, unknown>;
  const estimateText = clip(estimate.total, 60);
  const details = clip(b.details, MAX.text);
  const source =
    b.source === "quote" || b.source === "walkthrough" ? b.source : "form";
  const form = b.form === "build" ? "build" : "boutique";
  const touch = (b.attribution ?? {}) as Record<string, unknown>;
  const channel = LEAD_CHANNELS.includes(String(touch.channel))
    ? String(touch.channel)
    : "website";
  // Parts and tuning requests are always priced to the vehicle, so they are quotes.
  const intent = form === "boutique" && b.intent === "book" ? "book" : "quote";

  return {
    ok: true,
    value: {
      contact: { email, phone, firstName, lastName },
      intent,
      form,
      service,
      category: serviceToCategory(service),
      vehicle,
      vehicleParts,
      vin: clip(b.vin, 17).toUpperCase(),
      estimateTotal: Math.round(parseAmount(estimateText)),
      estimateText,
      details,
      smsConsent: b.sms_consent === true,
      offroadAgreed: b.offroad_ack === true,
      page: clip(b.page, MAX.short),
      channel,
      cameFrom: [
        [
          clip(touch.label, 40),
          clip(touch.campaign, 60) && `(${clip(touch.campaign, 60)})`,
        ]
          .filter(Boolean)
          .join(" "),
        clip(touch.landing, MAX.short) &&
          `landed on ${clip(touch.landing, MAX.short)}`,
      ]
        .filter(Boolean)
        .join(", "),
      quote: {
        total: estimateText,
        lines: quoteLinesFrom(estimate.lines),
        choices: choicesFrom(b.choices, details),
        summary: clip(b.summary, MAX.text),
        source,
        page: clip(b.page, MAX.short),
        ...(b.offroad_ack === true ? { offroad: true as const } : {}),
      },
      referral: referralFrom(rec(b.referral).code, rec(b.referral).keyword),
    },
  };
};

export const websiteDealName = (lead: WebsiteLead): string =>
  [lead.service.split(",")[0].trim(), lead.vehicle]
    .filter(Boolean)
    .join(" - ")
    .slice(0, 120);

// ---------------------------------------------------------------------------
// Shopify orders and checkouts
// ---------------------------------------------------------------------------

const LINE_RULES: Array<[string, RegExp]> = [
  ["Gift card", /gift card/],
  [
    "Tuning",
    /amdp|ez ?lynk|tuning|hp tuners|sotf|flash oem|gdp |edge insight|can ?bus|bypass cable/,
  ],
  [
    "Tint",
    /tint|suntek|brow|film|windshield|quarter glass|back pillar|front window|side window|full back window|glue cleanup|rear glass/,
  ],
  [
    "Detailing",
    /detail|signature|membership|ozone|odou?r|wash|decontamination|bio bomb|seat cover cleaning|car seat cleaning|head ?light restoration|engine bay|leather conditioner|pet hair|urine|personal belongings|maintenance|large suv/,
  ],
  ["Lighting", /light(?! truck)|led|bulb|baja|speed ?demon|kc hilites|harness/],
  [
    "Diesel parts",
    /polar|exhaust|delete|downpipe|muffler|silencer|cp4|grid heater|turbo|intake|up ?pipe|uppipe|clamp|elbow|tip|flex plate|s&b|flange|silicon boot|egr|resonator/,
  ],
  [
    "Mechanical",
    /mechanical|coolant|antifreeze|cabin air filter|rotat|brake|caliper|hub bearing|map sensor|shock|leveling kit|air lift|relay/,
  ],
  [
    "Accessories",
    /flap|kick ?plate|seat cover|running board|tailgate|ventvisor|ventshade|mirror cap|gas strut|topper|camper|bracket|backing plate|emblem/,
  ],
  ["Merch", /t-shirt|hat |hoodie/],
];
const IGNORED_LINES =
  /^(shop supplies.*|mechanical shop supplies|shipping.*|duty fees.*|tip|custom sale|test amount|additional labour)$/;

export const cleanLineName = (name: string): string =>
  name.replace(/^Universal Fit - THE LAB - /, "").trim();

export const categorizeLines = (names: string[]): string[] => {
  const found = new Set<string>();
  for (const raw of names) {
    const name = cleanLineName(raw).toLowerCase();
    if (IGNORED_LINES.test(name)) continue;
    const rule = LINE_RULES.find(([, pattern]) => pattern.test(name));
    if (rule) found.add(rule[0]);
  }
  return [...found].sort();
};

/** The $50 booking payment, ended December 2026: old orders are never sales. */
export const isDepositLine = (name: string): boolean =>
  /secure booking deposit/i.test(name);

export type LineItem = {
  name: string;
  quantity: number;
  price: number;
  sku?: string;
  /** The Shopify product, so commission roles can be read from its tags. */
  product_id?: string;
};

export type ShopifyOrder = {
  shopifyOrderId: string;
  orderNumber: string;
  contact: ContactInput;
  source: string;
  financialStatus: string;
  fulfillmentStatus: string;
  currency: string;
  subtotal: number;
  total: number;
  refundedAmount: number;
  lineItems: LineItem[];
  categories: string[];
  isDeposit: boolean;
  orderedAt: string;
  cancelledAt: string | null;
  checkoutToken: string;
  note: string;
  /** Cart attributes the customer's checkout carried (note_attributes). */
  attributes: Record<string, string>;
  /** When the latest refund was made, if any. */
  refundedAt: string | null;
  /** The partner tag the website put on the cart ("Ref" / "Ref keyword"). */
  referral: Referral | null;
};

type AnyRecord = Record<string, unknown>;
const rec = (value: unknown): AnyRecord =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as AnyRecord)
    : {};

/** The first value that formats as a phone number, or "" when none does. */
const firstPhone = (...values: unknown[]): string =>
  values.map(formatPhone).find(Boolean) ?? "";

const contactFromShopify = (p: AnyRecord): ContactInput => {
  const customer = rec(p.customer);
  const billing = rec(p.billing_address);
  const shipping = rec(p.shipping_address);
  return {
    email: normalizeEmail(p.email ?? p.contact_email ?? customer.email),
    // The power package builder on thelabfsj.ca leaves Shopify's phone fields
    // empty and sends the number as a cart attribute ("Phone"), so fall back
    // to it when no Shopify field holds a usable number.
    phone: firstPhone(
      p.phone,
      customer.phone,
      billing.phone,
      shipping.phone,
      attributesFrom(p.note_attributes)["Phone"],
    ),
    firstName: capName(
      customer.first_name ?? billing.first_name ?? shipping.first_name,
    ),
    lastName: capName(
      customer.last_name ?? billing.last_name ?? shipping.last_name,
    ),
    company: clip(billing.company, 120),
  };
};

const lineItemsFrom = (value: unknown): LineItem[] =>
  (Array.isArray(value) ? value : []).map((raw) => {
    const item = rec(raw);
    return {
      name: cleanLineName(clip(item.name ?? item.title, 300)),
      quantity: Number(item.quantity) || 1,
      price: parseAmount(item.price),
      sku: clip(item.sku, 80) || undefined,
      product_id:
        item.product_id == null ? undefined : clip(String(item.product_id), 40),
    };
  });

const attributesFrom = (value: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const raw of Array.isArray(value) ? value : []) {
    const a = rec(raw);
    const name = clip(a.name, 60);
    if (name) out[name] = clip(a.value, 500);
  }
  return out;
};

export const parseShopifyOrder = (
  payload: unknown,
): ParseResult<ShopifyOrder> => {
  const p = rec(payload);
  if (p.id == null) return { ok: false, error: "Missing order id" };
  const lineItems = lineItemsFrom(p.line_items);
  const attributes = attributesFrom(p.note_attributes);
  const refunds = Array.isArray(p.refunds) ? p.refunds : [];
  const refundDates = refunds
    .map((r) => clip(rec(r).created_at, 40))
    .filter(Boolean)
    .sort();
  const refunded = refunds.reduce((sum: number, r) => {
    const transactions = Array.isArray(rec(r).transactions)
      ? (rec(r).transactions as unknown[])
      : [];
    return (
      sum +
      transactions.reduce((s: number, t) => s + parseAmount(rec(t).amount), 0)
    );
  }, 0);
  return {
    ok: true,
    value: {
      shopifyOrderId: String(p.id),
      orderNumber: clip(p.name, 40) || `#${String(p.order_number ?? p.id)}`,
      contact: contactFromShopify(p),
      source: clip(p.source_name, 40),
      financialStatus: clip(p.financial_status, 40),
      fulfillmentStatus: clip(p.fulfillment_status, 40),
      currency: clip(p.currency, 3) || "CAD",
      subtotal: parseAmount(p.subtotal_price),
      total: parseAmount(p.total_price),
      refundedAmount: refunded,
      lineItems,
      categories: categorizeLines(lineItems.map((l) => l.name)),
      isDeposit: lineItems.some((l) => isDepositLine(l.name)),
      orderedAt:
        clip(p.processed_at ?? p.created_at, 40) || new Date().toISOString(),
      cancelledAt: clip(p.cancelled_at, 40) || null,
      checkoutToken: clip(p.checkout_token, 120),
      note: clip(p.note, 2000),
      attributes,
      refundedAt: refundDates.at(-1) ?? null,
      referral: referralFrom(attributes["Ref"], attributes["Ref keyword"]),
    },
  };
};

export type ShopifyCheckout = {
  token: string;
  contact: ContactInput;
  customerName: string;
  total: number;
  lineItems: LineItem[];
  recoveryUrl: string;
  completedAt: string | null;
  updatedAt: string;
  referral: Referral | null;
};

export const parseShopifyCheckout = (
  payload: unknown,
): ParseResult<ShopifyCheckout> => {
  const p = rec(payload);
  const token = clip(p.token ?? p.cart_token, 120);
  if (!token) return { ok: false, error: "Missing checkout token" };
  const contact = contactFromShopify(p);
  return {
    ok: true,
    value: {
      token,
      contact,
      customerName: [contact.firstName, contact.lastName]
        .filter(Boolean)
        .join(" "),
      total: parseAmount(p.total_price),
      lineItems: lineItemsFrom(p.line_items),
      recoveryUrl: clip(p.abandoned_checkout_url, 500),
      completedAt: clip(p.completed_at, 40) || null,
      updatedAt: clip(p.updated_at, 40) || new Date().toISOString(),
      referral: (() => {
        const a = attributesFrom(p.note_attributes);
        return referralFrom(a["Ref"], a["Ref keyword"]);
      })(),
    },
  };
};

export const orderNoteText = (o: ShopifyOrder): string => {
  const status = o.cancelledAt ? "cancelled" : o.financialStatus || "paid";
  const source =
    {
      pos: "In-shop (POS)",
      shopify_draft_order: "Draft order",
      web: "Online store",
    }[o.source] ??
    (o.source || "Shopify");
  const lines = o.lineItems
    .map((l) => `- ${l.quantity} x ${l.name} ($${l.price.toFixed(2)})`)
    .join("\n");
  const note = o.note ? `\n\nOrder note: ${o.note}` : "";
  return `**Shopify order ${o.orderNumber}** - ${source} - $${o.total.toFixed(2)} ${status}\n\n${lines}${note}`;
};

// ---------------------------------------------------------------------------
// Cal.com bookings
// ---------------------------------------------------------------------------

export type CalBooking = {
  trigger: string;
  uid: string;
  previousUid: string;
  title: string;
  eventSlug: string;
  resource: typeof DETAILING_BAY | typeof ERIC;
  category: string;
  startAt: string;
  endAt: string;
  contact: ContactInput;
  notes: string;
  /** The website passes the partner tag as booking metadata (metadata[ref], metadata[kw]). */
  referral: Referral | null;
};

const responseValue = (responses: AnyRecord, key: string): string => {
  const entry = responses[key];
  if (entry && typeof entry === "object")
    return clip(rec(entry).value, MAX.text);
  return clip(entry, MAX.text);
};

export const parseCalBooking = (body: unknown): ParseResult<CalBooking> => {
  const b = rec(body);
  const trigger = clip(b.triggerEvent, 60);
  if (!trigger) return { ok: false, error: "Missing triggerEvent" };
  const p = rec(b.payload);
  const responses = rec(p.responses);
  const attendee = rec(Array.isArray(p.attendees) ? p.attendees[0] : undefined);
  const slug = clip(p.type ?? p.eventTypeSlug, 120);
  const title = clip(p.title ?? p.eventTitle, 200) || "Appointment";
  const isDetailing = /detail/i.test(`${slug} ${title}`);
  const nameSource =
    responseValue(responses, "name") || clip(attendee.name, MAX.name);
  return {
    ok: true,
    value: {
      trigger,
      uid: clip(p.uid, 120),
      previousUid: clip(
        p.rescheduleUid ?? p.fromReschedule ?? p.rescheduledFromUid,
        120,
      ),
      title,
      eventSlug: slug,
      resource: isDetailing ? DETAILING_BAY : ERIC,
      category: isDetailing
        ? "detailing"
        : serviceToCategory(`${slug} ${title}`),
      startAt: clip(p.startTime, 40),
      endAt: clip(p.endTime, 40),
      contact: {
        email: normalizeEmail(
          responseValue(responses, "email") || attendee.email,
        ),
        phone: formatPhone(
          responseValue(responses, "attendeePhoneNumber") ||
            responseValue(responses, "phone") ||
            attendee.phoneNumber,
        ),
        ...splitName(nameSource),
      },
      notes:
        responseValue(responses, "notes") ||
        clip(p.description ?? p.additionalNotes, MAX.text),
      referral: referralFrom(rec(p.metadata).ref, rec(p.metadata).kw),
    },
  };
};
