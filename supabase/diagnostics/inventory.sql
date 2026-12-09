-- READ ONLY. Public schema inventory, no user names/emails/transactions/keys.
-- "No rows" or low usage is NOT proof that a table can be deleted.
with purpose(name,reason) as (values
  ('profiles','KEEP: display/login name and personal settings'),
  ('accounts','KEEP: bank/debit/cash/credit balances and transaction ownership'),
  ('categories','KEEP: transaction categories and budgets'),
  ('transactions','KEEP: financial history and pending review'),
  ('budgets','KEEP: monthly budget feature'),
  ('recurring_transactions','KEEP: recurring transaction rules'),
  ('import_logs','KEEP: import history read by app and written by bank ingestion'),
  ('savings_goals','KEEP: savings goal feature'),
  ('shortcut_devices','KEEP: device permissions, account binding and revocation'),
  ('shortcut_receipts','KEEP: deduplication even after deletion of a transaction'),
  ('username_login_limits','KEEP: prevent password guessing across server instances'),
  ('login_usernames','OPTIONAL CLEANUP: legacy view only; remove after new API deployment and successful real login')
)
select c.relname as object_name,
  case c.relkind when 'r' then 'table' when 'v' then 'view' when 'm' then 'materialized view' end as object_type,
  coalesce(p.reason,'UNKNOWN: investigate dependencies and ownership; do not delete automatically') as purpose,
  c.relrowsecurity as rls_enabled,
  case when c.relkind='r' then pg_size_pretty(pg_total_relation_size(c.oid)) end as size_including_indexes
from pg_class c join pg_namespace n on n.oid=c.relnamespace
left join purpose p on p.name=c.relname
where n.nspname='public' and c.relkind in ('r','v','m')
order by c.relname;

-- Foreign-key relationships: dropping a parent can destroy data or break ingestion.
select child.relname as child_table,parent.relname as parent_table,con.conname as constraint_name
from pg_constraint con join pg_class child on child.oid=con.conrelid
join pg_class parent on parent.oid=con.confrelid join pg_namespace n on n.oid=child.relnamespace
where n.nspname='public' and con.contype='f' order by child.relname,parent.relname;

select p.proname as function_name,pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' order by p.proname;
