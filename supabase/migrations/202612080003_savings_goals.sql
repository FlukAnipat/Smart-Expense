begin;
create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  target_amount numeric(12,2) not null check (target_amount > 0 and target_amount <= 999999999),
  saved_amount numeric(12,2) not null default 0 check (saved_amount >= 0 and saved_amount <= 999999999),
  plan_mode text not null default 'date' check (plan_mode in ('date','daily')),
  target_date date not null check (target_date between '2000-01-01' and '2100-12-31'),
  daily_amount numeric(12,2) not null default 0 check (daily_amount >= 0 and daily_amount <= 999999999),
  created_at timestamptz not null default now(),
  check (plan_mode <> 'daily' or daily_amount > 0)
);
create index savings_goals_user on public.savings_goals(user_id);
alter table public.savings_goals enable row level security;
revoke all on public.savings_goals from public, anon;
grant select,insert,update,delete on public.savings_goals to authenticated;
create policy own_rows on public.savings_goals for all to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.savings_goals;
  end if;
end $$;
commit;
