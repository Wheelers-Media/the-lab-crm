-- Keep online booking to 2 drop-offs a day per department
-- (supabase/functions/booking_holds). Runs every 5 minutes; the function does
-- nothing until GOOGLE_CALENDAR_HOLDS_ID is set, and a repeated call changes
-- nothing, so an extra run is harmless.
do $do$
begin
  begin
    create extension if not exists pg_cron with schema pg_catalog;
    create extension if not exists pg_net with schema extensions;
  exception when others then
    raise notice 'pg_cron or pg_net not available: %', sqlerrm;
  end;
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_extension where extname = 'pg_net') then
    begin
      perform cron.schedule(
        'the-lab-booking-holds',
        '*/5 * * * *',
        $cmd$select net.http_post(
          url := 'https://mxoqwwdpclfkoydfofug.supabase.co/functions/v1/booking_holds',
          headers := '{"Content-Type": "application/json"}'::jsonb,
          body := '{}'::jsonb
        )$cmd$
      );
    exception when others then
      raise notice 'could not schedule booking holds: %', sqlerrm;
    end;
  end if;
end
$do$;
