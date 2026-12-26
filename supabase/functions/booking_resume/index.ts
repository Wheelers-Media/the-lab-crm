// The "Pick a time" link in the follow-up email opens thelabfsj.ca/contact/
// #finish=<token>, and the page reads the unfinished booking from here to show
// the price and fill in the calendar. Public and read-only, like job_status:
// the secret in the link is the only way in, and unknown, old and closed jobs
// all look the same. What comes back is decided by resumeBooking.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import { resumeBooking } from "../_shared/lab/bookingFollowup.ts";
import { countRecentEvents, recordEvent } from "../_shared/lab/crm.ts";
import { hashClient } from "../_shared/lab/signatures.ts";

const SOURCE = "booking_resume";
const MAX_REQUESTS_PER_10_MIN = 30;
const TOKEN = /^[0-9a-f]{32}$/;

// The live site, any preview on Nathan's Vercel team, and local testing
const ALLOWED_ORIGIN =
  /^https:\/\/((www\.)?thelabfsj\.ca|[a-z0-9-]+-nathans-projects-e8dc0632\.vercel\.app)$|^http:\/\/localhost(:\d+)?$/;

const reply = (status: number, body: unknown, origin: string | null) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      ...(origin && ALLOWED_ORIGIN.test(origin)
        ? {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Headers": "content-type",
            Vary: "Origin",
          }
        : {}),
    },
  });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return reply(204, null, origin);
  // POST so the token stays out of request logs
  if (req.method !== "POST")
    return reply(405, { error: "Not allowed" }, origin);
  if (origin && !ALLOWED_ORIGIN.test(origin))
    return reply(403, { error: "Not allowed" }, null);

  const clientIp =
    (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
    "unknown";
  const clientHash = await hashClient(
    clientIp,
    Deno.env.get("SUPABASE_URL") ?? "",
  );
  if (
    (await countRecentEvents(SOURCE, clientHash, 10)) >= MAX_REQUESTS_PER_10_MIN
  )
    return reply(429, { error: "Too many requests" }, origin);
  await recordEvent({ source: SOURCE, eventType: "view", clientHash });

  const notFound = () => reply(404, { error: "Booking not found" }, origin);
  const body = (await req.json().catch(() => null)) as {
    token?: unknown;
  } | null;
  const token = typeof body?.token === "string" ? body.token : "";
  if (!TOKEN.test(token)) return notFound();

  const { data: deal } = await supabaseAdmin
    .from("deals")
    .select(
      "id, name, stage, category, quote, created_at, contact_ids, vehicle_id, archived_at",
    )
    .eq("status_token", token)
    .maybeSingle();
  if (!deal) return notFound();

  const [contact, vehicle] = await Promise.all([
    deal.contact_ids?.[0]
      ? supabaseAdmin
          .from("contacts")
          .select("first_name, last_name, email_jsonb, phone_jsonb")
          .eq("id", deal.contact_ids[0])
          .maybeSingle()
      : Promise.resolve({ data: null }),
    deal.vehicle_id
      ? supabaseAdmin
          .from("vehicles")
          .select("year, make, model")
          .eq("id", deal.vehicle_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const v = vehicle.data as {
    year: number | null;
    make: string | null;
    model: string | null;
  } | null;
  const booking = resumeBooking({
    deal,
    contact: contact.data as Parameters<typeof resumeBooking>[0]["contact"],
    vehicle: v ? [v.year, v.make, v.model].filter(Boolean).join(" ") : null,
  });
  return booking ? reply(200, booking, origin) : notFound();
});
