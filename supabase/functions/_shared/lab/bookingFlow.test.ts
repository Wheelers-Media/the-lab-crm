// @vitest-environment node
// End to end: Cal.com bookings and Shopify orders through the real webhook
// handlers over an in-memory database.
import { createHmac } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { TestDb as TestDbType } from "./testDb";

const state = vi.hoisted(() => ({ db: undefined as unknown as TestDbType }));
vi.mock("../supabaseAdmin.ts", () => ({
  supabaseAdmin: new Proxy(
    {},
    {
      get: (_target, prop) => {
        const value = (state.db as unknown as Record<string, unknown>)[
          prop as string
        ];
        return typeof value === "function" ? value.bind(state.db) : value;
      },
    },
  ),
}));
vi.mock("jsr:@supabase/functions-js/edge-runtime.d.ts", () => ({}));

import { TestDb } from "./testDb";

const SHOPIFY_SECRET = "shopify-test-secret";
const CAL_SECRET = "cal-test-secret";

type Handler = (req: Request) => Promise<Response>;
let shopify: Handler;
let calcom: Handler;

beforeAll(async () => {
  const env: Record<string, string> = {
    SHOPIFY_WEBHOOK_SECRET: SHOPIFY_SECRET,
    CALCOM_WEBHOOK_SECRET: CAL_SECRET,
  };
  let serve: Handler | undefined;
  vi.stubGlobal("Deno", {
    env: { get: (key: string) => env[key] },
    serve: (handler: Handler) => {
      serve = handler;
    },
  });
  await import("../../shopify_webhook/index.ts");
  shopify = serve!;
  await import("../../calcom_webhook/index.ts");
  calcom = serve!;
});

beforeEach(() => {
  state.db = new TestDb();
  state.db.add("sales", {
    email: "info@luxxautomotiveboutique.com",
    administrator: true,
    disabled: false,
  });
});

let webhookSeq = 0;
const postShopify = (topic: string, body: unknown) => {
  const raw = JSON.stringify(body);
  return shopify(
    new Request("https://x.test/shopify_webhook", {
      method: "POST",
      headers: {
        "x-shopify-hmac-sha256": createHmac("sha256", SHOPIFY_SECRET)
          .update(raw)
          .digest("base64"),
        "x-shopify-topic": topic,
        "x-shopify-webhook-id": `hook-${++webhookSeq}`,
      },
      body: raw,
    }),
  );
};
const postCal = (triggerEvent: string, payload: Record<string, unknown>) => {
  const raw = JSON.stringify({ triggerEvent, payload });
  return calcom(
    new Request("https://x.test/calcom_webhook", {
      method: "POST",
      headers: {
        "x-cal-signature-256": createHmac("sha256", CAL_SECRET)
          .update(raw)
          .digest("hex"),
      },
      body: raw,
    }),
  );
};

const inDays = (n: number) =>
  new Date(Date.now() + n * 86_400_000).toISOString();

const paidOrder = (first: string, last: string, email: string) => ({
  id: 9001,
  name: "#1001",
  email,
  financial_status: "paid",
  subtotal_price: "50.00",
  total_price: "50.00",
  currency: "CAD",
  source_name: "web",
  processed_at: new Date().toISOString(),
  customer: { first_name: first, last_name: last, email },
  line_items: [{ name: "The Lab Gift Card", quantity: 1, price: "50.00" }],
});

const calBooking = (uid: string, name: string, email: string, extra = {}) => ({
  uid,
  type: "detailing-drop-off",
  title: `Detailing Drop-off between ${name} and THE LAB`,
  startTime: inDays(5),
  endTime: inDays(5),
  attendees: [{ email, name }],
  responses: { name: { value: name }, email: { value: email } },
  ...extra,
});

const customer = (db: TestDbType, id: number, name: string, email: string) => {
  const [first_name, ...rest] = name.split(" ");
  return db.add("contacts", {
    id,
    first_name,
    last_name: rest.join(" "),
    email_jsonb: [{ email, type: "Home" }],
    phone_jsonb: [],
    tags: [],
  });
};

/** A customer with a booked appointment on a job in Booked. */
const bookedCustomer = (
  db: TestDbType,
  {
    id,
    name,
    email,
    dealId,
  }: { id: number; name: string; email: string; dealId: number },
) => {
  customer(db, id, name, email);
  db.add("deals", {
    id: dealId,
    name: "Detailing",
    stage: "booked",
    contact_ids: [id],
    archived_at: null,
  });
  return db.add("appointments", {
    id: dealId,
    contact_id: id,
    deal_id: dealId,
    status: "booked",
    start_at: inDays(3),
  });
};

describe("a Shopify order from a customer with a booking on another day", () => {
  it("records the sale and leaves the booking and its job alone", async () => {
    const db = state.db;
    bookedCustomer(db, {
      id: 1,
      name: "Sam Doe",
      email: "sam@x.com",
      dealId: 5,
    });

    await postShopify("orders/paid", paidOrder("Sam", "Doe", "sam@x.com"));

    expect(db.table("orders")[0]).toMatchObject({ contact_id: 1 });
    expect(db.table("orders")[0].appointment_id).toBeUndefined();
    expect(db.table("deals")[0].stage).toBe("booked");
    expect(db.table("tasks")).toHaveLength(0);
  });
});

describe("a Cal.com booking", () => {
  it("files the appointment on a new job in Booked with a drop-off task", async () => {
    const db = state.db;

    const res = await postCal(
      "BOOKING_CREATED",
      calBooking("uid-1", "Sam Doe", "sam@x.com"),
    );

    expect(res.status).toBe(200);
    expect(db.table("deals")[0].stage).toBe("booked");
    expect(db.table("appointments")[0]).toMatchObject({
      external_id: "uid-1",
      status: "booked",
      deal_id: db.table("deals")[0].id,
    });
    expect(db.table("tasks")[0].type).toBe("drop-off");
  });

  it("keeps its job when the time moves", async () => {
    const db = state.db;
    const old = bookedCustomer(db, {
      id: 1,
      name: "Sam Doe",
      email: "sam@x.com",
      dealId: 5,
    });
    Object.assign(old, { external_id: "uid-1" });

    await postCal("BOOKING_RESCHEDULED", {
      ...calBooking("uid-2", "Sam Doe", "sam@x.com"),
      rescheduleUid: "uid-1",
    });

    const rows = db.table("appointments");
    expect(rows.find((a) => a.external_id === "uid-1")?.status).toBe(
      "rescheduled",
    );
    expect(rows.find((a) => a.external_id === "uid-2")).toMatchObject({
      status: "booked",
      deal_id: 5,
    });
  });
});
