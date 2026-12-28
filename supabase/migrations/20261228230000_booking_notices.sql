-- Booking confirmation and day-before emails (supabase/functions/booking_notices),
-- every 15 minutes.
-- The function sends nothing once BOOKING_NOTICES is "off" or without a Resend
-- key, and sends each email once per visit, so an extra call is harmless.
do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_extension where extname = 'pg_net') then
    begin
      perform cron.schedule(
        'the-lab-booking-notices',
        '*/15 * * * *',
        $cmd$select net.http_post(
          url := 'https://mxoqwwdpclfkoydfofug.supabase.co/functions/v1/booking_notices',
          headers := '{"Content-Type": "application/json"}'::jsonb,
          body := '{}'::jsonb
        )$cmd$
      );
    exception when others then
      raise notice 'could not schedule booking emails: %', sqlerrm;
    end;
  end if;
end
$do$;
