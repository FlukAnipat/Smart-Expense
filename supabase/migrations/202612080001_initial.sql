-- Smart Expense / PostgreSQL / Supabase Free
-- Run once on a NEW Supabase project using SQL Editor or `supabase db push`.
begin;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  currency text not null default 'THB' check (currency = 'THB'),
  created_at timestamptz not null default now()
);
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  initial_balance numeric(12,2) not null default 0 check (abs(initial_balance) <= 999999999),
  color text not null default '#176b52' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, name)
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  type text not null check (type in ('income', 'expense')),
  color text not null default '#176b52' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  unique (id, user_id, type),
  unique (user_id, name, type)
);
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  amount numeric(12,2) not null check (amount > 0 and amount <= 999999999),
  category_id uuid not null,
  account_id uuid not null,
  date date not null check (date between '2000-01-01' and '2100-12-31'),
  note text not null default '' check (char_length(note) <= 500),
  source text not null default 'manual' check (source in ('manual', 'text', 'csv', 'recurring')),
  import_key text check (char_length(import_key) <= 200),
  created_at timestamptz not null default now(),
  foreign key (category_id, user_id, type) references public.categories(id, user_id, type),
  foreign key (account_id, user_id) references public.accounts(id, user_id),
  unique (user_id, import_key)
);
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null,
  category_type text not null default 'expense' check (category_type = 'expense'),
  month date not null check (extract(day from month) = 1 and month between '2000-01-01' and '2100-12-01'),
  amount numeric(12,2) not null check (amount > 0 and amount <= 999999999),
  created_at timestamptz not null default now(),
  foreign key (category_id, user_id, category_type) references public.categories(id, user_id, type),
  unique (user_id, category_id, month)
);
create table public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  amount numeric(12,2) not null check (amount > 0 and amount <= 999999999),
  category_id uuid not null,
  account_id uuid not null,
  note text not null default '' check (char_length(note) <= 500),
  start_date date not null check (start_date between '2000-01-01' and '2100-12-31'),
  next_due date not null check (next_due >= start_date and next_due <= '2101-01-31'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (category_id, user_id, type) references public.categories(id, user_id, type),
  foreign key (account_id, user_id) references public.accounts(id, user_id)
);
create table public.import_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('text', 'csv')),
  count integer not null check (count between 1 and 500),
  created_at timestamptz not null default now()
);

create index transactions_user_date on public.transactions(user_id, date desc, id);
create index transactions_account on public.transactions(account_id, user_id);
create index transactions_category on public.transactions(category_id, user_id, type);
create index budgets_user_month on public.budgets(user_id, month);
create index recurring_user_due on public.recurring_transactions(user_id, next_due) where active;
create index recurring_account on public.recurring_transactions(account_id, user_id);
create index recurring_category on public.recurring_transactions(category_id, user_id, type);
create index import_logs_user on public.import_logs(user_id, created_at desc);

-- RLS is not optional: even requests made directly with the public browser key are isolated.
do $$
declare t text;
begin
  foreach t in array array['profiles','accounts','categories','transactions','budgets','recurring_transactions','import_logs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own_select on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy own_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy own_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy own_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(user_id, full_name)
    values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80));
  insert into public.accounts(user_id, name, color)
    values (new.id, 'เงินสด', '#d79950'), (new.id, 'บัญชีธนาคาร', '#176b52');
  insert into public.categories(user_id, name, type, color) values
    (new.id, 'อาหารและเครื่องดื่ม', 'expense', '#edaa69'),
    (new.id, 'การเดินทาง', 'expense', '#729fdb'),
    (new.id, 'ช้อปปิ้ง', 'expense', '#ba92cc'),
    (new.id, 'บิลและที่พัก', 'expense', '#e18791'),
    (new.id, 'สุขภาพ', 'expense', '#60b2a1'),
    (new.id, 'รายจ่ายอื่น ๆ', 'expense', '#a4abb7'),
    (new.id, 'เงินเดือน', 'income', '#2e9977'),
    (new.id, 'งานเสริม', 'income', '#6e93c1'),
    (new.id, 'รายรับอื่น ๆ', 'income', '#b3a261');
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- SECURITY INVOKER preserves RLS, and user_id is always derived from the verified JWT.
-- A malformed item, duplicate key, or invalid reference rolls back the entire import.
create function public.insert_transactions(items jsonb, import_source text default null)
returns integer language plpgsql security invoker set search_path = ''
as $$
declare
  item jsonb;
  uid uuid := auth.uid();
  inserted integer := 0;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'Items must be an array'; end if;
  if jsonb_array_length(items) not between 1 and 500 then raise exception 'Expected 1-500 items'; end if;
  if import_source is not null and import_source not in ('text','csv') then raise exception 'Invalid import source'; end if;
  for item in select value from jsonb_array_elements(items)
  loop
    if (item->>'amount')::numeric <> round((item->>'amount')::numeric, 2) then raise exception 'Only two decimal places supported'; end if;
    if coalesce(item->>'source', 'manual') not in ('manual','text','csv') then raise exception 'Invalid transaction source'; end if;
    if import_source is not null and (item->>'source') is distinct from import_source then raise exception 'Source mismatch'; end if;
    insert into public.transactions(user_id, type, amount, category_id, account_id, date, note, source, import_key)
    values (uid, item->>'type', (item->>'amount')::numeric, (item->>'category_id')::uuid,
      (item->>'account_id')::uuid, (item->>'date')::date, coalesce(item->>'note', ''),
      coalesce(item->>'source','manual'), nullif(item->>'import_key',''));
    inserted := inserted + 1;
  end loop;
  if import_source is not null then
    insert into public.import_logs(user_id, source, count) values (uid, import_source, inserted);
  end if;
  return inserted;
end;
$$;
revoke all on function public.insert_transactions(jsonb, text) from public, anon;
grant execute on function public.insert_transactions(jsonb, text) to authenticated;

-- Manual catch-up, not a paid scheduler. Advisory + row lock + unique import key prevent races.
create function public.process_recurring(until_date date)
returns integer language plpgsql security invoker set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  rule public.recurring_transactions%rowtype;
  due date;
  first_next date;
  anchor integer;
  cycles integer;
  affected integer;
  inserted integer := 0;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if until_date is null or until_date > (now() at time zone 'Asia/Bangkok')::date or until_date > '2100-12-31' then
    raise exception 'Cannot generate future transactions';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  for rule in select * from public.recurring_transactions
    where user_id = uid and active and next_due <= until_date order by id for update
  loop
    due := rule.next_due; cycles := 0; anchor := extract(day from rule.start_date)::integer;
    while due <= until_date and cycles < 120
    loop
      insert into public.transactions(user_id,type,amount,category_id,account_id,date,note,source,import_key)
        values (uid,rule.type,rule.amount,rule.category_id,rule.account_id,due,rule.note,'recurring',
          'recurring:' || rule.id::text || ':' || due::text)
        on conflict (user_id, import_key) do nothing;
      get diagnostics affected = row_count;
      inserted := inserted + affected;
      first_next := (date_trunc('month', due) + interval '1 month')::date;
      due := first_next + (least(anchor, extract(day from (first_next + interval '1 month - 1 day'))::integer) - 1);
      cycles := cycles + 1;
    end loop;
    update public.recurring_transactions set next_due = due where id = rule.id and user_id = uid;
  end loop;
  return inserted;
end;
$$;
revoke all on function public.process_recurring(date) from public, anon;
grant execute on function public.process_recurring(date) to authenticated;

-- Publish only user-owned tables. Subscriptions remain subject to SELECT RLS.
do $$
declare t text;
begin
  foreach t in array array['accounts','categories','transactions','budgets','recurring_transactions','import_logs']
  loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
commit;
