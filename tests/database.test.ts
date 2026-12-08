import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// Real PostgreSQL engine in WASM. Only auth and publication infrastructure is stubbed;
// production tables, PL/pgSQL, RLS, constraints and RPCs are executed unchanged.
describe('PostgreSQL schema and tenant isolation', () => {
  let db: PGlite
  beforeAll(async () => {
    db = new PGlite()
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
      grant usage on schema auth, public to authenticated, anon;
      grant execute on function auth.uid() to authenticated, anon;
    `)
    const sql = readFileSync('supabase/migrations/202612080001_initial.sql', 'utf8')
    // Realtime publication is a Supabase infrastructure concern, unavailable in embedded PG.
    await db.exec(sql.slice(0, sql.indexOf('-- Publish only user-owned tables.')) + '\ncommit;')
    await db.exec(readFileSync('supabase/migrations/202612080002_account_appearance.sql', 'utf8'))
    await db.exec(readFileSync('supabase/migrations/202612080003_savings_goals.sql', 'utf8'))
  })
  afterAll(async () => { await db?.close() })
  it('passes adversarial RLS, FK, atomic import and duplicate checks', async () => {
    await expect(db.exec(readFileSync('supabase/tests/security.sql', 'utf8'))).resolves.toBeDefined()
  })
  it('executes monthly catch-up exactly once, clamps February and restores day 31', async () => {
    await db.exec(`
      begin;
      insert into auth.users(id) values ('20000000-0000-4000-8000-000000000001');
      set local role authenticated;
      select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000001', true);
      insert into public.recurring_transactions(user_id,type,amount,category_id,account_id,start_date,next_due,note)
        select auth.uid(),'expense',99.99,c.id,a.id,'2020-01-31','2020-01-31','monthly test'
        from public.categories c cross join public.accounts a where c.type='expense' limit 1;
    `)
    const first = await db.query<{ count: number }>(`select public.process_recurring('2020-03-31') as count`)
    expect(first.rows[0].count).toBe(3)
    const dates = await db.query<{ date: string }>(`select date::text from public.transactions order by date`)
    expect(dates.rows.map(r => r.date)).toEqual(['2020-01-31', '2020-02-29', '2020-03-31'])
    const second = await db.query<{ count: number }>(`select public.process_recurring('2020-03-31') as count`)
    expect(second.rows[0].count).toBe(0)
    const next = await db.query<{ next_due: string }>(`select next_due::text from public.recurring_transactions`)
    expect(next.rows[0].next_due).toBe('2020-04-30')
    await db.exec('rollback;')
  })
  it('blocks anonymous reads of financial tables', async () => {
    await db.exec('begin; set local role anon;')
    try {
      await expect(db.query('select * from public.transactions')).rejects.toMatchObject({ code: '42501' })
    } finally { await db.exec('rollback;') }
  })
  it('isolates savings goals and rejects negative savings', async () => {
    await db.exec(`begin;
      insert into auth.users(id) values ('50000000-0000-4000-8000-000000000001'),('50000000-0000-4000-8000-000000000002');
      insert into public.savings_goals(user_id,name,target_amount,target_date) values ('50000000-0000-4000-8000-000000000002','private',30000,'2027-01-01');
      set local role authenticated;
      select set_config('request.jwt.claim.sub','50000000-0000-4000-8000-000000000001',true);
      do $$ begin
        if exists(select 1 from public.savings_goals) then raise exception 'Cross-user goals visible'; end if;
        begin
          insert into public.savings_goals(user_id,name,target_amount,target_date) values ('50000000-0000-4000-8000-000000000002','attack',100,'2027-01-01');
          raise exception 'Cross-user insert allowed';
        exception when insufficient_privilege then null; end;
        begin
          insert into public.savings_goals(user_id,name,target_amount,saved_amount,target_date) values (auth.uid(),'negative',100,-1,'2027-01-01');
          raise exception 'Negative savings accepted';
        exception when check_violation then null; end;
      end $$;
      rollback;`)
  })
  it('validates wallet presentation metadata and persists explicit Lucide icon names', async () => {
    await db.exec(`
      begin;
      insert into auth.users(id) values ('40000000-0000-4000-8000-000000000001');
      set local role authenticated;
      select set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000001', true);
    `)
    const cash = await db.query<{ kind: string }>(`select kind from public.accounts where name='เงินสด'`)
    expect(cash.rows[0].kind).toBe('cash')
    const icon = await db.query<{ icon: string }>(`select icon from public.categories where name='อาหารและเครื่องดื่ม'`)
    expect(icon.rows[0].icon).toBe('utensils')
    await db.exec(`
      do $$ begin
        begin
          insert into public.accounts(user_id,name,kind,last_four,credit_limit) values(auth.uid(),'bad','credit','12345',20000);
          raise exception 'FAIL: invalid last four accepted';
        exception when check_violation then null; end;
        begin
          insert into public.categories(user_id,name,type,icon) values(auth.uid(),'bad','expense','arbitrary-code');
          raise exception 'FAIL: arbitrary icon accepted';
        exception when check_violation then null; end;
      end $$;
      rollback;
    `)
  })
  it('rejects budgets for income categories and rolls back an import with an invalid amount', async () => {
    await db.exec(`
      begin;
      insert into auth.users(id) values ('30000000-0000-4000-8000-000000000001');
      set local role authenticated;
      select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
      do $$
      declare c uuid; a uuid;
      begin
        select id into c from public.categories where type = 'income' limit 1;
        begin
          insert into public.budgets(user_id,category_id,month,amount) values (auth.uid(),c,'2026-12-01',500);
          raise exception 'FAIL: income budget accepted';
        exception when foreign_key_violation then null;
        end;
        select id into c from public.categories where type = 'expense' limit 1;
        select id into a from public.accounts limit 1;
        begin
          perform public.insert_transactions(jsonb_build_array(
            jsonb_build_object('type','expense','amount',100,'category_id',c,'account_id',a,'date','2026-12-08'),
            jsonb_build_object('type','expense','amount',-1,'category_id',c,'account_id',a,'date','2026-12-08')
          ));
          raise exception 'FAIL: negative amount accepted';
        exception when check_violation then null;
        end;
        if exists(select 1 from public.transactions) then raise exception 'FAIL: partial invalid import'; end if;
      end $$;
      rollback;
    `)
  })
})
