-- Restore schema required by wallet/category settings. Apply once after 001.
begin;
alter table public.accounts
  add column kind text not null default 'bank' check (kind in ('bank','cash','credit')),
  add column last_four text not null default '' check (last_four = '' or last_four ~ '^[0-9]{4}$'),
  add column credit_limit numeric(12,2) check (credit_limit >= 0 and credit_limit <= 999999999);
update public.accounts set kind='cash' where name='เงินสด';
alter table public.categories add column icon text not null default 'auto'
  check (icon in ('auto','utensils','coffee','bus','car','shopping-bag','shopping-basket','house','zap',
    'heart-pulse','gamepad-2','graduation-cap','repeat','banknote','briefcase','trending-up','arrow-left-right','more-horizontal'));
update public.categories set icon=case name
  when 'อาหารและเครื่องดื่ม' then 'utensils' when 'การเดินทาง' then 'bus'
  when 'ช้อปปิ้ง' then 'shopping-bag' when 'บิลและที่พัก' then 'house'
  when 'สุขภาพ' then 'heart-pulse' when 'เงินเดือน' then 'banknote'
  when 'งานเสริม' then 'briefcase' else 'more-horizontal' end;
-- Apply defaults to signup seed rows as well as existing rows.
create function public.default_presentation() returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_table_name='accounts' then
    if new.name='เงินสด' and new.kind='bank' then new.kind:='cash'; end if;
  elsif new.icon='auto' then
    new.icon:=case new.name
      when 'อาหารและเครื่องดื่ม' then 'utensils' when 'การเดินทาง' then 'bus'
      when 'ช้อปปิ้ง' then 'shopping-bag' when 'บิลและที่พัก' then 'house'
      when 'สุขภาพ' then 'heart-pulse' when 'เงินเดือน' then 'banknote'
      when 'งานเสริม' then 'briefcase' else 'auto' end;
  end if;
  return new;
end $$;
revoke all on function public.default_presentation() from public, anon, authenticated;
create trigger default_account_presentation before insert on public.accounts for each row execute function public.default_presentation();
create trigger default_category_presentation before insert on public.categories for each row execute function public.default_presentation();
commit;
