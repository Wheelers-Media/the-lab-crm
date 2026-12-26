// Emails a customer once when they started booking detailing or tint on the
// website and did not pick a time. Called every 15 minutes by pg_cron
// (migration 20261226180000_unfinished_bookings.sql). It needs no login: it
// takes no input, and each job is claimed in automation_log before its email
// goes out, so a stray or repeated call sends nothing twice.
//
// Function secrets, all needed before anything is sent:
//   BOOKING_FOLLOWUP       "on" (anything else keeps the emails off)
//   RESEND_API_KEY         from resend.com, for a verified sending domain
//   BOOKING_FOLLOWUP_FROM  the sender, e.g. THE LAB <bookings@thelabfsj.ca>
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import { addDealNote, SHOP_ACCOUNT_EMAIL } from "../_shared/lab/crm.ts";
import {
  FOLLOWUP_RULE,
  FOLLOWUP_UNTIL_HOURS,
  type FollowupDeal,
  type FollowupEmail,
  followupEmail,
  isFollowupDue,
  isSendingTime,
  newestPerContact,
  QUIET_DAYS,
  UNFINISHED_STAGE,
} from "../_shared/lab/bookingFollowup.ts";

const HOUR_MS = 3_600_000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const rows = async <T>(
  query: PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
};

/** Marks a job as emailed; false when it already was. */
const claim = async (dealId: number): Promise<boolean> =>
  (
    await rows<{ id: number }>(
      supabaseAdmin
        .from("automation_log")
        .upsert(
          { rule: FOLLOWUP_RULE, subject_id: dealId },
          { onConflict: "rule,subject_id", ignoreDuplicates: true },
        )
        .select("id"),
    )
  ).length > 0;

const release = (dealId: number) =>
  supabaseAdmin
    .from("automation_log")
    .delete()
    .match({ rule: FOLLOWUP_RULE, subject_id: dealId });

/** Customers already emailed this week, about any job. */
const recentlyEmailed = async (now: Date): Promise<Set<number>> => {
  const since = new Date(now.getTime() - QUIET_DAYS * 24 * HOUR_MS);
  const sent = await rows<{ subject_id: number }>(
    supabaseAdmin
      .from("automation_log")
      .select("subject_id")
      .eq("rule", FOLLOWUP_RULE)
      .gte("created_at", since.toISOString()),
  );
  if (!sent.length) return new Set();
  const deals = await rows<{ contact_ids: number[] | null }>(
    supabaseAdmin
      .from("deals")
      .select("contact_ids")
      .in(
        "id",
        sent.map((s) => s.subject_id),
      ),
  );
  return new Set(deals.flatMap((d) => d.contact_ids ?? []));
};

/** Booked some other way since asking (by phone, or on another job). */
const hasBookedSince = async (
  contactId: number,
  since: string,
): Promise<boolean> =>
  (
    await rows<{ id: number }>(
      supabaseAdmin
        .from("appointments")
        .select("id")
        .eq("contact_id", contactId)
        .in("status", ["booked", "completed"])
        .gte("start_at", since)
        .limit(1),
    )
  ).length > 0;

/** Throws when the email was not taken, so the job is released and tried again. */
const send = async (
  config: { key: string; from: string },
  dealId: number,
  to: string,
  email: FollowupEmail,
): Promise<void> => {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
      // Resend drops a repeat of the same key, so a retry cannot double up
      "Idempotency-Key": `${FOLLOWUP_RULE}-${dealId}`,
    },
    body: JSON.stringify({
      from: config.from,
      to: [to],
      reply_to: SHOP_ACCOUNT_EMAIL,
      ...email,
    }),
  });
  if (!res.ok)
    throw new Error(
      `Resend ${res.status}: ${(await res.text()).slice(0, 300)}`,
    );
};

const contactAndVehicle = async (
  deal: FollowupDeal & { vehicle_id: number | null },
  contactId: number,
) => {
  const [contact] = await rows<{
    first_name: string | null;
    email_jsonb: Array<{ email: string }> | null;
  }>(
    supabaseAdmin
      .from("contacts")
      .select("first_name, email_jsonb")
      .eq("id", contactId)
      .limit(1),
  );
  const [vehicle] = deal.vehicle_id
    ? await rows<{
        year: number | null;
        make: string | null;
        model: string | null;
      }>(
        supabaseAdmin
          .from("vehicles")
          .select("year, make, model")
          .eq("id", deal.vehicle_id)
          .limit(1),
      )
    : [];
  return {
    firstName: contact?.first_name ?? null,
    to: contact?.email_jsonb?.[0]?.email?.trim() ?? "",
    vehicle: vehicle
      ? [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ")
      : null,
  };
};

const run = async (config: { key: string; from: string }, now: Date) => {
  const since = new Date(now.getTime() - FOLLOWUP_UNTIL_HOURS * HOUR_MS);
  const open = await rows<FollowupDeal & { vehicle_id: number | null }>(
    supabaseAdmin
      .from("deals")
      .select(
        "id, stage, category, contact_ids, created_at, stage_changed_at, archived_at, status_token, quote, vehicle_id",
      )
      .eq("stage", UNFINISHED_STAGE)
      .is("archived_at", null)
      .gte("created_at", since.toISOString()),
  );
  const due = newestPerContact(open.filter((d) => isFollowupDue(d, now)));
  if (!due.length) return 0;

  const quiet = await recentlyEmailed(now);
  let sent = 0;
  for (const { contactId, deal, covered } of due) {
    if (quiet.has(contactId)) continue;
    if (await hasBookedSince(contactId, deal.created_at)) continue;
    const { firstName, to, vehicle } = await contactAndVehicle(deal, contactId);
    if (!to || !(await claim(deal.id))) continue;
    try {
      const email = followupEmail({
        firstName,
        vehicle,
        category: deal.category,
        quote: deal.quote,
        token: deal.status_token,
      });
      await send(config, deal.id, to, email);
      sent += 1;
    } catch (error) {
      await release(deal.id);
      console.error(
        "booking_followup failed",
        deal.id,
        error instanceof Error ? error.message : String(error),
      );
      continue;
    }
    for (const other of covered) await claim(other.id);
    await addDealNote(
      deal.id,
      "Follow-up email sent: they started booking but did not pick a time. The link in it reopens their booking on the website.",
    );
  }
  return sent;
};

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("BOOKING_FOLLOWUP_FROM");
  if (Deno.env.get("BOOKING_FOLLOWUP") !== "on" || !key || !from)
    return json({ ok: true, off: true });
  const now = new Date();
  if (!isSendingTime(now)) return json({ ok: true, sent: 0 });
  try {
    return json({ ok: true, sent: await run({ key, from }, now) });
  } catch (error) {
    console.error(
      "booking_followup failed",
      error instanceof Error ? error.message : String(error),
    );
    return json({ error: "Follow-up failed" }, 500);
  }
});
