-- Detailing and tint requests from the website are bookings, not quotes. They
-- wait in a new "Didn't finish booking" stage until a time is picked, and the
-- "did not pick a time" call task now covers every channel, not only
-- lead_source 'website'. The deposit reminder task is gone: there has been no
-- booking deposit since December 9, 2026. Existing jobs are left where they are.
-- Schema: supabase/schemas/08_the_lab.sql.

-- The stage list saved in the app's settings: add the stage after Intake
update public.configuration c
set config = jsonb_set(c.config, '{dealStages}', (
  select jsonb_agg(s.stage order by s.pos)
  from (
    select e.stage, e.n::numeric as pos
    from jsonb_array_elements(c.config -> 'dealStages') with ordinality as e(stage, n)
    union all
    select '{"value": "unfinished", "label": "Didn''t finish booking"}'::jsonb,
      coalesce((
        select i.n + 0.5
        from jsonb_array_elements(c.config -> 'dealStages') with ordinality as i(stage, n)
        where i.stage ->> 'value' = 'intake'
      ), 0.5)
  ) s
))
where jsonb_typeof(c.config -> 'dealStages') = 'array'
  and not c.config -> 'dealStages' @> '[{"value": "unfinished"}]';

create or replace function public.lab_sync_pipeline()
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  r record;
  v_deal record;
  v_deal_id bigint;
  v_rows integer;
  v_count integer := 0;
  v_tz constant text := 'America/Dawson_Creek';
  v_sales_id bigint := public.lab_default_sales_id();
begin
  -- 1. A booking for a known customer puts their job in Booked: the open job
  -- they already have, or a new one. Bookings from the last two weeks on, so
  -- past bookings brought in from Google do not fill the board with old jobs.
  for r in
    select a.id, a.contact_id, a.title, a.notes, a.vehicle, a.vehicle_id,
           a.resource, a.source, a.start_at
    from public.appointments a
    where a.contact_id is not null and a.deal_id is null
      and a.status in ('booked', 'completed')
      and a.start_at >= now() - interval '14 days'
    order by a.start_at
  loop
    select d.id, d.stage into v_deal
    from public.deals d
    where d.contact_ids @> array[r.contact_id] and d.archived_at is null
      and d.stage in ('intake', 'unfinished', 'qualified', 'quoted', 'parts_on_the_way', 'ready_to_book', 'booked')
    order by d.updated_at desc
    limit 1;

    if found then
      v_deal_id := v_deal.id;
      update public.appointments set deal_id = v_deal_id where id = r.id;
      if v_deal.stage <> 'booked' then
        update public.deals set stage = 'booked', updated_at = now() where id = v_deal_id;
        insert into public.deal_notes (deal_id, text, date, sales_id)
        values (v_deal_id, 'Moved to Booked automatically: booked for '
          || to_char(r.start_at at time zone v_tz, 'Dy Mon FMDD, FMHH12:MI am') || '.', now(), v_sales_id);
      end if;
    else
      insert into public.deals (name, contact_ids, stage, category, amount, lead_source,
                                vehicle_id, description, expected_closing_date, sales_id, index)
      values (public.lab_job_name(r.title, r.notes, r.vehicle, r.resource),
              array[r.contact_id], 'booked',
              public.lab_job_category(coalesce(r.title, '') || ' ' || coalesce(r.notes, ''), r.resource),
              0,
              case when r.source in ('google', 'manual') then 'calendar' else r.source end,
              r.vehicle_id, nullif(btrim(coalesce(r.notes, '')), ''),
              (r.start_at at time zone v_tz)::date, v_sales_id, 0)
      returning id into v_deal_id;
      update public.appointments set deal_id = v_deal_id where id = r.id;
      insert into public.deal_notes (deal_id, text, date, sales_id)
      values (v_deal_id, 'Started automatically from the booking "' || r.title || '" for '
        || to_char(r.start_at at time zone v_tz, 'Dy Mon FMDD, FMHH12:MI am') || '.', now(), v_sales_id);
    end if;
    v_count := v_count + 1;
  end loop;

  -- 2. A booking deposit paid: the customer's open job is Booked
  for r in
    select o.id, o.contact_id, o.order_number
    from public.orders o
    where o.is_deposit and o.cancelled_at is null and o.contact_id is not null
      and o.ordered_at >= now() - interval '14 days'
  loop
    for v_deal in
      select d.id from public.deals d
      where d.contact_ids @> array[r.contact_id] and d.archived_at is null
        and d.stage in ('intake', 'unfinished', 'qualified', 'quoted')
    loop
      update public.deals set stage = 'booked', updated_at = now() where id = v_deal.id;
      insert into public.deal_notes (deal_id, text, date, sales_id)
      values (v_deal.id, 'Moved to Booked automatically: deposit paid (order '
        || r.order_number || ').', now(), v_sales_id);
      v_count := v_count + 1;
    end loop;
  end loop;

  -- 3. Paid on the booking day or within three days after (a job that takes
  -- a few days is paid at pickup): the customer showed up. Covers past
  -- bookings brought in from Google too, so profiles show them as done.
  update public.appointments a
  set status = 'completed'
  where a.status = 'booked' and a.contact_id is not null and a.start_at < now()
    and exists (
      select 1 from public.orders o
      where o.contact_id = a.contact_id and not o.is_deposit and o.cancelled_at is null
        and (o.ordered_at at time zone v_tz)::date
            between (a.start_at at time zone v_tz)::date
                and (a.start_at at time zone v_tz)::date + 3
    );
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  -- 4. Paid after a visit: the booked job is Converted, with the amount paid
  -- when the job had none, and its visit is marked done
  for r in
    select o.id, o.contact_id, o.order_number, o.ordered_at,
           coalesce(o.subtotal, o.total) as amount, o.total
    from public.orders o
    where not o.is_deposit and o.cancelled_at is null and o.contact_id is not null
      and o.deal_id is null
      and o.ordered_at >= now() - interval '14 days'
    order by o.ordered_at
  loop
    select d.id, d.amount into v_deal
    from public.deals d
    where d.contact_ids @> array[r.contact_id] and d.archived_at is null
      and d.stage = 'booked'
      and exists (
        select 1 from public.appointments a
        where a.deal_id = d.id and a.status in ('booked', 'completed')
          and (a.start_at at time zone v_tz)::date <= (r.ordered_at at time zone v_tz)::date
      )
    order by d.updated_at desc
    limit 1;
    continue when not found;

    update public.orders set deal_id = v_deal.id where id = r.id;
    update public.deals
    set stage = 'won',
        amount = case when coalesce(amount, 0) = 0 then round(r.amount)::bigint else amount end,
        updated_at = now()
    where id = v_deal.id;
    update public.appointments
    set status = 'completed'
    where deal_id = v_deal.id and status = 'booked' and start_at < now();
    insert into public.deal_notes (deal_id, text, date, sales_id)
    values (v_deal.id, 'Moved to Converted automatically: paid $'
      || to_char(r.total, 'FM999,999,990.00') || ' (order ' || r.order_number || ').', now(), v_sales_id);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$function$;

create or replace function public.run_automations()
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  r record;
  v_count integer := 0;
begin
  -- 0. Move jobs through the pipeline from bookings, deposits and payments
  v_count := v_count + public.lab_sync_pipeline();

  -- 1. Quote sent 3+ days ago with no movement: first follow-up
  for r in
    select d.id, d.name, d.contact_ids[1] as contact_id, d.sales_id
    from public.deals d
    where d.stage = 'quoted' and d.archived_at is null
      and d.stage_changed_at < now() - interval '3 days'
  loop
    if public.lab_add_task('quote-follow-up-1', r.id, r.contact_id, 'follow-up',
        'Follow up on quote: ' || r.name, r.sales_id) is not null then
      v_count := v_count + 1;
    end if;
  end loop;

  -- 2. Still no movement 7+ days after the quote: second follow-up
  for r in
    select d.id, d.name, d.contact_ids[1] as contact_id, d.sales_id
    from public.deals d
    where d.stage = 'quoted' and d.archived_at is null
      and d.stage_changed_at < now() - interval '7 days'
      and exists (select 1 from public.automation_log a where a.rule = 'quote-follow-up-1' and a.subject_id = d.id)
  loop
    if public.lab_add_task('quote-follow-up-2', r.id, r.contact_id, 'follow-up',
        'Second follow-up on quote: ' || r.name, r.sales_id) is not null then
      v_count := v_count + 1;
    end if;
  end loop;

  -- 3. Quiet 10+ days after the quote and two follow-ups: suggest Not now
  for r in
    select d.id, d.name, d.contact_ids[1] as contact_id, d.sales_id
    from public.deals d
    where d.stage = 'quoted' and d.archived_at is null
      and d.stage_changed_at < now() - interval '10 days'
      and exists (select 1 from public.automation_log a where a.rule = 'quote-follow-up-2' and a.subject_id = d.id)
  loop
    if public.lab_add_task('quote-not-now', r.id, r.contact_id, 'follow-up',
        'No reply after two follow-ups. Move to Not now? ' || r.name, r.sales_id) is not null then
      v_count := v_count + 1;
    end if;
  end loop;

  -- 4. (Deposit reminders ended with the booking deposit, December 2026)

  -- 5. Website booking request, but no booking after a day (any channel: the
  -- lead source says google or facebook when the visitor came from there)
  for r in
    select d.id, d.name, d.contact_ids[1] as contact_id, d.sales_id
    from public.deals d
    where d.stage = 'unfinished' and d.archived_at is null
      and d.stage_changed_at < now() - interval '1 day'
      and not exists (select 1 from public.appointments a where a.deal_id = d.id)
  loop
    if public.lab_add_task('booking-not-finished', r.id, r.contact_id, 'call',
        'Started booking online but did not pick a time: ' || r.name, r.sales_id) is not null then
      v_count := v_count + 1;
    end if;
  end loop;
  -- They booked after all: nobody needs to call
  update public.tasks t
  set done_date = now()
  from public.automation_log a
  join public.deals d on d.id = a.subject_id
  where a.rule = 'booking-not-finished' and a.task_id = t.id
    and t.done_date is null and d.stage in ('booked', 'won');

  -- 6. Checkout over $2,000 left unpaid for an hour: Eric calls
  for r in
    select c.id, c.contact_id, c.total, c.customer_name
    from public.shopify_checkouts c
    where c.completed_at is null and c.task_id is null and c.total >= 2000
      and c.checkout_updated_at < now() - interval '1 hour'
      and c.checkout_updated_at > now() - interval '14 days'
  loop
    if public.lab_add_task('abandoned-cart', r.id, r.contact_id, 'call',
        'Abandoned cart $' || to_char(r.total, 'FM999,999,990.00') || '. Call about the order.', null) is not null then
      update public.shopify_checkouts set task_id =
        (select a.task_id from public.automation_log a where a.rule = 'abandoned-cart' and a.subject_id = r.id)
      where id = r.id;
      v_count := v_count + 1;
    end if;
  end loop;

  -- 7. Ready for pickup for 2+ days: the customer has not come yet
  for r in
    select d.id, d.name, d.contact_ids[1] as contact_id, d.sales_id
    from public.deals d
    where d.work_status = 'ready' and d.archived_at is null
      and d.work_status_changed_at < now() - interval '2 days'
  loop
    if public.lab_add_task('pickup-reminder', r.id, r.contact_id, 'pickup',
        'Ready for pickup for 2 days. Check when they are coming: ' || r.name, r.sales_id) is not null then
      v_count := v_count + 1;
    end if;
  end loop;

  -- 8. Waiting on parts for 5+ days: check the ETA and tell the customer
  for r in
    select d.id, d.name, d.contact_ids[1] as contact_id, d.sales_id
    from public.deals d
    where d.work_status = 'waiting_parts' and d.archived_at is null
      and d.work_status_changed_at < now() - interval '5 days'
  loop
    if public.lab_add_task('parts-delay', r.id, r.contact_id, 'follow-up',
        'Waiting on parts for 5 days. Check the ETA and update the customer: ' || r.name, r.sales_id) is not null then
      v_count := v_count + 1;
    end if;
  end loop;

  -- 9. Picked up a day ago (within the last month): ask for a Google review
  for r in
    select d.id, d.name, d.contact_ids[1] as contact_id, d.sales_id
    from public.deals d
    where d.work_status = 'picked_up' and d.archived_at is null
      and d.work_status_changed_at < now() - interval '1 day'
      and d.work_status_changed_at > now() - interval '30 days'
  loop
    if public.lab_add_task('review-request', r.id, r.contact_id, 'text',
        'Ask for a Google review: ' || r.name, r.sales_id) is not null then
      v_count := v_count + 1;
    end if;
  end loop;

  -- 10. Parts for an install paid for 10+ days ago and not arrived yet
  for r in
    select d.id, d.name, d.contact_ids[1] as contact_id, d.sales_id
    from public.deals d
    where d.stage = 'parts_on_the_way' and d.archived_at is null
      and d.stage_changed_at < now() - interval '10 days'
  loop
    if public.lab_add_task('parts-on-the-way-check', r.id, r.contact_id, 'follow-up',
        'Parts on the way for 10 days. Check the order and update the customer: ' || r.name, r.sales_id) is not null then
      v_count := v_count + 1;
    end if;
  end loop;

  -- 11. Parts arrived 3+ days ago and no install day picked yet
  for r in
    select d.id, d.name, d.contact_ids[1] as contact_id, d.sales_id
    from public.deals d
    where d.stage = 'ready_to_book' and d.archived_at is null
      and d.stage_changed_at < now() - interval '3 days'
  loop
    if public.lab_add_task('install-booking-follow-up', r.id, r.contact_id, 'follow-up',
        'Parts are in but no install day is booked. Follow up: ' || r.name, r.sales_id) is not null then
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$function$;

-- The follow-up email (supabase/functions/booking_followup), every 15 minutes.
-- The function sends nothing until BOOKING_FOLLOWUP is "on" and RESEND_API_KEY
-- is set, and emails each job once, so an extra call is harmless.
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
        'the-lab-booking-followup',
        '*/15 * * * *',
        $cmd$select net.http_post(
          url := 'https://mxoqwwdpclfkoydfofug.supabase.co/functions/v1/booking_followup',
          headers := '{"Content-Type": "application/json"}'::jsonb,
          body := '{}'::jsonb
        )$cmd$
      );
    exception when others then
      raise notice 'could not schedule booking follow-ups: %', sqlerrm;
    end;
  end if;
end
$do$;
