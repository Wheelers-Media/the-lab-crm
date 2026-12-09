do $$ declare d text; begin
  d := pg_get_viewdef('install_quotes.job_costs'::regclass);
  if position('''powerstroke|f250|ford''' in d) = 0 then raise exception 'pattern not found'; end if;
  d := replace(d, '''powerstroke|f250|ford''', '''powerstroke|f250''');
  execute 'create or replace view install_quotes.job_costs with (security_invoker = true) as ' || d;
end $$;
