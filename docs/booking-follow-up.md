# Unfinished bookings and the follow-up email

Detailing and tint have a known price, so the website never files them as quotes. A request goes to **Didn't finish booking** and moves to **Booked** by itself when the customer picks a time (Cal.com or the shop calendar). Quotes stay in **Intake**.

If they pick no time:

1. After 2 hours, between 8 a.m. and 8 p.m. shop time, they get one email with a link that reopens their booking on the website. One email per booking, and at most one a week per customer.
2. After a day, the CRM adds a call task. It closes itself if they book.

Jobs moved into the stage by hand are never emailed. Nor is anything older than 3 days.

## Turning the email on

The email is off until all three secrets are set in Supabase **Edge Functions** → **Secrets**:

| Secret | Value |
| --- | --- |
| `RESEND_API_KEY` | A sending key from resend.com |
| `BOOKING_FOLLOWUP_FROM` | The sender, on a domain verified in Resend, e.g. `THE LAB <bookings@thelabfsj.ca>` |
| `BOOKING_FOLLOWUP` | `on` |

Set `BOOKING_FOLLOWUP` to anything else to stop the emails. Replies go to the shop inbox. The wording is in `supabase/functions/_shared/lab/bookingFollowup.ts`.
