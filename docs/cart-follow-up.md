# Unpaid carts and the reminder email

When a shopper on thelabfsj.ca gives their email at the parts checkout and does not pay:

1. A cart of $2,000 or more adds a call task after an hour.
2. After 4 hours, between 8 a.m. and 8 p.m. shop time, they get one email with a link back to their cart. It is at most one email per shopper in 14 days, and none if they have paid for something in that time.

Staff, sales rung up in the shop and carts older than 3 days never get it.

Shopify's own reminder does not cover these carts: it only works for the Online Store checkout.

## Turning the email on

Set `CART_FOLLOWUP` to `on` in Supabase **Edge Functions** → **Secrets**. Anything else stops it. It uses the same `RESEND_API_KEY` as the [booking email](./booking-follow-up.md). Replies go to the shop inbox. The wording is in `supabase/functions/_shared/lab/cartFollowup.ts`.
