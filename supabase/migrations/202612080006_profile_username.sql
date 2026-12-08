-- Apply after 005. Consolidate application identity in profiles.
-- Supabase Auth remains responsible for email and password hashes.
begin;
alter table public.profiles add column if not exists username text
  check(username is null or username ~ '^[a-z0-9][a-z0-9_.-]{2,29}$');
create unique index if not exists profiles_username_unique on public.profiles(username) where username is not null;

-- Copy and verify every old username BEFORE removing its redundant storage.
-- Keep the old API working during rolling deployment using a read-only compatibility view.
do $$ begin
  if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='login_usernames' and c.relkind='r') then
    if exists(select 1 from public.login_usernames u join public.profiles p on p.user_id=u.user_id
      where p.username is not null and p.username<>u.username) then
      raise exception 'username เดิมกับ profiles ไม่ตรงกัน หยุดเพื่อป้องกันข้อมูลสูญหาย';
    end if;
    update public.profiles p set username=u.username from public.login_usernames u
      where p.user_id=u.user_id and p.username is null;
    if exists(select 1 from public.login_usernames u left join public.profiles p on p.user_id=u.user_id
      where p.user_id is null or p.username is distinct from u.username) then
      raise exception 'ย้าย username ไม่ครบ หยุดเพื่อป้องกันข้อมูลสูญหาย';
    end if;
    drop table public.login_usernames;
  end if;
end $$;

create or replace view public.login_usernames with (security_invoker=true) as
  select user_id,username from public.profiles where username is not null;
revoke all on public.login_usernames from public,anon,authenticated;
grant select on public.login_usernames to authenticated,service_role;
grant select(user_id,username) on public.profiles to service_role;
create or replace function public.set_login_username(p_username text) returns void
language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid(); normalized text:=lower(btrim(p_username));
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if normalized is null or normalized !~ '^[a-z0-9][a-z0-9_.-]{2,29}$' then
    raise exception 'ใช้ a-z, 0-9, จุด ขีดกลาง หรือขีดล่าง 3–30 ตัว เริ่มด้วยตัวอักษรหรือตัวเลข';
  end if;
  update public.profiles set username=normalized where user_id=uid;
  if not found then raise exception 'ไม่พบข้อมูลผู้ใช้ กรุณาตรวจบัญชีเดิมก่อน'; end if;
exception when unique_violation then raise exception 'ชื่อนี้ใช้ไม่ได้ กรุณาเลือกชื่ออื่น';
end $$;
revoke all on function public.set_login_username(text) from public,anon;
grant execute on function public.set_login_username(text) to authenticated;
commit;
