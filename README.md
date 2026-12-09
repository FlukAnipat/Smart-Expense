# Smart Expense

เว็บจัดการรายรับ–รายจ่ายส่วนตัว ภาษาไทย เน้น iPhone 13 Pro พร้อมใช้งานบนมือถือ แท็บเล็ต และคอมพิวเตอร์

**React · TypeScript · Vite · Supabase · Vercel · PWA**

## ใช้งานในเครื่อง

ใช้ Node.js 22.12+ และ npm

```powershell
npm ci
npm run dev
```

เปิด http://localhost:5173 ตั้งค่า Supabase ใน `.env.local` ตาม `.env.example` แล้วเข้าสู่ระบบด้วยชื่อที่แสดงหรืออีเมลและรหัสผ่าน ไม่มีโหมดทดลองในแอปจริง

ห้าม commit `.env.local` หรือใส่ backend secret ในตัวแปร `VITE_*`

## ฟีเจอร์

- บัตรบัญชีซ้อนกัน ยอดรวมแบบข้อความ และรายการล่าสุดแยกตามบัตร
- บันทึก แก้ไข ค้นหา ลบ/Undo และส่งออกรายการ
- รับแจ้งเตือนกรุงไทยผ่าน iPhone Shortcut ที่ตั้งค่าไว้ พร้อมตรวจข้อความและกันซ้ำ
- คิวรอจัดหมวด เลือกบัญชี จัดหมวดและเติมรายละเอียดทีละรายการหรือหลายรายการ
- ปฏิทินรายรับ–รายจ่าย กราฟ และสรุปย้อนหลัง 12 เดือน
- งบประมาณ รายการประจำ เป้าหมายเก็บเงิน นำเข้า CSV/ข้อความ
- ธีมสว่าง/มืด ติดตั้ง PWA และสำรองข้อมูล

## คู่มือ

| เรื่อง | ไฟล์ |
|---|---|
| Deploy และตั้งค่า Supabase/Vercel | [DEPLOY-VERCEL.md](DEPLOY-VERCEL.md) |
| แจ้งเตือนกรุงไทย → เว็บ | [SHORTCUT-SETUP.md](SHORTCUT-SETUP.md) |
| ตั้งค่าบัญชีส่วนตัวและชื่อเข้าสู่ระบบ | [PERSONAL-SETUP.md](PERSONAL-SETUP.md) |
| ตรวจปัญหาล็อกอิน | [LOGIN-TROUBLESHOOTING.md](LOGIN-TROUBLESHOOTING.md) |
| โครงสร้างโค้ดและ database cleanup | [ARCHITECTURE.md](ARCHITECTURE.md) |

ใช้ Vercel เป็นโฮสต์หลัก ไม่ใช้ config Cloudflare เก่า
โปรเจกต์ใหม่รัน migrations ตามลำดับ ส่วนฐานข้อมูลเดิมรันเฉพาะที่ยังขาด **ไม่ย้อนรันไฟล์เก่าซ้ำ**

## ตรวจคุณภาพ

```powershell
npm run typecheck
npm test
npx playwright install chromium webkit
npm run test:e2e
npm run test:production
```

`test:e2e` ใช้ข้อมูลตัวอย่างใน `dist-e2e` แยกจาก `dist` ที่ deploy จริง
การทดสอบขนาด iPhone/WebKit ไม่แทนการทดสอบบน iPhone เครื่องจริง

## โฟลเดอร์ที่ใช้งาน

```text
src/            หน้า UI, components, store และการคำนวณ
api/            Vercel endpoints
server/         ตัวช่วยที่ใช้เฉพาะ backend
supabase/       migrations, diagnostics, cleanup และ SQL tests
public/         ไอคอน PWA, launch images และ theme init
scripts/        สร้างไอคอนและ launch images ใหม่
tests/          Unit/PostgreSQL tests
e2e/            Browser tests ของฟีเจอร์และ responsive
production-e2e/ ตรวจ build จริงและการบังคับล็อกอิน
```

`node_modules`, `dist`, `dist-e2e`, `test-results`, `playwright-report` และ `production-test-results`
เป็นไฟล์ติดตั้ง/ไฟล์ที่สร้างขึ้น ไม่ใช่ source ที่ต้องแก้ และถูกกันออกจาก Git อยู่แล้ว

## ข้อจำกัดสำคัญ

- รายการแจ้งเตือนไม่ใช่ API ยืนยันธุรกรรมของธนาคาร ไม่รับประกันว่าจะรับครบทุกครั้ง และยังไม่มีคิว retry ออฟไลน์
- ไม่เดาว่าซื้ออะไรจากจำนวนเงิน ให้เติมหมวดและรายละเอียดเมื่อสะดวก
- ยังไม่มีระบบโอนระหว่างบัญชีอัตโนมัติ ต้องตรวจไม่ให้นับเป็นรายรับ/รายจ่ายจริงซ้ำ
- รายการประจำทำงานเมื่อกดประมวลผล ไม่ใช่ scheduler เบื้องหลัง
- คลาวด์ต้องออนไลน์เพื่อโหลด/บันทึก ไม่มีสำเนาข้อมูลการเงินจริงสำหรับแก้ไขออฟไลน์
- JSON backup ไม่รวมบัญชี Auth และ backend secrets และยังไม่มีปุ่ม restore JSON
- ตรวจยอดกับ statement และสำรองข้อมูลเป็นระยะ Free tier มีโควตาและเงื่อนไขของผู้ให้บริการ
