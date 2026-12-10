// Google Calendar API calls shared by the edge functions (google_calendar_sync,
// booking_holds). Network code only; the rules live in googleCalendar.ts and
// bookingHolds.ts so vitest can run them without a network.
import {
  GoogleFailure,
  type GoogleEvent,
  type ServiceAccount,
  signedAssertion,
} from "./googleCalendar.ts";

export const API = "https://www.googleapis.com/calendar/v3";

export class GoogleHttp extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const accessToken = async (account: ServiceAccount): Promise<string> => {
  const assertion = await signedAssertion(
    account,
    Math.floor(Date.now() / 1000),
  );
  const res = await fetch(account.token_uri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    throw new GoogleFailure(
      `Google refused the service account key (${body.error_description ?? body.error ?? res.status}). Check that the Google Calendar API is enabled and that the key is still active.`,
    );
  }
  return body.access_token as string;
};

export const google = async (
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<Record<string, unknown> | null> => {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new GoogleHttp(
      res.status,
      (body as { error?: { message?: string } }).error?.message ??
        res.statusText,
    );
  }
  return body as Record<string, unknown>;
};

export const listEvents = async (
  token: string,
  calendarId: string,
  timeMin: string,
  timeMax: string,
): Promise<GoogleEvent[]> => {
  const events: GoogleEvent[] = [];
  let pageToken: string | undefined;
  do {
    const query = new URLSearchParams({
      singleEvents: "true",
      showDeleted: "true",
      maxResults: "250",
      timeMin,
      timeMax,
    });
    if (pageToken) query.set("pageToken", pageToken);
    const page = await google(
      token,
      `/calendars/${encodeURIComponent(calendarId)}/events?${query}`,
    );
    events.push(...((page?.items as GoogleEvent[] | undefined) ?? []));
    pageToken = page?.nextPageToken as string | undefined;
  } while (pageToken && events.length < 2000);
  return events;
};
