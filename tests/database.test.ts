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
      create role service_role;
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
    await db.exec(readFileSync('supabase/migrations/202612080004_shortcut_automation.sql', 'utf8'))
    await db.exec(readFileSync('supabase/migrations/202612080005_personal_workflow.sql', 'utf8'))
  })
  afterAll(async () => { await db?.close() })
  it('inventories active tables without exposing or altering financial data', async () => {
    const results=await db.exec(readFileSync('supabase/diagnostics/inventory.sql','utf8'))
    expect(results[0].rows.some(row=>row.object_name==='transactions')).toBe(true)
    expect(results[0].rows.some(row=>row.object_name==='shortcut_receipts')).toBe(true)
    expect(results[0].rows.find(row=>row.object_name==='shortcut_receipts')?.purpose).toContain('KEEP')
  })
  it('refuses legacy cleanup before the username migration instead of deleting a table', async () => {
    await expect(db.exec(readFileSync('supabase/cleanup/remove_legacy_login_view.sql','utf8'))).rejects.toBeDefined()
    await db.exec('rollback;')
    const existing=await db.query<{kind:string}>(`select relkind::text as kind from pg_class where oid=to_regclass('public.login_usernames')`)
    expect(existing.rows[0].kind).toBe('r')
  })
  it('uses signup display names as login names, backfills existing accounts, and rejects duplicates', async () => {
    await db.exec(`begin;
      insert into auth.users(id,raw_user_meta_data) values('73000000-0000-4000-8000-000000000001','{"full_name":"Fluk"}');
      insert into public.login_usernames(user_id,username) values('73000000-0000-4000-8000-000000000001','old.alias');`)
    try {
      const migration = (name: string) => readFileSync(`supabase/migrations/${name}`, 'utf8')
        .replace(/^begin;\r?$/m, '').replace(/^commit;\r?$/m, '')
      await db.exec(migration('202612080006_profile_username.sql'))
      await db.exec(migration('202612080007_display_name_login.sql'))
      await db.exec(migration('202612080007_display_name_login.sql'))
      const rows = await db.query<{full_name:string;username:string}>(`select full_name,username from public.profiles where user_id='73000000-0000-4000-8000-000000000001'`)
      expect(rows.rows).toEqual([{full_name:'Fluk',username:'fluk'}])
      await db.exec(`insert into auth.users(id,raw_user_meta_data) values('73000000-0000-4000-8000-000000000002','{"full_name":"ฟลุค  ค่าเดินทาง"}');
        set local role authenticated;
        select set_config('request.jwt.claim.sub','73000000-0000-4000-8000-000000000002',true);`)
      const signup = await db.query<{full_name:string;username:string}>(`select full_name,username from public.profiles`)
      expect(signup.rows).toEqual([{full_name:'ฟลุค ค่าเดินทาง',username:'ฟลุค ค่าเดินทาง'}])
      await db.exec(`do $$ begin
        begin
          perform public.set_login_username('FLUK');
          raise exception 'FAIL: display name takeover allowed';
        exception when raise_exception then if sqlerrm like 'FAIL:%' then raise; end if; end;
      end $$;
      select public.set_login_username('My  Travel');`)
      const renamed = await db.query<{full_name:string;username:string}>(`select full_name,username from public.profiles`)
      expect(renamed.rows).toEqual([{full_name:'My Travel',username:'my travel'}])
      await db.exec('reset role;')
      const cleanup=readFileSync('supabase/cleanup/remove_legacy_login_view.sql','utf8')
        .replace(/^begin;\r?$/m,'').replace(/^commit;\r?$/m,'')
      await db.exec(cleanup)
      await db.exec(cleanup)
      const legacy=await db.query<{name:string|null}>(`select to_regclass('public.login_usernames')::text as name`)
      expect(legacy.rows[0].name).toBeNull()
      const preserved=await db.query<{username:string}>(`select username from public.profiles where user_id='73000000-0000-4000-8000-000000000002'`)
      expect(preserved.rows[0].username).toBe('my travel')
    } finally { await db.exec('rollback;') }
  })
  it('moves usernames into profiles, preserves old API reads, and protects the compatibility view', async () => {
    await db.exec(`begin;
      insert into auth.users(id) values('72000000-0000-4000-8000-000000000001'),('72000000-0000-4000-8000-000000000002');
      insert into public.login_usernames(user_id,username) values('72000000-0000-4000-8000-000000000001','keep.alias');`)
    try {
      const migration = readFileSync('supabase/migrations/202612080006_profile_username.sql', 'utf8')
        .replace(/^begin;\r?$/m, '').replace(/^commit;\r?$/m, '')
      await db.exec(migration)
      await db.exec(migration)
      const profile = await db.query<{username:string}>(`select username from public.profiles where user_id='72000000-0000-4000-8000-000000000001'`)
      expect(profile.rows[0].username).toBe('keep.alias')
      await db.exec(`set local role authenticated;
        select set_config('request.jwt.claim.sub','72000000-0000-4000-8000-000000000001',true);
        select public.set_login_username('New.Name');`)
      const legacy = await db.query<{username:string}>(`select username from public.login_usernames`)
      expect(legacy.rows).toEqual([{username:'new.name'}])
      await db.exec(`select set_config('request.jwt.claim.sub','72000000-0000-4000-8000-000000000002',true);`)
      expect((await db.query('select * from public.login_usernames')).rows).toHaveLength(0)
      await db.exec(`do $$ begin
        begin
          perform public.set_login_username('NEW.NAME');
          raise exception 'FAIL: duplicate username accepted';
        exception when raise_exception then if sqlerrm like 'FAIL:%' then raise; end if; end;
      end $$;
      set local role anon;
      do $$ begin
        begin
          perform * from public.login_usernames;
          raise exception 'FAIL: anonymous alias reads';
        exception when insufficient_privilege then null; end;
      end $$;`)
    } finally { await db.exec('rollback;') }
  })
  it('reruns personal workflow migration without resetting reviews, money or usernames', async () => {
    await db.exec(`begin;
      insert into auth.users(id) values('71000000-0000-4000-8000-000000000001');
      insert into public.transactions(user_id,type,amount,account_id,category_id,date,note,source,import_key)
        select a.user_id,'expense',12,a.id,c.id,current_date,'already reviewed','text','shortcut:rerun'
        from public.accounts a join public.categories c on c.user_id=a.user_id and c.type='expense'
        where a.user_id='71000000-0000-4000-8000-000000000001' limit 1;
      update public.transactions set needs_review=false where import_key='shortcut:rerun';
      insert into public.login_usernames(user_id,username) values('71000000-0000-4000-8000-000000000001','keep.me');`)
    try {
      // Keep the test's rollback boundary while executing all migration DDL unchanged.
      const migration = readFileSync('supabase/migrations/202612080005_personal_workflow.sql', 'utf8')
        .replace(/^begin;\r?$/m, '').replace(/^commit;\r?$/m, '')
      await db.exec(migration)
      await db.exec(migration)
      const result = await db.query<{needs_review:boolean;amount:string}>(`select needs_review,amount::text from public.transactions where import_key='shortcut:rerun'`)
      expect(result.rows).toEqual([{needs_review:false,amount:'12.00'}])
      const username = await db.query<{username:string}>(`select username from public.login_usernames where user_id='71000000-0000-4000-8000-000000000001'`)
      expect(username.rows[0].username).toBe('keep.me')
    } finally { await db.exec('rollback;') }
  })
  it('reviews atomically without changing money; protects usernames and throttles login', async () => {
    await db.exec(`begin;
      insert into auth.users(id) values('70000000-0000-4000-8000-000000000001'),('70000000-0000-4000-8000-000000000002');
      set local role authenticated;
      select set_config('request.jwt.claim.sub','70000000-0000-4000-8000-000000000001',true);
      do $$
      declare a uuid; c uuid; other_c uuid; t uuid; t2 uuid; n integer;
      begin
        select id into a from public.accounts limit 1;
        select id into c from public.categories where type='expense' limit 1;
        select id into other_c from public.categories where type='income' limit 1;
        insert into public.transactions(user_id,type,amount,account_id,category_id,date,note,source,import_key)
          values(auth.uid(),'expense',42,a,c,current_date,'bank','text','shortcut:test') returning id into t;
        insert into public.transactions(user_id,type,amount,account_id,category_id,date,note,source)
          values(auth.uid(),'expense',10,a,c,current_date,'manual','manual') returning id into t2;
        if not(select needs_review from public.transactions where id=t) then raise exception 'FAIL: shortcut not flagged'; end if;
        if (select needs_review from public.transactions where id=t2) then raise exception 'FAIL: manual flagged'; end if;
        begin
          perform public.review_transactions(array[t,t2],c,'food');
          raise exception 'FAIL: partial review accepted';
        exception when raise_exception then if sqlerrm like 'FAIL:%' then raise; end if; end;
        if not(select needs_review from public.transactions where id=t) then raise exception 'FAIL: partial commit'; end if;
        begin
          perform public.review_transactions(array[t],other_c,null);
          raise exception 'FAIL: income category accepted for expense';
        exception when raise_exception then if sqlerrm like 'FAIL:%' then raise; end if; end;
        begin
          perform public.review_transactions(array[t,'70000000-0000-4000-8000-000000000099'::uuid],c,null);
          raise exception 'FAIL: inaccessible ID accepted';
        exception when raise_exception then if sqlerrm like 'FAIL:%' then raise; end if; end;
        n:=public.review_transactions(array[t],c,'ข้าวเที่ยง');
        if n<>1 or (select needs_review from public.transactions where id=t)
          or (select amount from public.transactions where id=t)<>42
          or (select note from public.transactions where id=t)<>'ข้าวเที่ยง'
          then raise exception 'FAIL: wrong review result'; end if;
        perform public.set_login_username('Fluk.Test');
        if not exists(select 1 from public.login_usernames where username='fluk.test') then raise exception 'FAIL: username normalization'; end if;
        begin
          perform public.consume_username_login(repeat('a',64));
          raise exception 'FAIL: client can access login throttle';
        exception when insufficient_privilege then null; end;
      end $$;
      select set_config('request.jwt.claim.sub','70000000-0000-4000-8000-000000000002',true);
      do $$ begin
        if exists(select 1 from public.login_usernames) then raise exception 'FAIL: username leaked'; end if;
        if exists(select 1 from public.transactions) then raise exception 'FAIL: transaction leaked'; end if;
        begin
          perform public.set_login_username('FLUK.TEST');
          raise exception 'FAIL: username collision allowed';
        exception when raise_exception then if sqlerrm like 'FAIL:%' then raise; end if; end;
      end $$;
      set local role anon;
      do $$ begin
        begin
          perform * from public.login_usernames;
          raise exception 'FAIL: anonymous usernames readable';
        exception when insufficient_privilege then null; end;
        begin
          perform public.set_login_username('attacker');
          raise exception 'FAIL: anonymous username write';
        exception when insufficient_privilege then null; end;
      end $$;
      reset role;
      do $$ begin
        for i in 1..10 loop
          if not public.consume_username_login(repeat('a',64)) then raise exception 'FAIL: early rate limit'; end if;
        end loop;
        if public.consume_username_login(repeat('a',64)) then raise exception 'FAIL: rate limit bypass'; end if;
      end $$;
      rollback;`)
  })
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
  it('scopes Shortcut tokens to one account, deduplicates atomically, dry-runs and revokes', async () => {
    await db.exec(`begin;
      insert into auth.users(id) values ('60000000-0000-4000-8000-000000000001'),('60000000-0000-4000-8000-000000000002');
      set local role authenticated;
      select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000001',true);
      do $$
      declare a uuid; e uuid; i uuid; d uuid;
      begin
        select id into a from public.accounts where name='บัญชีธนาคาร';
        select id into e from public.categories where type='expense' limit 1;
        select id into i from public.categories where type='income' limit 1;
        d := public.register_shortcut_device('test',repeat('a',64),a,'1234',e,i,1000);
        begin
          perform token_hash from public.shortcut_devices;
          raise exception 'FAIL: token hashes exposed';
        exception when insufficient_privilege then null; end;
        begin
          insert into public.shortcut_devices(user_id,name,token_hash,account_id,last_four,expense_category_id,income_category_id)
            values(auth.uid(),'bypass',repeat('b',64),a,'1234',e,i);
          raise exception 'FAIL: direct token insertion allowed';
        exception when insufficient_privilege then null; end;
      end $$;
      set local role anon;
      do $$
      declare ev jsonb; status text;
      begin
        ev := jsonb_build_object('type','expense','amount',10,'date',(now() at time zone 'Asia/Bangkok')::date,'time','16:38','last_four','1234');
        begin
          perform public.receive_shortcut_notification(repeat('z',64),ev,false);
          raise exception 'FAIL: invalid token accepted';
        exception when invalid_authorization_specification then null; end;
        status := public.receive_shortcut_notification(repeat('a',64),ev,true);
        if status <> 'validated' then raise exception 'FAIL: dry run'; end if;
        status := public.receive_shortcut_notification(repeat('a',64),ev,false);
        if status <> 'saved' then raise exception 'FAIL: save'; end if;
        status := public.receive_shortcut_notification(repeat('a',64),ev,false);
        if status <> 'duplicate' then raise exception 'FAIL: duplicate'; end if;
        begin
          perform public.receive_shortcut_notification(repeat('a',64),ev || '{"last_four":"9999"}',false);
          raise exception 'FAIL: wrong account accepted';
        exception when raise_exception then
          if sqlerrm like 'FAIL:%' then raise; end if;
        end;
        begin
          perform public.receive_shortcut_notification(repeat('a',64),ev || '{"amount":1001}',false);
          raise exception 'FAIL: amount limit bypassed';
        exception when raise_exception then
          if sqlerrm like 'FAIL:%' then raise; end if;
        end;
      end $$;
      set local role authenticated;
      do $$
      declare d uuid;
      begin
        if (select count(*) from public.transactions) <> 1 then raise exception 'FAIL: multiple/partial saves'; end if;
        if (select count(*) from public.import_logs) <> 1 then raise exception 'FAIL: import log'; end if;
        if (select amount from public.transactions limit 1) <> 10 then raise exception 'FAIL: wrong amount'; end if;
        -- Deletion must not allow a redelivered notification to recreate the transaction.
        delete from public.transactions;
        if public.receive_shortcut_notification(repeat('a',64),jsonb_build_object('type','expense','amount',10,'date',(now() at time zone 'Asia/Bangkok')::date,'time','16:38','last_four','1234'),false) <> 'duplicate'
          then raise exception 'FAIL: deleted event resurrected'; end if;
        select id into d from public.shortcut_devices;
        perform public.revoke_shortcut_device(d);
      end $$;
      set local role anon;
      do $$ begin
        begin
          perform public.receive_shortcut_notification(repeat('a',64),'{}',false);
          raise exception 'FAIL: revoked token accepted';
        exception when invalid_authorization_specification then null; end;
      end $$;
      rollback;`)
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
