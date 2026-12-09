# Smart Expense Tracker

**Deploy บน Vercel + Supabase:** ดูขั้นตอนใน [DEPLOY-VERCEL.md](DEPLOY-VERCEL.md) เตรียม `vercel.json` และ `.vercelignore` แล้ว ไม่ต้องใช้ Cloudflare หากเลือก Vercel

เว็บบันทึกรายรับ–รายจ่ายภาษาไทย สำหรับการใช้งานส่วนตัวบน iPhone และ Desktop

**React + TypeScript · Vite · Tailwind CSS 4 · Recharts · Supabase/PostgreSQL · PWA · Cloudflare Pages**

> โค้ดและโหมดทดลองพร้อมใช้งานในเครื่อง แต่ **ยังไม่ได้เชื่อมบัญชี Supabase/Cloudflare และยังไม่ได้เผยแพร่บนอินเทอร์เน็ต** การเปิดบริการจริงต้องมีบัญชีของเจ้าของโปรเจกต์ ไม่ต้องใช้บัตรหรือเลือกแผนเสียเงิน

ผลตรวจในเครื่อง (8 ธันวาคม 2026): **TypeScript/production build ผ่าน · Unit/PostgreSQL/asset imports 42/42 · Browser 63/63** ปัจจุบันเอาการพลิกบัตรออกตามคำขอและเพิ่มเป้าหมายเก็บเงินแล้ว ทั้งนี้ยังไม่ได้ทดสอบ Auth/อีเมล/Realtime กับ Supabase จริง หรือ iPhone เครื่องจริง

## 1. เปิดใช้งานในเครื่อง

ต้องมี Node.js **22.12+** (แนะนำ Node 22 LTS) และ npm

```powershell
cd "D:\Web\Smart Expense"
npm install
npm run dev
```

เปิด http://localhost:5173 แล้วกด **ลองใช้โหมดทดลอง**

- มีบัญชี หมวดหมู่ ธุรกรรม และงบประมาณตัวอย่าง ไม่ใช่ข้อมูลเงินจริง
- ข้อมูลเก็บใน `localStorage` ของเบราว์เซอร์นี้เท่านั้น ไม่ส่งขึ้น Supabase
- รีโหลดแล้วกดเข้าโหมดทดลองอีกครั้ง ข้อมูลเดิมยังอยู่
- โหมดส่วนตัว/ล้างข้อมูลเว็บไซต์/ถอนติดตั้ง PWA อาจทำให้ข้อมูลหาย สำรองก่อนเสมอ
- ข้อมูลทดลองไม่ถูกนำเข้าบัญชีจริงอัตโนมัติ
- ไม่ควรใช้โหมดทดลองเป็นที่เก็บข้อมูลการเงินจริงระยะยาว

คำสั่งอื่น:

```powershell
npm run typecheck
npm test
npx playwright install chromium webkit
npm run test:e2e
npm run build
npm run preview
npm audit
```

`test:e2e` สร้าง production build แล้วทดสอบใน Chromium Desktop, Chromium ขนาด iPhone และ WebKit ขนาด iPhone ไม่ใช่การรับรองผลบน iPhone เครื่องจริง

## 2. ฟีเจอร์

| ส่วน | สิ่งที่ทำได้ |
|---|---|
| Authentication | สมัคร/ยืนยันอีเมล, เข้าสู่ระบบ, ออกจากระบบ, ลืม/ตั้งรหัสผ่านใหม่ |
| Dashboard | ยอดคงเหลือ, รายรับ/รายจ่าย, เงินสุทธิ, กราฟ, รายการล่าสุด |
| Transactions | เพิ่ม/แก้ไข/ลบ, หมายเหตุ, แบ่งหน้า, ค้นหา/กรองวันที่ ประเภท หมวดหมู่ บัญชี |
| Categories | เพิ่ม/แก้ไขชื่อและสี/ลบ, แยกหมวดหมู่รายรับและรายจ่าย |
| Wallets | หลายบัญชี, ยอดตั้งต้น, คำนวณยอดคงเหลือ |
| Budgets | งบรายเดือนแยกหมวดหมู่, เปอร์เซ็นต์ใช้ไป, แจ้งยอดเกินงบ |
| Reports | กราฟรายวัน/รายสัปดาห์ (ช่วงวันที่ 1–7, 8–14 ฯลฯ), สัดส่วนหมวดหมู่, ย้อนหลัง 12 เดือน |
| Recurring | กฎรายเดือน, พัก/เปิด/ลบ, บันทึกงวดถึงกำหนดแบบไม่ซ้ำ |
| Import | วางข้อความแจ้งเตือน, แยกจำนวน/วันที่/ประเภท, แนะนำหมวดหมู่, ตรวจซ้ำ, ยืนยันก่อนบันทึก |
| CSV | นำเข้า UTF-8 แบบมีหัวคอลัมน์, ส่งออกตามตัวกรอง/ทั้งหมด, ป้องกัน spreadsheet formula injection |
| Backup | JSON ครบทุกตารางข้อมูลแอป, CSV รายการ |
| PWA | Manifest, service worker, ไอคอน iPhone, safe-area, อัปเดตเมื่อผู้ใช้ยืนยัน |
| Sync | Supabase Realtime + โหลดใหม่เมื่อกลับมาที่เว็บ/เชื่อมต่ออินเทอร์เน็ตใหม่ |

### กติกายอดเงิน

- รองรับ THB เท่านั้น เงินทศนิยม 2 ตำแหน่ง จำนวนต่อรายการไม่เกิน 999,999,999 บาท
- ยอดคงเหลือ = ยอดตั้งต้นบัญชี + รายรับ − รายจ่าย **ที่วันที่ไม่เกินวันนี้**
- ตัวเลขรายเดือน = ทุกรายการในเดือนที่เลือก รวมรายการอนาคตหากผู้ใช้บันทึกไว้
- เงินสุทธิรายเดือน = รายรับ − รายจ่าย ไม่รวมยอดตั้งต้น
- ไม่ใช่ระบบบัญชีคู่ ไม่เชื่อมธนาคาร และยังไม่มีรายการโอนระหว่าง Wallet
- รายการประจำ **ไม่ทำงานขณะปิดเว็บ** ต้องเปิดหน้ารายการประจำและกดบันทึกงวดที่ถึงกำหนด สูงสุด 120 งวด/กฎ/ครั้ง กดซ้ำเพื่อเก็บงวดที่เหลือได้
- กฎวันที่ 31: มกราคม 31 → กุมภาพันธ์ 28/29 → มีนาคม 31
- กฎที่พักไว้จะเก็บงวดค้างเมื่อเปิดอีกครั้ง ถ้าไม่ต้องการงวดค้างให้ลบกฎและสร้างใหม่
- การลบธุรกรรมที่เกิดจากรายการประจำไม่ย้อนวันกำหนดของกฎ

## 3. สร้าง Supabase ฟรี

1. สมัคร/เข้าสู่ระบบ https://supabase.com/dashboard
2. สร้าง Organization แบบ **Free** และสร้างโปรเจกต์ใหม่ เลือก region ใกล้ไทย เช่น Singapore
3. ตั้งรหัสผ่านฐานข้อมูลที่รัดกุม เก็บใน password manager ไม่ใส่ไว้ในโค้ด
4. ไป **SQL Editor → New query**
5. รัน **ทั้งไฟล์ตามลำดับ** อย่างละหนึ่งครั้ง:
   - `supabase/migrations/202612080001_initial.sql` — ตาราง/RLS/RPC บนโปรเจกต์ใหม่
   - `supabase/migrations/202612080002_account_appearance.sql` — ชนิดบัญชี เลขท้าย วงเงิน และชื่อไอคอน
   - `supabase/migrations/202612080003_savings_goals.sql` — ตารางเป้าหมายเก็บเงินพร้อม RLS
   - ถ้าเคยรันไฟล์แรกแล้ว ให้รัน **เฉพาะไฟล์ที่สอง** ไม่ต้องลบหรือสร้างข้อมูลใหม่
6. ตรวจว่ามี 8 ตาราง: `profiles`, `accounts`, `categories`, `transactions`, `budgets`, `recurring_transactions`, `import_logs`, `savings_goals`
7. ตรวจ RLS เปิดทุกตาราง และ Realtime publication มีตารางข้อมูล 6 ตาราง (ไม่จำเป็นต้อง publish profiles)
8. คัดลอก **Project URL** และ **Publishable key** หรือ legacy **anon key** จาก Project Settings → API/API Keys

สร้าง `.env.local` จาก `.env.example`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_PUBLISHABLE_OR_ANON_KEY
```

**ห้ามใช้ `service_role`, secret key, JWT secret หรือ database password ในตัวแปร `VITE_*`** เพราะตัวแปรเหล่านี้ถูกฝังใน JavaScript ที่ผู้ใช้ดาวน์โหลดได้ Public key มองเห็นได้ตามการออกแบบ ความปลอดภัยต้องอาศัย RLS ไม่ใช่การซ่อน key

หยุดแล้วเปิด dev server ใหม่หลังแก้ `.env.local` จากนั้นสมัครสมาชิกผ่านหน้าเว็บ

### Authentication

ใน Authentication → Providers เปิด Email/Password และเปิด Confirm email

ใน Authentication → URL Configuration:

- ช่วงพัฒนา Site URL: `http://localhost:5173`
- Redirect allow list: `http://localhost:5173`, `http://localhost:4173`
- หลัง deploy เปลี่ยน Site URL เป็น `https://YOUR_PROJECT.pages.dev`
- เพิ่ม URL จริงนั้นใน Redirect allow list ด้วย
- ใช้โดเมนจริงแบบ exact match ไม่เปิด wildcard กว้างโดยไม่จำเป็น

Trigger สร้าง profile, 2 บัญชียอดเริ่มต้น 0 และหมวดหมู่มาตรฐานเมื่อสมัคร **หลังรัน migration** ห้ามสร้างผู้ใช้จริงก่อน migration ถ้ามีผู้ใช้เดิมต้องเตรียม backfill แยก ไม่ควรรัน migration ซ้ำ

**ข้อจำกัดอีเมล:** Supabase built-in email sender มี rate limit และอาจส่งได้เฉพาะที่อยู่อีเมลที่ได้รับอนุญาตตามนโยบายปัจจุบัน หากสมัคร/กู้รหัสแล้วไม่ได้รับอีเมล ให้ตรวจ Auth logs, rate limit, spam, redirect URL และข้อกำหนด SMTP ปัจจุบัน อาจต้องตั้ง SMTP ของคุณเองโดยเลือก Free Tier ที่เหมาะสม ไม่มีการผูกผู้ให้บริการอีเมลเสียเงินในโปรเจกต์นี้ สำหรับเว็บส่วนตัวสามารถสร้างผู้ใช้/ส่งคำเชิญจาก Dashboard ตามนโยบายที่ Supabase อนุญาต หลีกเลี่ยงปิดการยืนยันอีเมลบนเว็บสาธารณะ

### โครงสร้างความปลอดภัย

- ทุกตารางมี `user_id` อ้างอิง `auth.users`
- RLS SELECT/INSERT/UPDATE/DELETE ตรวจ `auth.uid() = user_id`
- Composite foreign key ตรวจบัญชี/หมวดหมู่เป็นของผู้ใช้เดียวกัน และหมวดหมู่ตรงประเภทธุรกรรม
- ไม่สามารถตั้งงบให้หมวดหมู่รายรับ
- ไม่สามารถลบบัญชี/หมวดหมู่ที่ยังถูกอ้างอิง ใช้การเปลี่ยนชื่อหรือแก้รายการเดิมก่อน
- `insert_transactions` เป็น SECURITY INVOKER ใช้ JWT identity และบันทึกธุรกรรมพร้อม import log ใน transaction เดียว
- Unique `(user_id, import_key)` ป้องกันนำเข้าซ้ำแม้กดพร้อมกันจาก 2 อุปกรณ์
- `process_recurring` ใช้ advisory lock + row lock + unique key ป้องกันสร้างงวดซ้ำ
- Trigger สมัครสมาชิกเป็น SECURITY DEFINER ใช้ empty search_path และไม่ให้เรียกจาก client โดยตรง
- ดาวน์โหลดข้อมูลแบบ pagination ทีละ 1,000 แถว ป้องกันยอดรวมขาดเมื่อเกิน Supabase default limit
- ไม่แคช API response หรือข้อมูลคลาวด์ใน localStorage/service worker
- Session ของ Supabase เก็บในเบราว์เซอร์ตามค่า SDK ออกจากระบบเมื่อใช้เครื่องร่วม และรักษาความปลอดภัยเครื่อง/ส่วนขยาย
- Supabase DELETE Realtime ไม่รองรับ user_id filter จึงรับเฉพาะ event ID แล้วตรวจว่ามี ID นี้ในข้อมูลที่โหลดไว้หรือไม่ก่อน reload (ID เป็น UUID; ไม่อ่านยอดเงิน/หมายเหตุจาก event) INSERT/UPDATE ใช้ filter user_id และ RLS
- `_headers` กำหนด CSP และ security headers เมื่อให้บริการผ่าน Cloudflare Pages

### ทดสอบฐานข้อมูล

`npm test` รันทดสอบกับ PostgreSQL จริงใน WASM ผ่าน PGlite: ตาราง, trigger, PL/pgSQL, RLS, foreign keys, atomic import, unique constraints, recurring ใช้ SQL จาก migration โดยตรง เฉพาะ auth schema จำลองและไม่รันส่วน publication ของ Supabase

ก่อนใช้เงินจริง ให้รัน `supabase/tests/security.sql` ใน SQL Editor ของ **โปรเจกต์ทดสอบ** ด้วย ไฟล์นี้ rollback fixture ทั้งหมด แต่ควรทดสอบบนโปรเจกต์แยก

การทดสอบฝั่งเครื่องไม่แทนการทดสอบ Supabase Auth/SMTP/Realtime บนโปรเจกต์จริง

## 4. นำเข้าข้อความและ CSV

### ข้อความ

ไปหน้า “นำเข้ารายการ” แล้ววาง เช่น:

```text
ชำระเงิน จำนวน 150.00 บาท วันที่ 08/12/2569 ร้านกาแฟ
ยอดคงเหลือ 4,850.00 บาท
```

ระบบใช้กฎบนอุปกรณ์ ไม่เรียก AI เสียเงิน:

- หายอดจากคำบอกจำนวน/หน่วยเงิน ไม่ใช้ยอดคงเหลือเป็นยอดธุรกรรม
- วันที่ `DD/MM/YYYY` หรือ `DD-MM-YYYY`, รองรับ พ.ศ. 4 หลัก, ค.ศ. และปี 2 หลักที่ตีความเป็น ค.ศ. 20xx
- ปี พ.ศ. แบบ 2 หลักไม่ตีความอัตโนมัติ กรุณาแก้วันที่ในหน้าตรวจสอบ
- ไม่พบวันที่ → วันนี้ พร้อมคำเตือน
- เดารายรับ/รายจ่ายไม่ได้ชัด → รายจ่าย พร้อมคำเตือน
- แนะนำหมวดหมู่จากคำในข้อความ ไม่ใช่ machine learning
- ข้อความเดิมมี SHA-256 fingerprint ป้องกันนำเข้าซ้ำ ไม่ใช่การรับประกันกันรายการซ้ำจากข้อความที่ถูกเปลี่ยน
- รายการยอด/วัน/ประเภท/บัญชีตรงกันจะติด “อาจซ้ำ” และไม่เลือกโดยอัตโนมัติ ผู้ใช้ตัดสินใจเอง
- ตรวจและแก้ข้อมูลก่อนเลือกยืนยันเสมอ ไม่รับประกันทุกรูปแบบ SMS/ธนาคาร
- ข้อความในช่องวางไม่ถูกเก็บเป็น import log แต่ 500 ตัวอักษรแรกถูกเสนอเป็นหมายเหตุ ให้ลบข้อมูลส่วนตัวที่ไม่ต้องการก่อนบันทึก

### CSV

UTF-8 ขนาดไม่เกิน 1 MB / ไม่เกิน 500 รายการต่อครั้ง:

```csv
date,type,amount,category,account,note
2026-12-08,expense,150.00,อาหารและเครื่องดื่ม,เงินสด,มื้อกลางวัน
2026-12-08,income,32000.00,เงินเดือน,บัญชีธนาคาร,เงินเดือน
```

- ต้องมีทั้ง 6 หัวคอลัมน์ แม้ note ว่าง
- `type` เป็น `income` หรือ `expense`
- `amount` ไม่ใส่เครื่องหมายสกุลเงิน/คั่นหลักพัน
- ชื่อหมวดหมู่และบัญชีต้องมีอยู่และตรงกันทุกตัวอักษร
- ไม่ใช่ตัวอ่าน statement ทุกธนาคาร หาก header ต่างต้องแปลงเป็นรูปแบบนี้ก่อน
- ดาวน์โหลด template จากหน้าเว็บได้ โดยชื่อบัญชี/หมวดหมู่ตรงกับผู้ใช้ปัจจุบัน
- ไฟล์ที่ export จะเติม `'` นำหน้าเซลล์ข้อความที่เสี่ยงเป็นสูตร spreadsheet และเอาออกเมื่อ import กลับ

## 5. Deploy Cloudflare Pages ฟรี

### ทางเลือก A: เชื่อม GitHub (แนะนำ)

1. สร้าง repository ส่วนตัวบน GitHub และ push โค้ดนี้ **อย่าเพิ่ม `.env.local`, node_modules, dist**
2. Cloudflare Dashboard → Workers & Pages → Create → **Pages → Connect to Git**
3. เลือก repository
4. Framework: Vite / Build command: `npm run build` / Output directory: `dist`
5. ตั้ง environment variables:
   - `NODE_VERSION` = `22`
   - `VITE_SUPABASE_URL` = URL จริง
   - `VITE_SUPABASE_ANON_KEY` = publishable/anon key จริง
6. เลือกแผน Free แล้ว Deploy
7. ใช้โดเมนฟรี `https://PROJECT.pages.dev` ไม่ต้องซื้อโดเมน
8. อัปเดต Site URL / Redirect URLs ใน Supabase ให้ตรง
9. แก้ env แล้วต้อง redeploy เพราะเป็น build-time variables

### ทางเลือก B: CLI แบบ Direct Upload

หลังตั้ง `.env.local` และมีบัญชี Cloudflare:

```powershell
npm run build
npx wrangler login
npx wrangler pages project create smart-expense --production-branch main
npx wrangler pages deploy dist --project-name smart-expense
```

`wrangler.jsonc` เตรียม output directory ไว้แล้ว Cloudflare อาจให้ใช้ชื่ออื่นหากชื่อนี้ไม่ว่าง อย่าเปิด paid plan หรือผูกบริการเสริมที่มีค่าใช้จ่าย

> ไม่มี credentials ของ Supabase/Cloudflare ในโปรเจกต์นี้ ผู้พัฒนาจึงไม่สามารถสร้างโปรเจกต์คลาวด์หรือ deploy จริงแทนเจ้าของได้โดยไม่ผ่านการอนุญาตเข้าบัญชี

## 6. ติดตั้งบน iPhone / Offline

1. เปิด URL production แบบ **HTTPS** ด้วย Safari
2. แชร์ → เพิ่มไปยังหน้าจอโฮม → เพิ่ม
3. เปิดแอปจากไอคอน
4. เข้าสู่ระบบเดียวกับคอมพิวเตอร์เพื่อซิงก์

PWA แคชเฉพาะหน้าเว็บและไฟล์แอปหลังเข้าใช้งานออนไลน์ครั้งแรก ไม่แคชข้อมูลการเงิน Supabase

- โหมดคลาวด์ offline: เปิด shell ได้ แต่ต้องออนไลน์เพื่อโหลดข้อมูล/บันทึก ระบบปฏิเสธการเขียน ไม่สร้าง queue ที่อาจหาย
- โหมดทดลอง offline: ใช้ข้อมูลบนเครื่องได้
- ปุ่มอัปเดตเวอร์ชันแสดงเมื่อมี service worker ใหม่ ไม่บังคับ reload ขณะกรอกฟอร์ม
- `http://localhost` ถือเป็น secure context สำหรับทดสอบบนคอมพิวเตอร์
- `http://192.168.x.x` บน iPhone ไม่ใช่ secure context: PWA/crypto บางส่วนไม่ทำงาน ให้ทดสอบ iPhone ด้วย URL HTTPS production หรือ HTTPS ที่เครื่องเชื่อถือ ไม่ควรประเมิน PWA จาก LAN HTTP
- ทดสอบ iPhone เครื่องจริงอีกครั้งเรื่องคีย์บอร์ด, date picker, Safari, Add to Home Screen, กลับเข้าแอปและซิงก์

## 7. สำรองและกู้คืน

- ส่งออก CSV ทุกเดือน และ JSON ครบทุกตารางจากหน้าตั้งค่า เก็บในพื้นที่ส่วนตัว/เข้ารหัสเอง
- CSV ใช้ย้ายธุรกรรมได้หลังสร้างบัญชี/หมวดหมู่ชื่อเดิม แต่ **ไม่รวมยอดตั้งต้น/งบ/กฎรายการประจำ**
- JSON รวมข้อมูลแอปและยอดตั้งต้น แต่ยังไม่มี UI restore JSON ใช้เป็นสำเนาสำหรับกู้ด้วยมือ/สคริปต์ที่ตรวจสอบแล้ว ไม่รวมรหัสผ่านหรือ Auth users
- ย้ายบัญชีผู้ใช้/โปรเจกต์ต้อง remap user_id และ foreign keys ห้ามนำ JSON insert ตรงแบบข้ามผู้ใช้
- หากต้องการ backup PostgreSQL ครบสำหรับ disaster recovery ให้ใช้ Supabase CLI `db dump` / `pg_dump` ด้วยเครื่องมือที่เข้ากันได้ และสำรอง Auth ตามเอกสาร Supabase
- ไม่พึ่ง managed backup ที่ไม่รวมใน Free Plan

## 8. ค่าใช้จ่ายและข้อจำกัด

เป้าหมาย **0 บาท/เดือน ภายใต้โควตา Free** ไม่มี API AI, cron service, Workers แบบคิดเงิน, analytics หรือ font CDN ภายนอก

- React, Vite, Tailwind, Recharts, PWA ฟรี
- Supabase Free มีโควตาฐานข้อมูล, egress, realtime, Auth email และอาจพักโปรเจกต์เมื่อไม่มีการใช้งาน
- Cloudflare Pages Free มีโควตา build/deployment และเงื่อนไขบริการ
- GitHub Free/Actions มีโควตา ตรวจ usage หากใช้ private repository
- ไม่รวมโดเมนเสียเงิน, SMTP แผนเสียเงิน หรือบริการที่คุณเปิดเพิ่มเอง
- โควตา/ราคาเปลี่ยนได้ ตรวจ https://supabase.com/pricing และ https://pages.cloudflare.com/ ก่อนใช้งาน
- ระบบโหลดรายการทั้งหมดแบบแบ่งหน้าเพื่อคำนวณยอด เหมาะกับเว็บส่วนตัว หากข้อมูลโตมากควรย้ายการรวมยอดไป SQL RPC และใช้ server-side filtering
- ยังไม่มี MFA UI, multi-currency, โอนบัญชี, OCR, push notifications, automation จาก LINE โดยตรง หรือ scheduled recurring ขณะปิดแอป

## 9. โครงสร้างไฟล์

```text
src/
  App.tsx                     Layout + navigation + lazy pages
  store.tsx                   Auth, demo persistence, Supabase mutations/realtime
  types.ts                    Financial data model
  components/                 Auth, accessible dialogs, transaction form, charts
  pages/                      Dashboard, history, budgets, wallets, recurring, import, settings
  lib/finance.ts              Money, validation, parser, CSV, fingerprints
  lib/supabase.ts              Public client configuration
  lib/demo.ts                  Demo fixtures, never uploaded automatically
  styles.css                  Tailwind import + responsive design
supabase/migrations/          Schema, RLS, triggers, atomic RPCs, publication
supabase/tests/security.sql   Adversarial SQL assertions
tests/                        Unit + PostgreSQL integration tests
e2e/                          Browser end-to-end tests
public/                       PWA icons + Cloudflare headers/SPA redirects
.github/workflows/ci.yml      Type/build, audit, unit/SQL + browser tests
```

## 10. เช็กลิสต์ก่อนใส่เงินจริง

- [ ] รัน migration บน Supabase ใหม่และตรวจ security test
- [ ] ตั้ง Auth URL/redirect และทดสอบอีเมลยืนยัน/กู้รหัสผ่าน
- [ ] ทดสอบด้วยผู้ใช้ 2 คนว่าเห็นข้อมูลแยกกัน
- [ ] ทดสอบ insert/update/delete จาก iPhone และ Desktop ว่าซิงก์จริง
- [ ] ตรวจยอดเริ่มต้น + รายรับ − รายจ่ายกับยอดที่คำนวณด้วยมือ
- [ ] ทดสอบ CSV, duplicate และรายการประจำบนฐานข้อมูลจริง
- [ ] Deploy HTTPS แล้วติดตั้ง PWA บน iPhone เครื่องจริง
- [ ] ทดลอง offline แล้ว reconnect (คลาวด์ไม่รับการเขียนตอน offline)
- [ ] ตรวจ Free Plan, usage, ไม่มี secret/service_role ใน build
- [ ] สำรองและทดลองกู้ CSV ด้วยบัญชีทดสอบ

## 11. แก้ปัญหา import รูปภาพใน TypeScript

ถ้า editor แจ้ง `Cannot find module './assets/hero.png' or its corresponding type declarations`:

- ไฟล์จริงอยู่ที่ `src/assets/hero.png` โดย import `./assets/hero.png` ใช้ได้จากไฟล์ที่อยู่ใน `src/` เท่านั้น ถ้า import จาก `src/components/` ให้ใช้ `../assets/hero.png`
- `src/vite-env.d.ts` โหลด `vite/client` ซึ่งประกาศชนิด PNG/SVG และ asset มาตรฐานของ Vite เป็น URL string อยู่แล้ว ไม่ต้องติดตั้ง `@types/png` หรือประกาศรูปเป็น `any`
- `tsconfig.json` ระบุ Vite/PWA types ไว้ชัดเจน และรวมไฟล์ declaration ใน `src/`
- entry point ปัจจุบันคือ `src/main.tsx` ไม่ใช่ `src/main.ts` จาก template เก่า หากยังเปิดแท็บไฟล์เก่าที่ถูกลบ ให้ปิดแท็บนั้น
- เปิดโฟลเดอร์โปรเจกต์ `D:\Web\Smart Expense` ทั้งโฟลเดอร์ใน editor แทนเปิดไฟล์เดี่ยว แล้ว restart TypeScript language server หรือ reload editor หากยังแสดง diagnostics เก่า

ตรวจด้วย `npm run typecheck`, `npm test` และ `npm run build` โดยรันจากรากโปรเจกต์ ไม่ใช้ `tsc src/main.tsx` เพราะการระบุไฟล์ตรง ๆ ไม่ใช้การตั้งค่าโปรเจกต์ตามปกติ

มี regression checks ที่ `tests/types/assets.ts` (ตรวจชนิดในขั้น typecheck/build) และ `tests/assets.test.ts` (ตรวจว่า Vite โหลด PNG/SVG และไฟล์ต้นฉบับมีอยู่จริง)

## 12. โหมดสว่าง/มืด และสีหลัก

- กดปุ่มพระจันทร์/ดวงอาทิตย์ด้านบนเพื่อสลับ Light/Dark ได้ทันที ทั้งหน้าเข้าสู่ระบบและในแอป
- หน้า **ตั้งค่าและสำรองข้อมูล → หน้าตาและสีของแอป** เลือกสว่าง/มืด/ตามอุปกรณ์ และสีเขียว/น้ำเงิน/ม่วง/ชมพู
- ค่าเริ่มต้นคือ **ตามอุปกรณ์** และสีน้ำเงิน เมื่อเลือกตามอุปกรณ์ เว็บจะติดตามการเปลี่ยนโหมดของเครื่องขณะเปิดใช้งานด้วย (ค่าที่เลือกไว้ก่อนหน้านี้ยังคงเดิม)
- จำค่าใน `localStorage` ชื่อ `smart-expense-appearance-v1` แยกจากข้อมูลการเงิน ไม่มีการแก้ไข/ลบธุรกรรม
- ซิงก์การเลือกธีมระหว่างแท็บของ origin เดียวกัน แต่ไม่ซิงก์ธีมข้ามอุปกรณ์ผ่าน Supabase
- หาก browser ไม่ให้บันทึก preferences จะยังเปลี่ยนธีมได้ในครั้งนั้น และแจ้งเตือนในหน้าตั้งค่า
- `public/theme-init.js` ใช้ preferences ก่อน React วาดหน้าเพื่อลดการกะพริบจากพื้นขาวเมื่อเปิดโหมดมืด โดยโหลดเป็นไฟล์ภายใน ไม่ต้องเปิด inline script ใน CSP
- รายรับเขียว / รายจ่าย rose พร้อม `+`/`−` และลูกศรเข้า/ออก งบใกล้เต็มเหลืองและเกินงบแดง แยกจากสีหลักที่เลือก
- Dashboard เพิ่มทางลัด, ปุ่มเลื่อนเดือน, ตัวอักษร/พื้นที่กดใหญ่ขึ้น และปรับสีกราฟ ฟอร์ม ตาราง modal และ PWA browser theme color ให้เข้ากับทั้งสองโหมด
- การทดสอบเพิ่มเติมอยู่ใน `tests/appearance.test.ts` และ `e2e/appearance.spec.ts`

## 13. Quick entry และหน้าตาแบบแอป

- หลังเข้าบัญชีหรือเข้า demo จากหน้าหลัก จะเปิดหน้าเพิ่มรายการพร้อมแป้นตัวเลข **ในแอป** ทันที ไม่พยายามบังคับเปิด keyboard ของ iOS ซึ่งต้องมี user gesture
- ยอดนิยม `50`/`100`/`500` → บันทึก ได้ใน **2 แตะหลังเปิดฟอร์ม** หรือ 3 แตะจาก Dashboard เมื่อข้อมูลเริ่มต้นถูกต้อง จำนวนเงินอื่นใช้แป้นหรือพิมพ์เอง จำนวนครั้งขึ้นกับจำนวนหลัก
- จำบัญชีล่าสุดและหมวดหมู่แยกตามรายรับ/รายจ่ายใน `smart-expense-entry-v1:USER_ID` แยกผู้ใช้ และตรวจว่า ID ยังใช้ได้ก่อนนำมาเป็นค่าเริ่มต้น
- “ซ้ำรายการล่าสุด” เติมข้อมูลและใช้วันที่วันนี้ **ยังไม่บันทึก** จนกดยืนยัน ป้องกันบันทึกเงินโดยไม่ตั้งใจ
- Dashboard แสดงยอดคงเหลือ, ใช้ไปเทียบงบ, รายการล่าสุดเท่านั้น กราฟอยู่ Reports
- ปัดซ้ายสั้น ๆ เพื่อเปิดปุ่มลบ / ปัดยาวเพื่อลบทันที ไม่มี confirmation popup สำหรับธุรกรรม
- Undo คืนข้อมูล **รายการที่ลบล่าสุดใน session นี้** ด้วย ID/จำนวนเงิน/วัน/แหล่งนำเข้าเดิม ปุ่มค้างจนปิดหรือถูกแทนด้วยการลบถัดไป เมื่อ reload/ออกจากระบบจะไม่เหลือ Undo
- การลบ commit ทันที ไม่พึ่ง timer หรือรอปิดเว็บ Undo จึงเป็นการ insert คืนจริง หากบัญชี/หมวดหมู่ถูกลบ หรือมีรายการซ้ำขณะนั้น ระบบแจ้งข้อผิดพลาดและไม่เขียนทับข้อมูลอื่น
- การลบบัญชี/หมวดหมู่/งบยังมี confirmation เพราะไม่ใช่ธุรกรรมที่รองรับ Undo
- ปุ่มบันทึกอยู่ด้านล่าง safe area, ช่องกรอก 16px+, touch targets สูงอย่างน้อย 44px และมี skeleton ระหว่างโหลด
- iPhone launch screens แบบ portrait light/dark เตรียมสำหรับขนาด 375×667@2, 390×844@3, 393×852@3, 428×926@3, 430×932@3 ขนาดอื่นใช้พฤติกรรม splash ของ OS; ยังต้องตรวจบนเครื่องจริง
- สร้างภาพ launch ใหม่ได้ด้วย `node scripts/splash.mjs`

## 14. Semantic colors, wallets และไอคอน

- CSS tokens: `--income`, `--expense`, `--transfer`, `--warning`, `--danger` และกลุ่ม icon tone อาหาร/เดินทาง/ช้อปปิ้ง ฯลฯ มีค่าทั้ง Light/Dark
- Tailwind semantic utilities: `text-income`, `text-expense`, `text-transfer`, `bg-budget-warning`, `bg-budget-danger` ฯลฯ
- `accounts.kind`: `bank`/`cash`/`credit`; `last_four` เก็บเฉพาะเลขท้าย 4 หลัก ไม่เก็บเลขบัตรเต็ม; `credit_limit` สำหรับแถบวงเงิน
- บัตรเครดิตแสดงใช้วงเงินจาก `max(0, -ยอดบัญชี)` หนี้ตั้งต้นที่ใส่เป็นจำนวนบวกในฟอร์มจะเก็บเป็น `initial_balance` ติดลบ วงเงินไม่ถือเป็นเงินที่มีอยู่และไม่ถูกนำไปรวมยอดคงเหลือ
- ธนาคารพื้นเข้ม, เงินสดพื้นเรียบมีขอบ, เครดิตพื้นม่วง; การ์ด 16px/padding 16px และเลื่อนแนวนอน snap บนมือถือ (กว้าง 85%)
- ไม่มีโลโก้ธนาคารจริงหรืออิโมจิ ใช้ Lucide SVG เส้น 1.75 แทน ไม่อ้างว่าเชื่อมกับธนาคารใด
- `categories.icon` เก็บชื่อเช่น `utensils`, `coffee`, `bus`, `shopping-bag` ตรวจ whitelist ใน PostgreSQL และใช้ map ที่ `src/components/CategoryIcon.tsx`
- ข้อมูลเดิมที่ยังไม่มี fields เหล่านี้มี fallback จากชื่อโดยไม่ลบข้อมูล แต่ **ก่อนบันทึก metadata บนคลาวด์ ต้องรัน migration ที่สอง**
- **ยังไม่มีระบบโอนระหว่างบัญชี** มีเพียง token สีฟ้าและไอคอน `arrow-left-right` เตรียมไว้ ไม่สร้างคู่ income/expense ปลอม และยังไม่มีการคิดดอกเบี้ย/วันตัดรอบ/ชำระบัตรอัตโนมัติ

## 15. BalanceCard แบบ CSS 3D

- Component: `src/components/BalanceCard.tsx` / styles: `BalanceCard.css` ไม่ติดตั้งแพ็กเกจหรือบริการเพิ่ม
- CSS perspective + preserve-3d: wordmark/owner Z=12px, chip/monthly totals Z=24px, balance Z=42px
- PointerMove อัปเดต tilt/glare ผ่าน ref และ requestAnimationFrame ครั้งละไม่เกินหนึ่งงาน ไม่ rerender React ทุก pointer event และไม่ขอ DeviceOrientation permission
- `touch-action: pan-y` ยังเลื่อนหน้าแนวตั้งได้ pointerup ของ touch, pointercancel และ pointerleave คืนการเอียง
- เอียงอัตโนมัติเบา ๆ เป็นจังหวะพร้อมช่วงพัก หยุดเมื่อโต้ตอบ/โฟกัส/พลิกหลัง/การ์ดพ้นจอ/แท็บถูกซ่อน และปิดทั้งหมดเมื่อ `prefers-reduced-motion: reduce`
- มีปุ่มหยุด idle motion ใน session สำหรับเครื่องเก่า/ผู้ที่ไม่ต้องการ animation แสงและการเอียงตาม pointer ยังทำงาน เว้นแต่เปิด reduced motion
- ปัจจุบันเป็นบัตรหน้าเดียว ไม่มีปุ่มพลิก ไม่มีด้านหลัง (เอาออกตามคำขอ) ยังใช้ CSS 3D และ `-webkit-backface-visibility` กับหน้าบัตร
- สีวัตถุบัตรคงที่ ไม่อิง theme/accent ของแอป ข้อความบนบัตรใช้สีคงที่เช่นกัน
- ปุ่มตาเก็บ boolean ใน `smart-expense-hide-balance-v1` ไม่เก็บยอดเงินจริงเพิ่ม และติดตามการเปลี่ยนจากแท็บอื่น ถ้า storage ถูกปิดจะแจ้งเตือนแต่ยังซ่อนใน session ได้
- ซ่อนยอดรวมและรายรับ/รายจ่ายเดือน **ภายในบัตรนี้เท่านั้น** ไม่ใช่ privacy mode ทั้งแอป รายการล่าสุด/งบ/Reports ยังแสดงข้อมูลตามปกติ และการซ่อนไม่ใช่การเข้ารหัสหรือ access control
- regression tests ที่ `e2e/balance-card.spec.ts`: ไม่มีปุ่มพลิก/ด้านหลัง, persisted privacy, depth, fixed theme palette, pointer glare/reset, reduced motion และการไม่ล้นจอ

## 16. เป้าหมายที่อยากได้

- เข้าผ่านเมนู “เป้าหมายที่อยากได้” หรือการ์ดทางลัดบน Dashboard
- ตั้งชื่อสิ่งที่อยากได้ ราคาเป้าหมาย และ **เงินที่เก็บแล้วรวมทั้งหมด** (ไม่ใช่ยอดที่จะเติมเพิ่ม)
- เลือก “อยากได้ภายในวันที่”: เร็ว 30 วัน / พอดี 90 วัน / ค่อยเป็นค่อยไป 180 วัน หรือกำหนดวันที่เอง ระบบปัดยอดต่อวันขึ้นถึงสตางค์เพื่อไม่ให้เก็บขาด
- หรือเลือก “เก็บไหววันละเท่านี้”: ใส่บาท/วัน ระบบคำนวณจำนวนวันและวันที่คาดว่าจะถึงเป้าหมาย เริ่มนับงวดวันถัดจากวันนี้
- แสดงแผนต่อวัน, ต่อสัปดาห์ (7 วัน), ต่อ 30 วัน ไม่ใช่เดือนปฏิทิน และงวดสุดท้ายอาจจ่ายน้อยกว่ายอดมาตรฐาน
- แผนตามวันคำนวณใหม่จากเงินที่ยังขาดและวันที่เหลือทุกครั้งที่เปิดหน้า เมื่อเลยกำหนดจะแจ้งให้ปรับแผน ไม่แสดงคำรับประกันว่าจะครบแล้ว
- แผนรายวันคำนวณวันสำเร็จใหม่จาก “ยอดเก็บจริงที่คุณอัปเดต” ถ้าไม่ได้อัปเดตยอด วันคาดการณ์จะเลื่อนตาม ไม่เติมเงินอัตโนมัติ
- เงินเหลือเฉลี่ยอ้างอิงสูงสุด 3 เดือนปฏิทินที่จบแล้ว โดยนับเฉพาะเดือนที่มีธุรกรรม เป็นข้อมูลย้อนหลังที่อาจไม่ครบ ไม่ใช่การรับรองความสามารถในการออม
- เตือนเมื่อยอดต่อ 30 วันรวมทุกเป้าหมายมากกว่าเงินเหลือเฉลี่ย และแนะนำให้เลื่อนวัน/ลดเงินต่อวัน/โฟกัสทีละเป้าหมาย
- **ไม่ย้ายเงินจริง ไม่สร้างรายรับ/รายจ่าย ไม่กันเงินใน Wallet อัตโนมัติ** ผู้ใช้ต้องอัปเดตยอดเงินจริงที่กันไว้ และอย่านับเงินก้อนเดียวซ้ำในหลายเป้าหมาย
- ไม่มีดอกเบี้ย ผลตอบแทน การเปลี่ยนแปลงราคา หรือ AI/API เสียเงิน สูตรคำนวณใน `src/lib/goals.ts`
- Demo เดิมเพิ่ม collection ว่าง `savings_goals` ให้อัตโนมัติโดยไม่ลบข้อมูลเก่า รวมในการสำรอง JSON ด้วย
- Cloud ใช้ตาราง `savings_goals` มี user_id/RLS ทุก operation และ Realtime ต้องรัน **migration 003** ก่อนใช้เวอร์ชันนี้ ไม่ต้องรัน 001/002 ซ้ำ
- การอัปเดตยอดเป็นการตั้งยอดรวมล่าสุด ไม่ใช่การบวกยอดแบบสะสม หากแก้เป้าหมายเดียวกันหลายอุปกรณ์พร้อมกัน ค่าบันทึกล่าสุดจะชนะ
# iPhone Shortcuts automation

โครงสร้างโค้ดที่แยกหน้า/component และวิธีตรวจของที่เลิกใช้ในฐานข้อมูลอย่างปลอดภัย: [ARCHITECTURE.md](ARCHITECTURE.md)

**แอปจริงไม่มีโหมดทดลองแล้ว** ต้องเข้าสู่ระบบด้วยบัญชี Supabase การเปลี่ยน responsive รอบนี้ไม่ต้องรัน SQL เพิ่ม เน้น iPhone 13 Pro (390 × 844), safe area, ขนาดตัวอักษรช่องกรอก และฟอร์มเมื่อเปิดคีย์บอร์ด

ข้อมูลตัวอย่างใช้เฉพาะชุดทดสอบ `npm run build:e2e` ซึ่งแยกออกไปที่ `dist-e2e` และถูกกันออกจาก Vercel ไม่ใช่ทางเข้าใช้งานจริง `npm run build` / `npm run dev` ไม่มีปุ่มหรือเส้นทางเปิดโหมดนี้ ข้อมูลทดลองเก่าในเบราว์เซอร์ไม่ได้ถูกลบทิ้ง แต่ไม่ถูกนำมาแสดงแทนข้อมูลบัญชีจริง

ตรวจ build จริงที่ไม่มีโหมดทดลองด้วย `npm run test:production` และตรวจฟังก์ชัน/หลายขนาดหน้าจอด้วย `npm run test:e2e`

ใช้งานส่วนตัว จัดหมวดรายการอัตโนมัติภายหลัง และตั้ง username ให้บัญชีเดิม: [PERSONAL-SETUP.md](PERSONAL-SETUP.md)

การรับแจ้งเตือนกรุงไทยผ่าน Shortcut และจุดรับข้อมูล Vercel อยู่ใน [SHORTCUT-SETUP.md](SHORTCUT-SETUP.md)
ต้องรัน migration 004 และ deploy API ก่อนใช้งานจริง ยังต้องทดสอบบนเครื่องเมื่อหน้าจอล็อก ไม่ใช่การเชื่อม API ธนาคารโดยตรง
