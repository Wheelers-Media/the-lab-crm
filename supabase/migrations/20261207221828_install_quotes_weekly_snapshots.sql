create table if not exists install_quotes.weekly_snapshots (
  id bigint generated always as identity primary key,
  taken_at timestamptz not null default now(),
  engine text, years text, package text, jobs int, avg_hrs numeric, min_hrs numeric, max_hrs numeric,
  avg_supplies numeric, avg_coolant numeric, avg_install_cost numeric, avg_parts_plus_install numeric,
  confidence text, orders text
);
alter table install_quotes.weekly_snapshots enable row level security;
comment on table install_quotes.weekly_snapshots is 'Weekly copy of install_quotes.averages so each run can say what changed. Internal only.';
insert into install_quotes.weekly_snapshots (engine, years, package, jobs, avg_hrs, min_hrs, max_hrs, avg_supplies, avg_coolant, avg_install_cost, avg_parts_plus_install, confidence, orders)
select engine, years, package, jobs, avg_hrs, min_hrs, max_hrs, avg_supplies, avg_coolant, avg_install_cost, avg_parts_plus_install, confidence, orders from install_quotes.averages;
