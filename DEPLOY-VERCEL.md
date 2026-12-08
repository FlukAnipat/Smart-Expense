# Deploy Smart Expense บน Vercel + Supabase

Vercel ให้บริการ React/PWA ส่วนข้อมูลและ Authentication อยู่ที่ Supabase เดิม ไม่ต้องย้ายฐานข้อมูล
สำหรับเว็บส่วนตัวเลือก Vercel Hobby และ Supabase Free ตรวจข้อจำกัดและเงื่อนไขแผนก่อนใช้ ไม่เปิด paid add-ons

## ก่อนเริ่ม

หน้า “รอจัดหมวด” และใช้ชื่อที่แสดงล็อกอินบัญชีเดิม: ดู [PERSONAL-SETUP.md](PERSONAL-SETUP.md) (migrations 005 → 006 → 007; username ต้องใช้ server-only env เพิ่ม)

หากต้องการรับแจ้งเตือนผ่าน iPhone Shortcuts ให้ทำตาม [SHORTCUT-SETUP.md](SHORTCUT-SETUP.md) และรัน migration 004 เพิ่มหลัง 001–003

1. Supabase ต้องรัน migrations 001 → 002 → 003 ครบ หากรันแล้วอย่ารันซ้ำ
2. ใช้ Project URL และ Publishable/anon key เท่านั้น ห้ามใส่ secret/service_role/database password ในตัวแปร VITE_*
3. `.env.local` ใช้เฉพาะเครื่อง ไม่ถูกนำขึ้น Git/CLI upload ตาม `.gitignore` และ `.vercelignore`
4. ค่า env ของ Vite ฝังตอน build ต้องใส่ที่ Vercel ก่อน build และ redeploy ทุกครั้งที่แก้

## วิธี A: GitHub → Vercel (แนะนำ)

1. สร้าง private repository บน GitHub แล้วอัปโหลดโค้ดจากรากโปรเจกต์ (มี package.json และ vercel.json)
2. ไม่อัปโหลด `.env.local`, node_modules, dist หรือไฟล์สำรองข้อมูลการเงินจริง
3. Vercel → Add New → Project → Import Git Repository → เลือก repository
4. Framework: **Vite**; Root directory: โฟลเดอร์ที่มี package.json; Build: `npm run build`; Output: `dist`
5. Project Settings → Node.js Version: เลือก **22.x**; install ใช้ `npm ci` หรือค่า default ของ Vercel ที่อ่าน package-lock.json
6. เพิ่ม Environment Variables ก่อน Deploy:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_PUBLISHABLE_OR_ANON_KEY
   ```

7. ตั้ง scope **Production**; Preview ให้เลือกเฉพาะเมื่อต้องการให้ preview ใช้ฐานข้อมูลเดียวกัน และคง deployment protection/สิทธิ์เข้าถึงอย่างเหมาะสม
8. Deploy แล้วจด production domain ที่คงที่จาก Project → Domains เช่น `https://smart-expense-example.vercel.app`
9. อย่าใช้ URL deployment ที่สุ่มเปลี่ยนทุกครั้งเป็น Site URL ของ Supabase

## วิธี B: CLI ไม่ต้องมี GitHub

รันจาก `D:\Web\Smart Expense`:

```powershell
npx vercel login
npx vercel link
npx vercel env add VITE_SUPABASE_URL production
npx vercel env add VITE_SUPABASE_ANON_KEY production
npx vercel --prod
```

- `link` เลือกบัญชีของคุณ สร้าง project ใหม่หรือเชื่อม project เดิม
- ตอน add env ใส่ค่าจริงใน prompt ของ CLI ไม่ใส่ secret ลงในแชตหรือ command history
- ตั้ง Node.js 22.x ใน Project Settings
- เมื่อ CLI ถาม directory ให้ใช้ `./` หากอยู่รากโปรเจกต์
- `.vercel` เป็น metadata ของเครื่อง ไม่ commit ขึ้น Git
- ไม่ใช้ `--prebuilt` เว้นแต่เข้าใจการ build ด้วย production env เพราะ dist ที่ build ด้วย env เก่าอาจเชื่อมคนละโปรเจกต์

## Supabase URL Configuration

Authentication → URL Configuration:

**Site URL**

```text
https://YOUR_PROJECT.vercel.app
```

**Redirect URLs**

```text
https://YOUR_PROJECT.vercel.app
http://localhost:5173
http://localhost:4173
```

เพิ่ม `127.0.0.1` เฉพาะถ้าใช้ address นั้นด้วย ช่วงแรกไม่เปิด wildcard redirect ให้ทุก preview URL
หากใช้ custom domain เปลี่ยน Site URL และเพิ่ม redirect exact domain ใหม่ จากนั้นตรวจอีเมลยืนยันและกู้รหัสผ่านอีกครั้ง

## Authentication และเว็บส่วนตัว

- Email provider และ Confirm email ตั้งตาม README
- Supabase default SMTP มีข้อจำกัดที่อยู่อีเมลและ rate limit ไม่ใช่ SMTP production
- ถ้าใช้เฉพาะตัวเอง หลังสร้างบัญชีสำเร็จสามารถปิด **Allow new users to sign up** ใน Supabase (อย่าปิด Email sign-in provider) เพื่อลดผู้สมัครที่ไม่ต้องการ
- ถ้าต้องการเปิดให้ผู้อื่นสมัคร ให้คง signup และเตรียม custom SMTP/การป้องกัน abuse ตามข้อกำหนดผู้ให้บริการ
- ห้ามแก้ปัญหาบันทึกไม่ได้โดยปิด RLS

## ตรวจหลัง Deploy

1. เปิด production URL → Login จริง ไม่กดเข้าโหมดทดลอง
2. หน้า settings ต้องแสดง Supabase Cloud ไม่ใช่ข้อมูลตัวอย่าง
3. เพิ่มรายการ → ตรวจ Table Editor → เปิด browser/device ที่สองด้วยบัญชีเดิมดูการซิงก์
4. ทดลองแก้ไข/ลบ/Undo และตั้งเป้าหมาย
5. ทดสอบลิงก์ยืนยันและลืมรหัสจากอีเมล ต้องกลับ production domain
6. Safari iPhone → แชร์ → เพิ่มไปยังหน้าจอโฮม
7. ถ้าเคยเปิดเวอร์ชันเก่า บันทึกงานก่อนกดอัปเดต PWA

`vercel.json` เตรียม Vite build, SPA fallback (ไม่ rewrite ไฟล์ assets), security headers และ no-cache สำหรับ sw.js แล้ว
Cloudflare `_headers`/`_redirects` ไม่ใช่ config ของ Vercel และไม่ต้องแก้ไฟล์เหล่านั้นเมื่อ Deploy ที่ Vercel

### ปัญหาที่พบบ่อย

- ยังเป็น demo-only: env ไม่อยู่ใน Production หรือยังไม่ได้ redeploy หลังเพิ่ม env
- build ไม่ผ่าน: ตรวจ Node.js 22.x, Root Directory, package-lock และ Deployment → Build Logs
- API invalid key: URL/key ต้องมาจาก Supabase project เดียวกัน และไม่มี quote/ช่องว่าง/ขึ้นบรรทัดใหม่เกิน
- ไม่พบตาราง savings_goals: รัน migration 003
- ไม่ส่งอีเมล: ตรวจ Auth logs, SMTP authorization และ rate limit
- เปิดลิงก์แล้วเด้ง localhost: Site URL/Redirect URL ยังไม่ถูกต้อง
- เปิด PWA แล้วเจอหน้า Vercel login: ตรวจ Deployment Protection ของ production ให้ตรงกับวิธีใช้งานส่วนตัวที่ต้องการ
- Vercel Toolbar/Analytics ถูก CSP บล็อก: โปรเจกต์ไม่ต้องใช้บริการเหล่านี้ ปิดส่วนเสริมแทนการเปิด unsafe-inline ให้ script ทั้งหมด

## แหล่งเก็บข้อมูลหลังย้าย

Vercel: ไฟล์หน้าเว็บ/PWA เท่านั้น
Supabase: ผู้ใช้และข้อมูลการเงินจริง
เบราว์เซอร์: session login, preferences, quick-entry defaults และข้อมูล demo ถ้าเลือกเข้า demo
การย้ายจาก localhost ไป vercel.app ไม่ย้าย localStorage; Login บัญชีเดิมจะดึงข้อมูลคลาวด์เดิมได้
