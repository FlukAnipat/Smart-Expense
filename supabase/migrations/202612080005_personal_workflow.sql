-- Apply after 004. Safe to rerun BEFORE 006; preserves completed reviews and usernames.
-- After 006, do not rerun this historical migration: login_usernames is then a view.
begin;
-- Backfill only when introducing the column, NEVER reset reviewed rows on a retry.
do $$ begin
  if not exists(select 1 from information_schema.columns
    where table_schema='public' and table_name='transactions' and column_name='needs_review') then
    alter table public.transactions add column needs_review boolean not null default false;
    update public.transactions set needs_review=true where import_key like 'shortcut:%';
  end if;
end $$;
create index if not exists transactions_pending_review on public.transactions(user_id,date desc) where needs_review;
create or replace function public.flag_shortcut_review() returns trigger language plpgsql set search_path=''
as $$ begin
  if new.import_key like 'shortcut:%' then new.needs_review:=true; end if;
  return new;
end $$;
revoke all on function public.flag_shortcut_review() from public,anon,authenticated;
create or replace trigger flag_shortcut_review before insert on public.transactions
  for each row execute function public.flag_shortcut_review();

-- Atomic bulk edit, preserving amount/date/account and all ownership constraints.
create or replace function public.review_transactions(p_ids uuid[],p_category_id uuid,p_note text default null)
returns integer language plpgsql security invoker set search_path=''
as $$
declare uid uuid:=auth.uid(); category_type text; affected integer; expected integer;
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if p_ids is null or cardinality(p_ids) not between 1 and 200 or array_position(p_ids,null) is not null then
    raise exception 'เลือกครั้งละ 1–200 รายการ';
  end if;
  select count(distinct x) into expected from unnest(p_ids) x;
  if expected<>cardinality(p_ids) then raise exception 'รายการซ้ำ'; end if;
  if p_note is not null and char_length(p_note)>500 then raise exception 'รายละเอียดต้องไม่เกิน 500 ตัวอักษร'; end if;
  select type into category_type from public.categories where id=p_category_id and user_id=uid;
  if not found then raise exception 'ไม่พบหมวดหมู่ของคุณ'; end if;
  -- Lock before validating; a concurrent editor cannot change the rows in between.
  perform id from public.transactions where id=any(p_ids) and user_id=uid for update;
  if (select count(*) from public.transactions where id=any(p_ids) and user_id=uid
      and needs_review and type=category_type)<>expected then
    raise exception 'รายการเปลี่ยนไปแล้ว หรือประเภทรายการไม่ตรงหมวด กรุณาโหลดใหม่';
  end if;
  update public.transactions set category_id=p_category_id,
    note=case when p_note is null then note else btrim(p_note) end,needs_review=false
    where id=any(p_ids) and user_id=uid and needs_review and type=category_type;
  get diagnostics affected=row_count;
  return affected;
end $$;
revoke all on function public.review_transactions(uuid[],uuid,text) from public,anon;
grant execute on function public.review_transactions(uuid[],uuid,text) to authenticated;

-- No anonymous username→email lookup. Only the backend can resolve login aliases.
create table if not exists public.login_usernames (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check(username ~ '^[a-z0-9][a-z0-9_.-]{2,29}$')
);
alter table public.login_usernames enable row level security;
revoke all on public.login_usernames from public,anon,authenticated;
grant select on public.login_usernames to authenticated;
grant select on public.login_usernames to service_role;
do $$ begin
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='login_usernames' and policyname='own_username') then
    create policy own_username on public.login_usernames for select to authenticated using((select auth.uid())=user_id);
  end if;
end $$;
create or replace function public.set_login_username(p_username text) returns void
language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid(); normalized text:=lower(btrim(p_username));
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if normalized is null or normalized !~ '^[a-z0-9][a-z0-9_.-]{2,29}$' then
    raise exception 'ใช้ a-z, 0-9, จุด ขีดกลาง หรือขีดล่าง 3–30 ตัว เริ่มด้วยตัวอักษรหรือตัวเลข';
  end if;
  insert into public.login_usernames(user_id,username) values(uid,normalized)
    on conflict(user_id) do update set username=excluded.username;
exception when unique_violation then raise exception 'ชื่อนี้ใช้ไม่ได้ กรุณาเลือกชื่ออื่น';
end $$;
revoke all on function public.set_login_username(text) from public,anon;
grant execute on function public.set_login_username(text) to authenticated;

-- Durable per-IP login throttling across serverless instances. Hashes only, never raw IP/password.
create table if not exists public.username_login_limits (
  key_hash text primary key check(key_hash ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null,
  attempts integer not null
);
create index if not exists username_login_limits_window on public.username_login_limits(window_start);
alter table public.username_login_limits enable row level security;
revoke all on public.username_login_limits from public,anon,authenticated;
create or replace function public.consume_username_login(p_key_hash text) returns boolean
language plpgsql security definer set search_path=''
as $$
declare n integer;
begin
  delete from public.username_login_limits where window_start<now()-interval '1 day';
  insert into public.username_login_limits(key_hash,window_start,attempts) values(p_key_hash,now(),1)
    on conflict(key_hash) do update set
      attempts=case when username_login_limits.window_start<now()-interval '15 minutes' then 1 else username_login_limits.attempts+1 end,
      window_start=case when username_login_limits.window_start<now()-interval '15 minutes' then now() else username_login_limits.window_start end
    returning attempts into n;
  return n<=10;
end $$;
revoke all on function public.consume_username_login(text) from public,anon,authenticated;
grant execute on function public.consume_username_login(text) to service_role;
commit;
