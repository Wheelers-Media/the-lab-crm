# Connecting Cal.com to THE LAB CRM

What this turns on:

- **Bookings**: every booking on `cal.com/the-lab/detailing-drop-off` and `cal.com/the-lab/eric-services` lands on the CRM calendar, moves the customer's job to Booked and adds a drop-off task.
- **Reschedules and cancellations**: the calendar slot and the task follow the booking. Within 15 minutes of a cancellation, a job with no other visit moves out of Booked and gets a "Booking cancelled. Call to rebook" task.

## Webhook

In Cal.com: **Settings** → **Developer** → **Webhooks** → **New**.

| Field | Value |
|---|---|
| Subscriber URL | `https://<project-ref>.supabase.co/functions/v1/calcom_webhook` |
| Secret | the same value as the `CALCOM_WEBHOOK_SECRET` secret on the Supabase project |
| Triggers | **Booking Created**, **Booking Rescheduled**, **Booking Cancelled** |

`<project-ref>` is in the Supabase dashboard URL (`supabase.com/dashboard/project/<project-ref>`).

Use Cal.com's **Ping test** to check the URL and secret. A ping answers `ok` and creates nothing.

Every delivery is logged in the `integration_events` table (source `calcom`), with the error if one failed.
