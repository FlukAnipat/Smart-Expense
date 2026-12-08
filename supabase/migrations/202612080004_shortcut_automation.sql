-- Capability-scoped ingestion: uses a public Supabase key, NOT service_role.
-- Apply once after migrations 001-003. Raw device tokens and notification text are never stored.
begin;
create table public.shortcut_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  account_id uuid not null,
  last_four text not null check (last_four ~ '^[0-9]{4}$'),
  expense_category_id uuid not null,
  income_category_id uuid not null,
  expense_type text not null default 'expense' check (expense_type = 'expense'),
  income_type text not null default 'income' check (income_type = 'income'),
  max_amount numeric(12,2) not null default 100000 check (max_amount > 0 and max_amount <= 999999999),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '1 year',
  last_used_at timestamptz,
  duplicate_count integer not null default 0,
  foreign key (account_id,user_id) references public.accounts(id,user_id),
  foreign key (expense_category_id,user_id,expense_type) references public.categories(id,user_id,type),
  foreign key (income_category_id,user_id,income_type) references public.categories(id,user_id,type)
);
create table public.shortcut_receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid references public.shortcut_devices(id) on delete set null,
  event_key text not null,
  transaction_id uuid references public.transactions(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(user_id,event_key)
);
create index shortcut_devices_user on public.shortcut_devices(user_id);
create index shortcut_receipts_user_date on public.shortcut_receipts(user_id,created_at desc);
create index shortcut_receipts_device on public.shortcut_receipts(device_id);
alter table public.shortcut_devices enable row level security;
alter table public.shortcut_receipts enable row level security;
create policy own_select on public.shortcut_devices for select to authenticated using ((select auth.uid()) = user_id);
create policy own_select on public.shortcut_receipts for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.shortcut_devices, public.shortcut_receipts from public, anon, authenticated;
-- Hash is a capability-equivalent value: NEVER expose it, even in a select("*") by the owner.
grant select (id,user_id,name,account_id,last_four,expense_category_id,income_category_id,max_amount,active,created_at,expires_at,last_used_at,duplicate_count)
  on public.shortcut_devices to authenticated;
grant select on public.shortcut_receipts to authenticated;

create function public.register_shortcut_device(
  p_name text, p_token_hash text, p_account_id uuid, p_last_four text,
  p_expense_category_id uuid, p_income_category_id uuid, p_max_amount numeric
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); device_id uuid;
begin
  if uid is null then raise exception 'Authentication required' using errcode='28000'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text || ':shortcut',0));
  if (select count(*) from public.shortcut_devices where user_id=uid and active and expires_at>now()) >= 5 then
    raise exception 'เชื่อมต่อได้ไม่เกิน 5 อุปกรณ์ กรุณาปิดอุปกรณ์เก่าก่อน';
  end if;
  if not exists(select 1 from public.accounts where id=p_account_id and user_id=uid and kind='bank'
    and (last_four='' or last_four=p_last_four)) then
    raise exception 'เลือกบัญชีธนาคารของคุณและเลขท้ายให้ตรงกัน';
  end if;
  -- Category ownership/type is enforced again by composite FKs.
  insert into public.shortcut_devices(user_id,name,token_hash,account_id,last_four,expense_category_id,income_category_id,max_amount)
    values(uid,btrim(p_name),p_token_hash,p_account_id,p_last_four,p_expense_category_id,p_income_category_id,p_max_amount)
    returning id into device_id;
  return device_id;
end $$;
revoke all on function public.register_shortcut_device(text,text,uuid,text,uuid,uuid,numeric) from public, anon;
grant execute on function public.register_shortcut_device(text,text,uuid,text,uuid,uuid,numeric) to authenticated;

create function public.revoke_shortcut_device(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  update public.shortcut_devices set active=false where id=p_id and user_id=auth.uid();
  if not found then raise exception 'ไม่พบอุปกรณ์ของคุณ'; end if;
end $$;
revoke all on function public.revoke_shortcut_device(uuid) from public, anon;
grant execute on function public.revoke_shortcut_device(uuid) to authenticated;

create function public.receive_shortcut_notification(p_token_hash text, p_event jsonb, p_dry_run boolean default false)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  device public.shortcut_devices%rowtype;
  uid uuid;
  event_type text;
  event_amount numeric;
  event_date date;
  event_time text;
  canonical text;
  txn uuid;
  stamp date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid token' using errcode='28000';
  end if;
  -- Row lock serializes concurrent retries and device revocation.
  select * into device from public.shortcut_devices where token_hash=p_token_hash and active and expires_at>now() for update;
  if not found then raise exception 'Invalid token' using errcode='28000'; end if;
  uid := device.user_id;
  -- Same-user advisory lock also protects cross-device rate and dedup checks.
  perform pg_advisory_xact_lock(hashtextextended(uid::text || ':shortcut-receive',0));
  if jsonb_typeof(p_event) is distinct from 'object' then raise exception 'ข้อมูลแจ้งเตือนไม่ถูกต้อง'; end if;
  event_type := p_event->>'type';
  if event_type is null or event_type not in ('income','expense') then raise exception 'ประเภทรายการไม่ถูกต้อง'; end if;
  if coalesce(p_event->>'amount','') !~ '^[0-9]+(\.[0-9]{1,2})?$' then raise exception 'จำนวนเงินไม่ถูกต้อง'; end if;
  event_amount := (p_event->>'amount')::numeric;
  if event_amount <= 0 or event_amount > device.max_amount then raise exception 'ยอดเงินเกินวงเงินนำเข้าต่อรายการที่คุณตั้งไว้'; end if;
  if coalesce(p_event->>'last_four','') <> device.last_four then raise exception 'เลขท้ายบัญชีไม่ตรงอุปกรณ์ที่เชื่อมไว้ ไม่บันทึก'; end if;
  if coalesce(p_event->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'วันที่ไม่ถูกต้อง'; end if;
  begin event_date := (p_event->>'date')::date;
  exception when others then raise exception 'วันที่ไม่ถูกต้อง'; end;
  if event_date < stamp-31 or event_date > stamp then raise exception 'วันที่ต้องอยู่ในช่วง 31 วันที่ผ่านมาและไม่เป็นอนาคต'; end if;
  event_time := p_event->>'time';
  if event_time is null or event_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'เวลาไม่ถูกต้อง'; end if;
  -- Do not trust a caller-supplied fingerprint. Derive it from normalized event fields.
  canonical := 'ktb-v1:' || md5(device.last_four || '|' || event_type || '|' ||
    to_char(event_amount,'FM999999999.00') || '|' || event_date::text || '|' || event_time);
  if exists(select 1 from public.shortcut_receipts where user_id=uid and event_key=canonical) then
    if not coalesce(p_dry_run,false) then
      update public.shortcut_devices set duplicate_count=duplicate_count+1,last_used_at=now() where id=device.id;
    end if;
    return 'duplicate';
  end if;
  if (select count(*) from public.shortcut_receipts where user_id=uid and created_at>now()-interval '24 hours') >= 200 then
    raise exception 'เกินขีดจำกัด 200 รายการต่อ 24 ชั่วโมง';
  end if;
  if coalesce(p_dry_run,false) then return 'validated'; end if;
  insert into public.transactions(user_id,type,amount,category_id,account_id,date,note,source,import_key)
    values(uid,event_type,event_amount,
      case when event_type='income' then device.income_category_id else device.expense_category_id end,
      device.account_id,event_date,'กรุงไทย · ' || case when event_type='income' then 'เงินเข้า' else 'เงินออก' end || ' · ' || event_time,
      'text','shortcut:' || canonical)
    returning id into txn;
  insert into public.shortcut_receipts(user_id,device_id,event_key,transaction_id) values(uid,device.id,canonical,txn);
  insert into public.import_logs(user_id,source,count) values(uid,'text',1);
  update public.shortcut_devices set last_used_at=now() where id=device.id;
  return 'saved';
end $$;
revoke all on function public.receive_shortcut_notification(text,jsonb,boolean) from public;
grant execute on function public.receive_shortcut_notification(text,jsonb,boolean) to anon, authenticated;
commit;
