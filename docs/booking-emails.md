# Booking confirmation and reminder

Every customer with an email on file gets two emails about a visit, however it was booked (website, Google Calendar or the CRM):

1. **Confirmation**, within 15 minutes of the booking reaching the CRM.
2. **Reminder**, from 10 a.m. the day before. Left out when they booked that same day.

Both give the day, time and address. Detailing visits also ask for personal belongings to be taken out and mention the $25 removal charge. Website bookings show the package, the starting price and a link to change or cancel.

A second visit within 36 hours counts as the same job and sends nothing. For a visit kept in Google Calendar, the calendar is checked first, so a moved or deleted event never sends the old time. A visit typed into Google Calendar reaches the CRM the next time someone opens the CRM.

## Customers with only a phone number

Texts are not automatic. At 10:30 a.m. on weekdays, phones with morning alerts on are told who to text about the next workday. Open the booking and tap **Text reminder**: the message opens filled in, ready to send.

## Turning the emails off

Set `BOOKING_NOTICES` to `off` in Supabase **Edge Functions** → **Secrets**. The emails use the same `RESEND_API_KEY` and `BOOKING_FOLLOWUP_FROM` as the [unfinished booking email](./booking-follow-up.md). Replies go to the shop inbox. The wording is in `supabase/functions/_shared/lab/bookingNotices.ts`, and for the text in `src/components/atomic-crm/calendar/visitText.ts`.
