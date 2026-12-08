-- Run in SQL Editor on a TEST project after the migration.
-- Entire fixture is rolled back; creates no permanent users or financial data.
begin;
insert into auth.users(id, raw_user_meta_data) values
  ('10000000-0000-4000-8000-000000000001', '{"full_name":"RLS test A"}'),
  ('10000000-0000-4000-8000-000000000002', '{"full_name":"RLS test B"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

do $$
declare
  own_account uuid;
  own_category uuid;
  count_before integer;
begin
  if (select count(*) from public.profiles) <> 1 then raise exception 'FAIL: cross-user profile visibility'; end if;
  if (select count(*) from public.accounts) <> 2 then raise exception 'FAIL: cross-user account visibility'; end if;
  select id into own_account from public.accounts limit 1;
  select id into own_category from public.categories where type = 'expense' limit 1;
  begin
    insert into public.accounts(user_id,name) values ('10000000-0000-4000-8000-000000000002','Injected');
    raise exception 'FAIL: cross-user insert allowed';
  exception when insufficient_privilege then null;
  end;
  update public.accounts set name = 'hacked' where user_id = '10000000-0000-4000-8000-000000000002';
  if found then raise exception 'FAIL: cross-user update'; end if;
  delete from public.accounts where user_id = '10000000-0000-4000-8000-000000000002';
  if found then raise exception 'FAIL: cross-user delete'; end if;
  begin
    insert into public.transactions(user_id,type,amount,account_id,category_id,date)
    values (auth.uid(),'income',100,own_account,own_category,current_date);
    raise exception 'FAIL: wrong category type allowed';
  exception when foreign_key_violation then null;
  end;
  perform public.insert_transactions(jsonb_build_array(jsonb_build_object(
    'type','expense','amount',100,'category_id',own_category,'account_id',own_account,
    'date',current_date,'source','text','import_key','test-key'
  )), 'text');
  if (select count(*) from public.import_logs) <> 1 then raise exception 'FAIL: missing import log'; end if;
  select count(*) into count_before from public.transactions;
  begin
    perform public.insert_transactions(jsonb_build_array(
      jsonb_build_object('type','expense','amount',50,'category_id',own_category,'account_id',own_account,'date',current_date,'source','text','import_key','fresh'),
      jsonb_build_object('type','expense','amount',100,'category_id',own_category,'account_id',own_account,'date',current_date,'source','text','import_key','test-key')
    ), 'text');
    raise exception 'FAIL: duplicate accepted';
  exception when unique_violation then null;
  end;
  if (select count(*) from public.transactions) <> count_before then raise exception 'FAIL: partial import committed'; end if;
  raise notice 'PASS: RLS visibility, ownership, type checks, duplicate prevention and atomic import';
end $$;

reset role;
-- FK ownership test with IDs known to the server (not relying only on hidden SELECT rows).
do $$
declare a uuid; c uuid;
begin
  select id into a from public.accounts where user_id = '10000000-0000-4000-8000-000000000002' limit 1;
  select id into c from public.categories where user_id = '10000000-0000-4000-8000-000000000001' and type = 'expense' limit 1;
  begin
    insert into public.transactions(user_id,type,amount,account_id,category_id,date)
      values ('10000000-0000-4000-8000-000000000001','expense',100,a,c,current_date);
    raise exception 'FAIL: cross-user account reference allowed';
  exception when foreign_key_violation then null;
  end;
  raise notice 'PASS: composite foreign key ownership';
end $$;
rollback;
