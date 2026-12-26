// @vitest-environment node
// End to end: a website booking request waits in "Didn't finish booking", gets
// one follow-up email, its link reopens the booking, and picking a time on
// Cal.com moves the job to Booked.
import { createHmac } from "node:crypto";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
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

const CAL_SECRET = "cal-test-secret";
const TOKEN = "0123456789abcdef0123456789abcdef";
const NOW = new Date("2026-12-28T20:00:00Z"); // 1 p.m. in Fort St. John

type Handler = (req: Request) => Promise<Response>;
const handlers: Record<string, Handler> = {};
let env: Record<string, string> = {};
let emails: Array<Record<string, unknown>> = [];
let resendStatus = 200;

beforeAll(async () => {
  let serve: Handler | undefined;
  vi.stubGlobal("Deno", {
    env: { get: (key: string) => env[key] },
    serve: (handler: Handler) => {
      serve = handler;
    },
  });
  await import("../../lead_intake/index.ts");
  handlers.lead = serve!;
  await import("../../calcom_webhook/index.ts");
  handlers.cal = serve!;
  await import("../../booking_followup/index.ts");
  handlers.followup = serve!;
  await import("../../booking_resume/index.ts");
  handlers.resume = serve!;
});

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  env = {
    CALCOM_WEBHOOK_SECRET: CAL_SECRET,
    BOOKING_FOLLOWUP: "on",
    RESEND_API_KEY: "test-key",
    BOOKING_FOLLOWUP_FROM: "THE LAB <bookings@example.com>",
  };
  emails = [];
  resendStatus = 200;
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    if (resendStatus === 200) emails.push(JSON.parse(String(init.body)));
    return new Response("{}", { status: resendStatus });
  });
  state.db = new TestDb();
  state.db.add("sales", {
    email: "info@luxxautomotiveboutique.com",
    administrator: true,
    disabled: false,
  });
});
afterEach(() => {
  vi.useRealTimers();
});

const post = (name: string, body: unknown, headers = {}) =>
  handlers[name](
    new Request(`https://x.test/${name}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );

const request = (over: Record<string, unknown> = {}) => ({
  form: "boutique",
  intent: "book",
  first: "Sam",
  last: "Doe",
  email: "sam@x.com",
  phone: "2505550100",
  year: "2014",
  make: "Chevy",
  model: "Traverse",
  service: "Premium Detailing",
  estimate: { total: "$429 CAD", lines: [] },
  ...over,
});

/** Files a request and gives the row what the database fills in by itself. */
const askToBook = async (hoursAgo: number, over = {}) => {
  await post("lead", request(over));
  const deals = state.db.table("deals");
  const deal = deals[deals.length - 1];
  const at = new Date(NOW.getTime() - hoursAgo * 3_600_000).toISOString();
  Object.assign(deal, {
    created_at: at,
    stage_changed_at: at,
    status_token: TOKEN,
    archived_at: null,
  });
  return deal;
};

const pickTime = (uid = "cal-1") => {
  const payload = {
    uid,
    title: "Sam Doe: Detailing drop-off",
    type: "detailing-drop-off",
    startTime: "2027-01-05T15:00:00Z",
    endTime: "2027-01-05T15:15:00Z",
    attendees: [{ name: "Sam Doe", email: "sam@x.com" }],
  };
  const raw = JSON.stringify({ triggerEvent: "BOOKING_CREATED", payload });
  return handlers.cal(
    new Request("https://x.test/cal", {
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

describe("a website booking request", () => {
  it("waits in Didn't finish booking with no quote to send", async () => {
    const deal = await askToBook(0);

    expect(deal.stage).toBe("unfinished");
    expect(state.db.table("tasks")).toHaveLength(0);
  });

  it("moves an earlier quote request out of Intake", async () => {
    const deal = await askToBook(30, { intent: "quote" });
    expect(deal.stage).toBe("intake");

    await post("lead", request());

    expect(state.db.table("deals")).toHaveLength(1);
    expect(state.db.table("deals")[0].stage).toBe("unfinished");
  });

  it("moves to Booked when a time is picked", async () => {
    await askToBook(1);

    expect((await pickTime()).status).toBe(200);

    expect(state.db.table("deals")).toHaveLength(1);
    expect(state.db.table("deals")[0].stage).toBe("booked");
  });

  describe("from a customer with an older Booked job", () => {
    /** Books a job, then changes how its appointment turned out. */
    const bookedBefore = async (appointment: Record<string, unknown>) => {
      const old = await askToBook(24 * 16);
      await pickTime();
      Object.assign(old, { updated_at: "2026-12-12T20:00:00Z" });
      Object.assign(state.db.table("appointments")[0], appointment);
      return old;
    };

    it.each([
      ["was cancelled", { status: "cancelled" }],
      ["has passed", { start_at: "2026-12-17T15:00:00Z" }],
    ])("is a new job when the old visit %s", async (_label, appointment) => {
      const old = await bookedBefore(appointment);

      const deal = await askToBook(3);
      await post("followup", {});

      expect(deal.id).not.toBe(old.id);
      expect(deal.stage).toBe("unfinished");
      expect(emails).toHaveLength(1);
    });

    it("is a new job when it is for another vehicle", async () => {
      const old = await bookedBefore({});

      const deal = await askToBook(0, { make: "GMC", model: "Canyon" });

      expect(deal.id).not.toBe(old.id);
      expect(deal.stage).toBe("unfinished");
    });

    it("adds to the booked job while that visit is still ahead", async () => {
      await bookedBefore({});

      await post("lead", request());

      expect(state.db.table("deals")).toHaveLength(1);
      expect(state.db.table("deals")[0].stage).toBe("booked");
    });

    it("books the new job, even if the old one was edited since", async () => {
      const old = await bookedBefore({ status: "cancelled" });
      const deal = await askToBook(1);
      Object.assign(deal, { updated_at: "2026-12-28T19:00:00Z" });
      Object.assign(old, { updated_at: "2026-12-28T19:30:00Z" });

      await pickTime("cal-2");

      const booking = state.db
        .table("appointments")
        .find((a) => a.external_id === "cal-2");
      expect(booking?.deal_id).toBe(deal.id);
      expect(deal.stage).toBe("booked");
    });
  });

  it("leaves lighting and other quotes in Intake with a task", async () => {
    const deal = await askToBook(0, {
      intent: "quote",
      service: "Custom Lighting",
    });

    expect(deal.stage).toBe("intake");
    expect(state.db.table("tasks")).toHaveLength(1);
  });
});

describe("the follow-up email", () => {
  it("goes out once, from the shop, with the link", async () => {
    await askToBook(3);

    await post("followup", {});
    await post("followup", {});

    expect(emails).toHaveLength(1);
    expect(emails[0]).toMatchObject({
      to: ["sam@x.com"],
      reply_to: "info@luxxautomotiveboutique.com",
      subject: "Pick a drop-off time for your 2014 Chevy Traverse",
    });
    expect(String(emails[0].text)).toContain(`#finish=${TOKEN}`);
    expect(
      state.db
        .table("deal_notes")
        .some((n) => String(n.text).startsWith("Follow-up email sent")),
    ).toBe(true);
  });

  it.each(["BOOKING_FOLLOWUP", "RESEND_API_KEY", "BOOKING_FOLLOWUP_FROM"])(
    "sends nothing without %s",
    async (secret) => {
      await askToBook(3);
      delete env[secret];

      const res = await post("followup", {});

      expect(await res.json()).toEqual({ ok: true, off: true });
      expect(emails).toHaveLength(0);
    },
  );

  it("skips a customer who booked by phone in the meantime", async () => {
    const deal = await askToBook(3);
    state.db.add("appointments", {
      contact_id: (deal.contact_ids as number[])[0],
      status: "booked",
      start_at: "2027-01-05T15:00:00Z",
    });

    await post("followup", {});

    expect(emails).toHaveLength(0);
  });

  it("sends one email for a tint and a detail started together", async () => {
    await askToBook(4);
    await askToBook(3, { service: "Window Tinting" });

    await post("followup", {});
    await post("followup", {});

    expect(state.db.table("deals")).toHaveLength(2);
    expect(emails).toHaveLength(1);
  });

  it("does not email again within a week about another booking", async () => {
    const first = await askToBook(90);
    state.db.add("automation_log", {
      rule: "booking-followup-email",
      subject_id: first.id,
      created_at: new Date(NOW.getTime() - 86 * 3_600_000).toISOString(),
    });
    await askToBook(3, { service: "Window Tinting" });

    await post("followup", {});

    expect(emails).toHaveLength(0);
  });

  it("tries again on the next run when the email service fails", async () => {
    await askToBook(3);
    vi.spyOn(console, "error").mockImplementation(() => {});
    resendStatus = 500;
    await post("followup", {});
    expect(emails).toHaveLength(0);

    resendStatus = 200;
    await post("followup", {});

    expect(emails).toHaveLength(1);
  });
});

describe("the link in the email", () => {
  it("reopens the booking, then says it is booked", async () => {
    await askToBook(3);

    const open = await post("resume", { token: TOKEN });
    expect(await open.json()).toMatchObject({
      state: "open",
      route: "detailing",
      vehicle: "2014 Chevy Traverse",
      price: "$429 CAD",
      email: "sam@x.com",
    });

    await pickTime();
    const booked = await post("resume", { token: TOKEN });
    expect(await booked.json()).toEqual({ state: "booked" });
  });

  it("gives nothing for a wrong link or another website", async () => {
    await askToBook(3);

    expect((await post("resume", { token: "f".repeat(32) })).status).toBe(404);
    expect((await post("resume", { token: "x" })).status).toBe(404);
    expect(
      (await post("resume", { token: TOKEN }, { origin: "https://evil.test" }))
        .status,
    ).toBe(403);
  });
});
