-- Apply after 006. Display name IS the login name; no separate username setup.
-- Existing passwords, email addresses and financial data are unchanged.
begin;
lock table public.profiles in share row exclusive mode;
create or replace function public.normalize_login_name(p_name text) returns text
language sql immutable set search_path=''
as $$ select lower(btrim(regexp_replace(p_name,E'[ \\t\\r\\n\\f\\v]+',' ','g'))) $$;
revoke all on function public.normalize_login_name(text) from public,anon;
grant execute on function public.normalize_login_name(text) to authenticated,service_role;

-- Do not pick an arbitrary owner when two existing display names collide.
do $$ begin
  if exists(
    select 1 from public.profiles
    group by coalesce(nullif(public.normalize_login_name(full_name),''),username)
    having coalesce(nullif(public.normalize_login_name(full_name),''),username) is not null and count(*)>1
  ) then
    raise exception 'มีชื่อที่แสดงซ้ำกัน กรุณาแก้ชื่อผ่านอีเมลให้ไม่ซ้ำก่อนรัน 007 ระบบยังไม่เปลี่ยนข้อมูล';
  end if;
end $$;
alter table public.profiles drop constraint if exists profiles_username_check;
-- Replace the old ASCII-only lookup constraint; allow Thai display names and spaces.
-- Drop/recreate only our own index inside the locked transaction to permit safe key swaps.
drop index if exists public.profiles_username_unique;
update public.profiles set
  full_name=coalesce(nullif(btrim(regexp_replace(full_name,E'[ \\t\\r\\n\\f\\v]+',' ','g')),''),username,''),
  username=coalesce(nullif(public.normalize_login_name(full_name),''),username);
create unique index profiles_username_unique on public.profiles(username) where username is not null;

create or replace function public.derive_profile_username() returns trigger
language plpgsql set search_path=''
as $$
begin
  new.full_name:=btrim(regexp_replace(new.full_name,E'[ \\t\\r\\n\\f\\v]+',' ','g'));
  if new.full_name<>'' then
    if char_length(new.full_name)>80 or new.full_name like '%@%' or new.full_name ~ '[[:cntrl:]]' then
      raise exception 'ชื่อที่แสดงต้องมี 1–80 ตัวอักษร และไม่มี @ หรืออักขระควบคุม';
    end if;
    new.username:=public.normalize_login_name(new.full_name);
  else
    -- Preserve email-only users who have not chosen a name yet.
    new.username:=null;
  end if;
  return new;
end $$;
revoke all on function public.derive_profile_username() from public,anon,authenticated;
create or replace trigger derive_profile_username before insert or update of full_name,username on public.profiles
  for each row execute function public.derive_profile_username();

-- Legacy clients can still call this RPC, but now it changes the ONE shared name.
create or replace function public.set_login_username(p_username text) returns void
language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid(); name text:=btrim(regexp_replace(p_username,E'[ \\t\\r\\n\\f\\v]+',' ','g'));
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if name is null or char_length(name) not between 1 and 80 or name like '%@%' or name ~ '[[:cntrl:]]' then
    raise exception 'ชื่อที่แสดงต้องมี 1–80 ตัวอักษร และไม่มี @ หรืออักขระควบคุม';
  end if;
  update public.profiles set full_name=name where user_id=uid;
  if not found then raise exception 'ไม่พบข้อมูลผู้ใช้ กรุณาเข้าสู่ระบบด้วยอีเมลเดิม'; end if;
exception when unique_violation then raise exception 'ชื่อนี้ใช้แล้ว กรุณาใช้ชื่ออื่น';
end $$;
revoke all on function public.set_login_username(text) from public,anon;
grant execute on function public.set_login_username(text) to authenticated;
commit;
