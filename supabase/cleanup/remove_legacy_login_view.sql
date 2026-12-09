-- OPTIONAL: only AFTER 007, deployment of the profiles-based API/UI,
-- and successful real username login. This is NOT a fix for missing Vercel env.
-- No CASCADE. Refuses to drop a table containing original user data.
begin;
do $$ begin
  if to_regprocedure('public.derive_profile_username()') is null
    or not exists(select 1 from pg_trigger where tgrelid=to_regclass('public.profiles')
      and tgname='derive_profile_username' and tgenabled<>'D') then
    raise exception 'ต้องติดตั้ง 007 และทดสอบล็อกอินก่อนลบ view เดิม';
  end if;
  if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='login_usernames' and c.relkind<>'v') then
    raise exception 'login_usernames ยังไม่ใช่ view หยุดเพื่อป้องกันข้อมูลสูญหาย';
  end if;
end $$;
drop view if exists public.login_usernames;
commit;
