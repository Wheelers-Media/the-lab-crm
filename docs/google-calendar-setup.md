# Connecting the shop's Google calendars to THE LAB CRM

What this turns on:

- **Google to CRM**: events typed into **THE LAB | Detailing Bay** or **THE LAB | Vehicle Customization** show on the CRM calendar (and count towards bay capacity). The vehicle line and the notes come along, and a phone number in the notes links the customer when it matches a contact.
- **Changes follow**: a time moved or an event cancelled in Google updates the CRM.
- **CRM to Google**: an appointment added in the CRM is put on the right calendar. A time edit or a cancellation made in the CRM follows to Google. When both sides were edited, the later edit wins.
- **Cal.com is left alone**: Cal.com already writes its bookings to these calendars and tells the CRM by webhook ([calcom-setup.md](calcom-setup.md)). Those events are recognised and not imported twice.

Left out on purpose: whole-day entries (such as "Dolly maintenance") take no bay time, so they are not appointments. The Calendar screen says how many it left out.

## One-time setup (about 10 minutes)

The CRM reads and writes the calendars as a **service account**: a robot Google user that never expires and needs no sign-in screen.

1. **Google Cloud**: open [console.cloud.google.com](https://console.cloud.google.com), pick or create a project (for example "THE LAB CRM") and, under **APIs & Services** → **Library**, enable **Google Calendar API**.
2. **Service account**: **IAM & Admin** → **Service accounts** → **Create service account**. Name it `the-lab-crm`. It needs no project roles. Open it, then **Keys** → **Add key** → **Create new key** → **JSON**. A file downloads. Keep it private: it is the password.
3. **Share both calendars with it**: in Google Calendar, signed in as `info@luxxautomotiveboutique.com`, open each of the two calendars → **Settings and sharing** → **Share with specific people** → **Add people**. Paste the service account's email (the `client_email` in the JSON file, like `the-lab-crm@your-project.iam.gserviceaccount.com`) and set **Make changes to events**.
4. **Give the CRM the key**: in the Supabase dashboard, **Edge Functions** → **Secrets**, add:

   | Name | Value |
   |---|---|
   | `GOOGLE_SERVICE_ACCOUNT_JSON` | the whole contents of the JSON file (or that file base64-encoded) |
   | `CRM_URL` | optional: `https://the-lab-crm.vercel.app`, put in event notes as a link back |

5. Open the CRM **Calendar**. The line under the title should read "Synced 9:14 a.m.". Use the **Google Calendar** button to sync again.

The calendar ids are built in. If a calendar is ever replaced, set `GOOGLE_CALENDAR_DETAILING_ID` or `GOOGLE_CALENDAR_ERIC_ID` to the new calendar's id (**Settings and sharing** → **Integrate calendar** → **Calendar ID**).

## How it behaves

- It runs when someone opens the Calendar (unless it ran in the last five minutes) and when **Google Calendar** is pressed. Nothing runs in the background, so a change made in Google appears in the CRM the next time the Calendar is opened or synced.
- It looks one week back and 120 days ahead.
- **THE LAB | Detailing Bay** events become Detailing Bay appointments; **THE LAB | Vehicle Customization** events become Eric appointments.
- An appointment that began in Google is owned by Google: edit it there. An appointment that began in the CRM can be edited in either place.
- Click a booking on the Calendar to open it: the customer's phone, email and history, the notes typed in Google, and **Open in Google Calendar** to jump to the event itself.
- Each run is logged in the `integration_events` table (source `google_calendar`), with the error if one failed.

## If something is wrong

| The Calendar says | What it means |
|---|---|
| Not connected yet | `GOOGLE_SERVICE_ACCOUNT_JSON` is not set on the Supabase project. |
| Google refused the service account key | The Google Calendar API is not enabled for that project, or the key was deleted. Make a new JSON key. |
| Google cannot open this calendar | That calendar is not shared with the service account email, or it was shared as "See all event details" only. Share it with **Make changes to events**. |

## Online booking stops at 2 a day (booking holds)

Christine and Eric type most jobs straight into Google as 8 to 9 a.m. If Cal.com checked those calendars, one such entry would close both drop-off times for the day. Instead, Cal.com checks only a third calendar, **THE LAB | Booking holds**, and the CRM keeps it filled in:

- Every 5 minutes, the `booking_holds` function counts the jobs in the 8 to 9 a.m. window on each department's calendar. Entries typed by hand count, and so do Cal.com bookings.
- It then adds 15-minute "Booked up" events to the holds calendar, so each department shows just the drop-offs it has left out of 2. Detailing drop-offs are 8:00 and 8:30; Eric's are 8:15 and 8:45.
- A long entry (4 hours or more, such as "Closed") across the window closes that department for the day. Cancelled entries, whole-day entries and entries marked Free count for nothing.
- Hand-typed jobs are never changed, and a third job can still be added by hand. The function only adds or removes its own events on the holds calendar.

Setup, once:

1. In Google Calendar, create a calendar called **THE LAB | Booking holds**. Share it with the service account's email with **Make changes to events**, like the other two. Hide it from your own view if you like; it only exists for Cal.com.
2. The calendar id is built in. If the calendar is ever replaced, set `GOOGLE_CALENDAR_HOLDS_ID` in Supabase **Edge Functions** → **Secrets** to the new id (**Settings and sharing** → **Integrate calendar** → **Calendar ID**).
3. In Cal.com, on both **Detailing Drop-off** and **Consultations & Service**, open **Availability** → **Check for conflicts**, keep **Link**, and turn on only **THE LAB | Booking holds**.

Runs that add or remove holds are logged in `integration_events` (source `booking_holds`), with the error if one failed.
