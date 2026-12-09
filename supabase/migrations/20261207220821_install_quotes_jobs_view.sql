create schema if not exists install_quotes;
revoke all on schema install_quotes from anon, authenticated;
comment on schema install_quotes is 'Internal: installed-cost dataset for diesel power package / delete install quotes, built from public.orders. Not for customers until Eric approves. Delete items are off-road and sanctioned racing use only.';
create or replace view install_quotes.jobs with (security_invoker = true) as
with li as (
  select o.order_number, o.ordered_at, o.source, o.subtotal, o.total, coalesce(o.refunded_amount,0) refunded,
         e->>'name' as name, coalesce((e->>'quantity')::numeric,1) qty, coalesce((e->>'price')::numeric,0) price
  from public.orders o, jsonb_array_elements(o.line_items) e
  where o.cancelled_at is null and coalesce(o.is_deposit,false)=false
), c as (
  select *, qty*price amt,
    case
      when name ~* 'mechanical shop rate|shop rate' then 'labour'
      when name ~* 'shop suppl' then 'supplies'
      when name ~* 'coolant|antifreeze|50/50' then 'coolant'
      when name ~* 'credit|unlock|send-in|E42' then 'tune_extra'
      when name ~* 'custom (engine )?tuning|support pack|ccs support|tuning support|ecm and tcm|limited support' then 'tune'
      when name ~* 'transmission tun|68rfe trans|aisin trans' then 'trans_tune'
      when name ~* 'delete pipe' then 'delete_pipe'
      when name ~* 'downpipe back' then 'exhaust_dp'
      when name ~* '(\d"|\d”) exhaust|exhaust with muffler' and name !~* 'tip|clamp|elbow' then 'exhaust'
      when name ~* 'downpipe' then 'downpipe'
      when name ~* 'egr delete' then 'egr'
      when name ~* 'ccv delete' then 'ccv'
      when name ~* 'cp4' then 'cp4'
      when name ~* 'grid heater' then 'grid_heater'
      when name ~* 'can ?bus' then 'can_bus'
      when name ~* 'muffler|silencer' then 'muffler'
      when name ~* 'exhaust tip|elbow|exhaust clamp|v band|exhaust pipe' then 'tip_elbow'
      when name ~* 'sotf' then 'sotf'
      when name ~* 'monitor|insight' then 'monitor'
      when name ~* 'filter assembly' then 'fuel_filter'
      when name ~* 'turbo' then 'turbo'
      when name ~* 'level' then 'leveling'
      when name ~* 'transmission pan' then 'trans_pan'
      when name ~* 'resonator|map sensor|intake' then 'other_diesel'
      else 'unrelated' end as cls
  from li
), j as (
  select order_number, min(ordered_at) ordered_at, min(source) source, min(subtotal) subtotal, min(refunded) refunded,
    string_agg(name, ' | ') names,
    sum(case when cls='labour' then amt/125.0 else 0 end) labour_hrs,
    coalesce(sum(amt) filter (where cls='labour'),0) labour_amt,
    coalesce(sum(amt) filter (where cls='supplies'),0) supplies_amt,
    coalesce(sum(amt) filter (where cls='coolant'),0) coolant_amt,
    coalesce(sum(qty) filter (where cls='coolant'),0) coolant_jugs,
    coalesce(sum(amt) filter (where cls not in ('labour','supplies','coolant','unrelated')),0) parts_amt,
    coalesce(sum(amt) filter (where cls='unrelated'),0) unrelated_amt,
    bool_or(cls='tune') has_tune, bool_or(cls='trans_tune' or (cls='tune' and name ~* 'tcm|trans')) has_trans_tune,
    bool_or(cls='delete_pipe') has_delete_pipe, bool_or(cls in ('exhaust','exhaust_dp')) has_exhaust,
    max(case when cls in ('exhaust','exhaust_dp') then substring(name from '(\d)["”]') end) exhaust_in,
    bool_or(cls='exhaust' and name ~* 'with muffler') or bool_or(cls='muffler') has_muffler,
    bool_or(cls in ('downpipe','exhaust_dp')) has_downpipe, bool_or(cls='egr') has_egr, bool_or(cls='ccv') has_ccv,
    bool_or(cls='cp4') has_cp4, bool_or(cls='grid_heater') has_grid_heater, bool_or(cls='can_bus') has_can_bus,
    bool_or(cls='tip_elbow') has_tip, bool_or(cls='sotf') has_sotf, bool_or(cls='monitor') has_monitor,
    bool_or(cls='fuel_filter') has_fuel_filter, bool_or(cls='turbo') has_turbo, bool_or(cls='leveling') has_leveling,
    bool_or(cls='trans_pan') has_trans_pan, bool_or(cls='tune_extra') has_ecm_unlock_or_credits,
    bool_or(cls='other_diesel') has_other_diesel,
    bool_or(cls not in ('labour','supplies','coolant','unrelated')) has_diesel
  from c group by order_number
), p as (
  select j.*,
    case
      when names ~* 'powerstroke|f250|ford' then 'Ford 6.7 Powerstroke'
      when names ~* 'duramax|l5p' then 'GM 6.6 Duramax'
      when names ~* 'cummins' then 'Ram 6.7 Cummins' end as engine,
    case
      when names ~* 'powerstroke|f250|ford' then case
        when names ~* '2023-2026[^|]*(powerstroke|f250)|ccs support' then '2023-2026'
        when names ~* '2020-2022[^|]*(powerstroke|f250)' then '2020-2022'
        when names ~* '2011-2019[^|]*powerstroke' then '2011-2019'
        else 'year not on order' end
      when names ~* 'duramax|l5p' then case
        when names ~* '2024-2026[^|]*(duramax|l5p)' then 'L5P 2024-2026'
        when names ~* '2011-201[56][^|]*duramax' then 'LML 2011-2016'
        when names ~* '2017-2019[^|]*(l5p|duramax)' then 'L5P 2017-2019'
        when names ~* '2020-2023[^|]*(l5p|duramax)|2020\+ duramax' then 'L5P 2020-2023'
        else 'L5P 2017-2023' end
      when names ~* 'cummins' then case
        when names ~* '2019-2024 cummins|2022-2024[^|]*cummins' then '2019-2024'
        when names ~* '2010-2018 cummins' then '2010-2018'
        when names ~* '2007\.5-2009 cummins' then '2007.5-2009'
        when names ~* '2013-2021[^|]*cummins|2010-2021[^|]*cummins' then '2013-2021'
        else 'year not on order' end end as years
  from j
)
select p.*,
  case
    when has_tune and (has_exhaust or has_delete_pipe) and has_egr then 'Full delete (tune + exhaust + EGR)'
    when has_tune and (has_exhaust or has_delete_pipe) then 'Tune + exhaust'
    when has_tune and has_egr then 'Tune + EGR'
    when has_tune then 'Tune only'
    when (has_exhaust or has_delete_pipe) and has_egr then 'Exhaust + EGR, no tune'
    when has_egr or has_ccv then 'EGR/CCV only'
    when has_exhaust or has_delete_pipe then 'Exhaust only'
    else 'Other diesel work' end as package,
  case when has_delete_pipe then 'Delete pipe'
       when has_exhaust then coalesce(exhaust_in,'?')||'" exhaust'||case when has_downpipe then ' + downpipe' else '' end
       else null end as exhaust_type,
  labour_amt + supplies_amt + coolant_amt as install_cost,
  (labour_hrs>0 and supplies_amt>0) as qualifies
from p where has_diesel and labour_hrs>0 and engine is not null;
comment on view install_quotes.jobs is 'One row per shop order with diesel parts and labour. qualifies = has labour AND shop supplies (Eric''s rule).';
