do $$ declare d text; begin
  d := pg_get_viewdef('install_quotes.job_costs'::regclass);
  if position('2019-2024 cummins|' in d) = 0 then raise exception 'pattern not found'; end if;
  d := replace(d, '2019-2024 cummins|', '2019-2024[^|]*cummins|');
  execute 'create or replace view install_quotes.job_costs with (security_invoker = true) as ' || d;
end $$;
