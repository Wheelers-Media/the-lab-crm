// Keeps online booking to 2 drop-offs a day per department (rules in
// _shared/lab/bookingHolds.ts). Called every 5 minutes by pg_cron (migration
// 20261210120000_booking_holds.sql): reads the Detailing Bay and Vehicle
// Customization calendars, then adds or removes "Booked up" holds on the
// "THE LAB | Booking holds" calendar, which is the only calendar Cal.com checks
// for conflicts. It takes no input and only touches events it made itself, so
// it needs no login and a stray or repeated call does nothing new.
//
// Function secrets: GOOGLE_SERVICE_ACCOUNT_JSON (shared with
// google_calendar_sync). The holds calendar id is built in; set
// GOOGLE_CALENDAR_HOLDS_ID only if the calendar is ever replaced. The calendar
// must be shared with the service account with "Make changes to events".
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  holdEvent,
  planHolds,
  shopWeekdays,
  wantedHolds,
} from "../_shared/lab/bookingHolds.ts";
import { recordEvent, finishEvent } from "../_shared/lab/crm.ts";
import {
  accessToken,
  google,
  GoogleHttp,
  listEvents,
} from "../_shared/lab/googleApi.ts";
import {
  type CalendarEvent,
  LAB_CALENDARS,
  parseServiceAccount,
} from "../_shared/lab/googleCalendar.ts";

const SOURCE = "booking_holds";
// "THE LAB | Booking holds". Calendar ids are not secrets; the env var can override it.
const HOLDS_CALENDAR_ID =
  "c_23ae80da571c158820438909a2b5e504627d7667dd43628fdfc8577a64595cef@group.calendar.google.com";
// Cal.com takes bookings up to 60 days out; a little extra costs nothing
const DAYS_AHEAD = 65;
const DAY_MS = 86_400_000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const run = async () => {
  const holdsId = Deno.env.get("GOOGLE_CALENDAR_HOLDS_ID") || HOLDS_CALENDAR_ID;
  const account = parseServiceAccount(
    Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON"),
  );
  if (!holdsId || !account) return { configured: false };

  const token = await accessToken(account);
  const now = new Date();
  const timeMin = new Date(now.getTime() - DAY_MS).toISOString();
  const timeMax = new Date(now.getTime() + DAYS_AHEAD * DAY_MS).toISOString();

  const events: CalendarEvent[] = [];
  for (const calendar of LAB_CALENDARS) {
    const id = Deno.env.get(calendar.envKey) || calendar.id;
    const items = await listEvents(token, id, timeMin, timeMax);
    events.push(
      ...items.map((event) => ({ event, resource: calendar.resource })),
    );
  }
  const existing = await listEvents(token, holdsId, timeMin, timeMax);

  const plan = planHolds(
    wantedHolds(shopWeekdays(now, DAYS_AHEAD), events),
    existing,
  );
  const path = `/calendars/${encodeURIComponent(holdsId)}/events`;
  for (const id of plan.remove) {
    try {
      await google(token, `${path}/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch (error) {
      // Already gone is fine
      if (!(error instanceof GoogleHttp && [404, 410].includes(error.status)))
        throw error;
    }
  }
  for (const hold of plan.create) {
    await google(token, path, {
      method: "POST",
      body: JSON.stringify(holdEvent(hold)),
    });
  }
  return {
    configured: true,
    added: plan.create.length,
    removed: plan.remove.length,
  };
};

Deno.serve(async () => {
  try {
    const result = await run();
    // Log only runs that changed something, so the log is not flooded
    if (result.configured && (result.added || result.removed)) {
      const id = await recordEvent({
        source: SOURCE,
        eventType: "update",
        payload: result,
      });
      if (id) await finishEvent(id, "processed");
    }
    return json(result);
  } catch (error) {
    const message = errorText(error);
    const id = await recordEvent({ source: SOURCE, eventType: "update" }).catch(
      () => null,
    );
    if (id) await finishEvent(id, "failed", message);
    return json({ error: message }, 500);
  }
});
