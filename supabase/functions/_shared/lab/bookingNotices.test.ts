// @vitest-environment node
// End to end: a visit gets one confirmation and one day-before email, however
// it was booked, and only when it is really still on.
import { generateKeyPairSync } from "node:crypto";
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

const shop = (day: string, time: string) =>
  new Date(`${day}T${time}:00-07:00`).toISOString();
const WED = "2026-12-30";
const THU = "2026-12-31";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

let handler: (req: Request) => Promise<Response>;
let env: Record<string, string> = {};
let emails: Array<Record<string, string>> = [];
let resendStatus = 200;
let googleEvent: Record<string, unknown> | null = null;

beforeAll(async () => {
  vi.stubGlobal("Deno", {
    env: { get: (key: string) => env[key] },
    serve: (h: typeof handler) => {
      handler = h;
    },
  });
  await import("../../booking_notices/index.ts");
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  env = {
    RESEND_API_KEY: "test-key",
    BOOKING_FOLLOWUP_FROM: "THE LAB <bookings@example.com>",
    GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      client_email: "sync@example.com",
      private_key: privateKey,
    }),
  };
  emails = [];
  resendStatus = 200;
  googleEvent = null;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.includes("oauth2.googleapis.com"))
      return Response.json({ access_token: "t" });
    if (url.includes("googleapis.com/calendar"))
      return googleEvent
        ? Response.json(googleEvent)
        : Response.json({}, { status: 404 });
    if (resendStatus === 200) emails.push(JSON.parse(String(init.body)));
    return new Response("{}", { status: resendStatus });
  });
  state.db = new TestDb();
  state.db.add("contacts", {
    id: 1,
    first_name: "Sam",
    email_jsonb: [
      { email: "12505550100@sms.cal.com" },
      { email: "sam@example.com" },
    ],
  });
  state.db.add("vehicles", { id: 5, year: 2025, make: "Ford", model: "F-150" });
});
afterEach(() => {
  vi.useRealTimers();
});

const visit = (over: Record<string, unknown> = {}) =>
  state.db.add("appointments", {
    source: "calcom",
    external_id: "cal-1",
    contact_id: 1,
    vehicle_id: 5,
    deal_id: null,
    resource: "detailing-bay",
    status: "booked",
    start_at: shop(THU, "08:00"),
    created_at: shop("2026-12-27", "14:15"),
    notes:
      "Vehicle: 2025 Ford F-150\nDetailing Package: Interior: De-Luxx\nEstimate (starting price): $379 CAD",
    ...over,
  });

const runAt = async (day: string, time: string) => {
  vi.setSystemTime(new Date(shop(day, time)));
  const res = await handler(
    new Request("https://x.test/booking_notices", { method: "POST" }),
  );
  return res.json();
};
const subjects = () => emails.map((e) => e.subject);

describe("booking confirmation", () => {
  it("goes to the real address once, with the visit and the belongings fee", async () => {
    visit();

    await runAt("2026-12-27", "14:30");
    await runAt("2026-12-27", "14:45");

    expect(emails).toHaveLength(1);
    expect(emails[0].to).toEqual(["sam@example.com"]);
    expect(emails[0].subject).toBe(
      "You're booked: Thursday, December 31 at 8:00 a.m.",
    );
    expect(emails[0].text).toContain("with your 2025 Ford F-150");
    expect(emails[0].text).toContain("Detailing: Interior: De-Luxx");
    expect(emails[0].text).toContain("Starting price: $379 CAD");
    expect(emails[0].text).toContain("$25 charge");
    expect(emails[0].text).toContain(
      "https://cal.com/booking/cal-1?changes=true",
    );
  });

  it("leaves the belongings fee out for work that is not detailing", async () => {
    visit({ resource: "eric" });

    await runAt("2026-12-27", "14:30");

    expect(emails).toHaveLength(1);
    expect(emails[0].text).not.toContain("belongings");
  });

  it("is not sent for a visit booked days ago, cancelled or past", async () => {
    visit({ id: 11, created_at: shop("2026-12-20", "10:00") });
    visit({ id: 12, status: "cancelled" });
    visit({ id: 13, start_at: shop("2026-12-27", "08:00") });

    await runAt("2026-12-27", "14:30");

    expect(emails).toHaveLength(0);
  });

  it("tries again when the email could not be sent", async () => {
    visit();
    resendStatus = 500;
    await runAt("2026-12-27", "14:30");
    resendStatus = 200;

    await runAt("2026-12-27", "14:45");

    expect(emails).toHaveLength(1);
  });
});

describe("day-before reminder", () => {
  it("goes out once from 10 a.m. the day before", async () => {
    visit();

    await runAt("2026-12-29", "12:00");
    await runAt(WED, "09:45");
    expect(emails).toHaveLength(0);
    await runAt(WED, "10:00");
    await runAt(WED, "10:15");
    await runAt(THU, "07:00");

    expect(subjects()).toEqual([
      "Reminder: THE LAB tomorrow, Thursday, December 31 at 8:00 a.m.",
    ]);
    expect(emails[0].text).toContain(
      "your 2025 Ford F-150 is booked in at THE LAB tomorrow",
    );
    expect(emails[0].text).toContain("$25 charge");
  });

  it("is left out when the visit was booked that same day", async () => {
    visit({ created_at: shop(WED, "11:00") });

    await runAt(WED, "11:15");

    expect(subjects()).toEqual([
      "You're booked: Thursday, December 31 at 8:00 a.m.",
    ]);
  });

  it("is not sent for the second day of a job", async () => {
    visit({ id: 21, start_at: shop(WED, "08:00") });
    visit({ id: 22, start_at: shop(THU, "08:00") });

    await runAt(WED, "10:00");

    expect(emails).toHaveLength(0);
  });
});

describe("a visit typed into Google Calendar", () => {
  const typed = () =>
    visit({
      source: "google",
      external_id: "gcal:evt1",
      vehicle_id: null,
      vehicle: "2022 L5P Delete",
      notes: "2022 L5P Delete\nTalk him into tint",
    });

  it("is confirmed from the calendar, without the staff notes", async () => {
    typed();
    googleEvent = {
      status: "confirmed",
      start: { dateTime: "2026-12-31T08:00:00-07:00" },
    };

    await runAt(WED, "10:00");

    expect(emails).toHaveLength(1);
    expect(emails[0].text).not.toContain("Delete");
    expect(emails[0].text).not.toContain("tint");
    expect(emails[0].text).not.toContain("cal.com");
  });

  it.each([
    [
      "moved",
      {
        status: "confirmed",
        start: { dateTime: "2027-01-05T08:00:00-07:00" },
      },
    ],
    [
      "cancelled",
      { status: "cancelled", start: { dateTime: "2026-12-31T08:00:00-07:00" } },
    ],
    ["deleted", null],
  ])("sends nothing when it was %s there", async (_label, event) => {
    typed();
    googleEvent = event;

    await runAt(WED, "10:00");

    expect(emails).toHaveLength(0);
  });
});

it("sends nothing when switched off or when there is only a phone number", async () => {
  visit();
  env.BOOKING_NOTICES = "off";
  expect(await runAt("2026-12-27", "14:30")).toEqual({ ok: true, off: true });
  delete env.BOOKING_NOTICES;
  state.db.table("contacts")[0].email_jsonb = [
    { email: "12505550100@sms.cal.com" },
  ];

  await runAt("2026-12-27", "14:30");

  expect(emails).toHaveLength(0);
});
