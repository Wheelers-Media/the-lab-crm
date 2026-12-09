create view install_quotes.averages with (security_invoker = true) as
select engine, years, package,
  count(*) jobs,
  round(avg(labour_hrs),1) avg_hrs, min(labour_hrs) min_hrs, max(labour_hrs) max_hrs,
  round(avg(supplies_amt),2) avg_supplies, round(avg(coolant_amt),2) avg_coolant,
  round(avg(install_cost),2) avg_install_cost, min(install_cost) min_install_cost, max(install_cost) max_install_cost,
  round(avg(parts_amt),2) avg_parts, round(avg(parts_amt+install_cost),2) avg_parts_plus_install,
  case when count(*)=1 then 'One job: guide only' when count(*)<=3 then 'Low' when count(*)<=7 then 'Medium' else 'Good' end confidence,
  max(ordered_at)::date last_job,
  string_agg(order_number, ', ' order by ordered_at) orders
from install_quotes.job_costs where qualifies
group by engine, years, package;
comment on view install_quotes.averages is 'Installed-cost averages by truck and package, qualifying jobs only. Internal; not for customers until Eric approves.';

create view install_quotes.addon_effects with (security_invoker = true) as
with f as (
  select engine, years, package, order_number, labour_hrs, install_cost, a.addon, a.has
  from install_quotes.job_costs j,
  lateral (values ('CCV delete',has_ccv),('CP4 kit',has_cp4),('Grid heater',has_grid_heater),('Trans tune',has_trans_tune),
                  ('Muffler',has_muffler),('Downpipe',has_downpipe),('CAN bus plug',has_can_bus),('Tip/elbow',has_tip),
                  ('Monitor',has_monitor),('Fuel filter',has_fuel_filter),('Turbo',has_turbo),('Leveling kit',has_leveling),
                  ('Trans pan',has_trans_pan),('SOTF switch',has_sotf),('Delete pipe (vs full exhaust)',has_delete_pipe)) a(addon,has)
  where qualifies
)
select engine, years, package, addon,
  count(*) filter (where has) jobs_with, count(*) filter (where not has) jobs_without,
  round(avg(labour_hrs) filter (where has),1) avg_hrs_with,
  round(avg(labour_hrs) filter (where not has),1) avg_hrs_without,
  round(avg(labour_hrs) filter (where has) - avg(labour_hrs) filter (where not has),1) hrs_difference
from f group by engine, years, package, addon
having count(*) filter (where has)>0 and count(*) filter (where not has)>0;
comment on view install_quotes.addon_effects is 'Labour hours with vs without each add-on, same truck and package. A hint, not proof: small samples.';
