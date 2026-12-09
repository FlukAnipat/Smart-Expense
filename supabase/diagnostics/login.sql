-- READ ONLY. Run in Supabase SQL Editor. Returns counts/flags, no passwords,
-- email addresses, names, keys or tokens. Does not change schema or user data.
select 'profiles' as check_name, to_regclass('public.profiles') is not null as passed
union all select 'profiles.username', exists(select 1 from information_schema.columns
  where table_schema='public' and table_name='profiles' and column_name='username')
union all select 'name_sync_trigger', exists(select 1 from pg_trigger
  where tgrelid=to_regclass('public.profiles') and tgname='derive_profile_username' and tgenabled<>'D')
union all select 'normalize_name_function', to_regprocedure('public.normalize_login_name(text)') is not null
union all select 'login_limit_function', to_regprocedure('public.consume_username_login(text)') is not null
union all select 'profile_name_function', to_regprocedure('public.set_login_username(text)') is not null
union all select 'profiles_rls', coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.profiles')),false);

select count(*) as auth_accounts,
  count(*) filter(where email_confirmed_at is not null) as email_confirmed_accounts
from auth.users;

select count(*) as profiles,
  count(*) filter(where nullif(btrim(full_name),'') is null) as missing_display_name,
  count(*) filter(where u.id is null) as orphan_profiles
from public.profiles p left join auth.users u on u.id=p.user_id;

select count(*) as auth_without_profile
from auth.users u left join public.profiles p on p.user_id=u.id where p.user_id is null;

-- Safe even if the username column is missing (inspect via JSON, not direct SQL reference).
select count(*) filter(where nullif(to_jsonb(p)->>'username','') is null) as missing_login_key,
  count(*) filter(where nullif(to_jsonb(p)->>'username','') is distinct from
    nullif(lower(btrim(regexp_replace(full_name,E'[ \\t\\r\\n\\f\\v]+',' ','g'))),'')) as mismatched_login_key
from public.profiles p;

select count(*) as duplicate_display_name_groups from (
  select lower(btrim(regexp_replace(full_name,E'[ \\t\\r\\n\\f\\v]+',' ','g')))
  from public.profiles where btrim(full_name)<>'' group by 1 having count(*)>1
) duplicates;

select c.relname, case c.relkind when 'v' then 'view (no duplicate storage)' when 'r' then 'table' else c.relkind::text end as relation_type
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in ('profiles','login_usernames','username_login_limits');
