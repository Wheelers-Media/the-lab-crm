-- The unpaid cart email (supabase/functions/cart_followup), every 15 minutes.
-- The function sends nothing until CART_FOLLOWUP is "on" and RESEND_API_KEY is
-- set, and emails each cart once, so an extra call is harmless.
do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_extension where extname = 'pg_net') then
    begin
      perform cron.schedule(
        'the-lab-cart-followup',
        '*/15 * * * *',
        $cmd$select net.http_post(
          url := 'https://mxoqwwdpclfkoydfofug.supabase.co/functions/v1/cart_followup',
          headers := '{"Content-Type": "application/json"}'::jsonb,
          body := '{}'::jsonb
        )$cmd$
      );
    exception when others then
      raise notice 'could not schedule cart follow-ups: %', sqlerrm;
    end;
  end if;
end
$do$;
