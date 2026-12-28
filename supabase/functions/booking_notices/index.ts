// Emails a customer when their visit is booked and again the day before,
// however it was booked (Cal.com, Google Calendar or the CRM), as long as there
// is an email on file. Called every 15 minutes by pg_cron (migration
// 20261228230000_booking_notices.sql). It needs no login: it takes no input,
// and each email is claimed in automation_log before it goes out, so a stray or
// repeated call sends nothing twice.
//
// Function secrets, shared with booking_followup:
//   RESEND_API_KEY, BOOKING_FOLLOWUP_FROM   nothing is sent without both
//   BOOKING_NOTICES                         optional: "off" stops the emails
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  isSameJob,
  noticeEmail,
  type NoticeKind,
  NOTICE_RULES,
  noticesDue,
  type NoticeVisit,
  realEmail,
  SAME_JOB_HOURS,
} from "../_shared/lab/bookingNotices.ts";
import { addDealNote } from "../_shared/lab/crm.ts";
import { accessToken, google } from "../_shared/lab/googleApi.ts";
import {
  GOOGLE_PREFIX,
  type GoogleEvent,
  LAB_CALENDARS,
  parseServiceAccount,
} from "../_shared/lab/googleCalendar.ts";
import { sendEmail } from "../_shared/lab/resend.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";

const HOUR_MS = 3_600_000;

type Visit = NoticeVisit & {
  source: string;
  external_id: string | null;
  deal_id: number | null;
  resource: string | null;
  notes: string | null;
  contacts: {
    first_name: string | null;
    email_jsonb: Array<{ email: string }> | null;
  } | null;
  vehicles: {
    year: number | null;
    make: string | null;
    model: string | null;
  } | null;
};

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

/** Marks an email as sent for a visit; false when it already was. */
const claim = async (kind: NoticeKind, visitId: number): Promise<boolean> =>
  (
    await rows<{ id: number }>(
      supabaseAdmin
        .from("automation_log")
        .upsert(
          { rule: NOTICE_RULES[kind], subject_id: visitId },
          { onConflict: "rule,subject_id", ignoreDuplicates: true },
        )
        .select("id"),
    )
  ).length > 0;

const release = (kind: NoticeKind, visitId: number) =>
  supabaseAdmin
    .from("automation_log")
    .delete()
    .match({ rule: NOTICE_RULES[kind], subject_id: visitId });

/**
 * Whether a visit kept in Google Calendar is still there at the same time. The
 * CRM only hears of a move or a cancellation when somebody opens it, which can
 * be days later, so the calendar itself is asked before a customer is told.
 */
const isCurrent = async (visit: Visit): Promise<boolean> => {
  if (visit.source === "calcom") return true; // kept in step by webhook
  if (!visit.external_id?.startsWith(GOOGLE_PREFIX)) return true; // CRM only
  const calendar = LAB_CALENDARS.find((c) => c.resource === visit.resource);
  try {
    const account = parseServiceAccount(
      Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON"),
    );
    if (!account || !calendar) return false;
    const calendarId = Deno.env.get(calendar.envKey) || calendar.id;
    const eventId = visit.external_id.slice(GOOGLE_PREFIX.length);
    const event = (await google(
      await accessToken(account),
      `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    )) as GoogleEvent | null;
    return (
      event != null &&
      event.status !== "cancelled" &&
      Date.parse(event.start?.dateTime ?? "") === Date.parse(visit.start_at)
    );
  } catch (error) {
    console.error(
      "booking_notices could not check the calendar",
      visit.id,
      error instanceof Error ? error.message : String(error),
    );
    return false;
  }
};

const emailFor = (kind: NoticeKind, visit: Visit) => {
  const isCalcom = visit.source === "calcom";
  const v = visit.vehicles;
  return noticeEmail(kind, {
    firstName: visit.contacts?.first_name ?? null,
    // Only a vehicle on file: the calendar's vehicle line is a staff note
    vehicle: v ? [v.year, v.make, v.model].filter(Boolean).join(" ") : null,
    resource: visit.resource,
    startAt: visit.start_at,
    notes: isCalcom ? visit.notes : null,
    changeLink:
      isCalcom && visit.external_id
        ? `https://cal.com/booking/${encodeURIComponent(visit.external_id)}?changes=true`
        : null,
  });
};

const send = async (
  kind: NoticeKind,
  visit: Visit,
  to: string,
  config: { key: string; from: string },
): Promise<boolean> => {
  if (!(await claim(kind, visit.id))) return false;
  if (!(await isCurrent(visit))) {
    await release(kind, visit.id);
    return false;
  }
  try {
    await sendEmail({
      ...config,
      to,
      idempotencyKey: `${NOTICE_RULES[kind]}-${visit.id}`,
      email: emailFor(kind, visit),
    });
  } catch (error) {
    await release(kind, visit.id);
    console.error(
      "booking_notices failed",
      kind,
      visit.id,
      error instanceof Error ? error.message : String(error),
    );
    return false;
  }
  if (visit.deal_id != null)
    await addDealNote(
      visit.deal_id,
      kind === "reminder"
        ? "Reminder email sent for tomorrow's visit."
        : "Booking confirmation email sent.",
    );
  return true;
};

const run = async (config: { key: string; from: string }, now: Date) => {
  const visits = await rows<Visit>(
    supabaseAdmin
      .from("appointments")
      .select(
        "id, contact_id, deal_id, source, external_id, resource, status, start_at, created_at, notes, contacts(first_name, email_jsonb), vehicles(year, make, model)",
      )
      .in("status", ["booked", "completed"])
      .gte(
        "start_at",
        new Date(now.getTime() - SAME_JOB_HOURS * HOUR_MS).toISOString(),
      ),
  );
  let sent = 0;
  for (const visit of visits) {
    const to = realEmail(visit.contacts?.email_jsonb);
    if (!to) continue;
    const due = noticesDue(visit, now);
    if (!due.length || isSameJob(visit, visits)) continue;
    for (const kind of due) {
      if (await send(kind, visit, to, config)) sent += 1;
    }
  }
  return sent;
};

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("BOOKING_FOLLOWUP_FROM");
  if (Deno.env.get("BOOKING_NOTICES") === "off" || !key || !from)
    return json({ ok: true, off: true });
  try {
    return json({ ok: true, sent: await run({ key, from }, new Date()) });
  } catch (error) {
    console.error(
      "booking_notices failed",
      error instanceof Error ? error.message : String(error),
    );
    return json({ error: "Booking emails failed" }, 500);
  }
});
