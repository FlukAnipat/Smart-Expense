# แก้ username login โดยไม่ล้างข้อมูล

## ผลตรวจเว็บจริง 9 ธ.ค. 2026

POST `/api/username-login` ด้วยชื่อสมมติ (ไม่ใช่บัญชีจริง) ได้ HTTP 503:
“ยังไม่ได้เปิดล็อกอินด้วย username ฝั่งเซิร์ฟเวอร์ กรุณาใช้อีเมลก่อน”
โค้ดรุ่นนั้นตอบข้อความนี้เฉพาะเมื่อ URL, public key หรือ backend secret ขาด จึงยังไม่ถึงขั้นตรวจชื่อหรือรหัสผ่าน
ยังไม่มีสิทธิ์ตรวจ env Vercel หรือฐานข้อมูลจริงโดยตรง ไม่ได้ยืนยันว่า schema จริงครบแล้ว

## ลำดับแก้ ไม่ย้อนรัน SQL เก่า

1. Vercel → โปรเจกต์เดิม → Settings → Environment Variables → Production
2. ต้องมี Project URL และ public key เดิม (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`)
3. เพิ่ม **อย่างใดอย่างหนึ่ง**: `SUPABASE_SECRET_KEY` (backend secret ใหม่) หรือ `SUPABASE_SERVICE_ROLE_KEY` (legacy service-role)
   เอาจาก Supabase โปรเจกต์เดียวกัน ห้ามใช้ anon key แทน backend secret ห้ามตั้งชื่อขึ้นต้น `VITE_` สำหรับ backend secret
4. ไม่ต้องตั้ง URL/keys อีกชุดหากใช้ fallback เดิมแล้ว ถ้าตั้ง `SUPABASE_URL` ด้วย ต้องตรง `VITE_SUPABASE_URL`
5. Deploy โค้ดล่าสุดรวม `server/` และ `api/` แล้ว Redeploy หลังแก้ env
6. เปิด `https://smart-expense-taupe.vercel.app/api/username-login` ด้วยเบราว์เซอร์:
   - `configured`: env ครบ **ไม่ใช่หลักฐานว่ารหัสผ่าน/schema ใช้งานได้**
   - `LOGIN_CONFIG_MISSING`: ระบุชื่อ env ที่ขาด โดยไม่เปิดเผยค่า
   - `LOGIN_PROJECT_MISMATCH`: server กับ browser ชี้คนละโปรเจกต์
7. ใน Supabase SQL Editor รัน `supabase/diagnostics/login.sql` (อ่านอย่างเดียว)
   ผลมีแต่ flags/counts ไม่แสดง username/email/password/keys สามารถส่งผลมาตรวจได้
8. ตรวจ `missing_login_key`, `mismatched_login_key`, `duplicate_display_name_groups`, `auth_without_profile`
   ควรเป็น 0 ส่วน functions/trigger flags ควร true หากไม่ใช่ ให้ประเมินผลก่อนเลือก migration ที่ขาด ไม่ย้อนรัน 005/006 หลัง 007
9. ทดสอบชื่อที่แสดง + รหัสผ่านปัจจุบันกับระบบจริงเอง ชื่อสมมติไม่สามารถพิสูจน์รหัสผ่านบัญชีจริงได้
10. หากรหัสผ่านเคยส่งในแชต ให้กู้/เปลี่ยนรหัสผ่านทางอีเมล ไม่ส่งรหัสผ่านหรือ keys มาอีก

## ลดส่วนซ้ำ

- `profiles.full_name` เป็นแหล่งชื่อที่ใช้แสดงในแอป และ trigger สร้าง `username` เป็นคีย์ค้นหาอัตโนมัติ ไม่ใช่อีกชื่อที่ต้องกรอก
- เปลี่ยนชื่อครั้งเดียวใน profiles ไม่เขียนชื่อซ้ำเข้า Auth metadata อีกต่อไป ชื่อ metadata เก่าไม่ถูกลบทิ้งเพราะอาจเป็นข้อมูลเดิม
- Supabase Auth ยังดูแลอีเมลและ password hash ไม่คัดลอกไป profiles
- **หลังล็อกอินจริงสำเร็จและ deploy รุ่นใหม่แล้วเท่านั้น** สามารถรัน `supabase/cleanup/remove_legacy_login_view.sql`
  เพื่อลบ compatibility view `login_usernames` ซึ่งไม่มีข้อมูลที่เก็บแยก ไม่ใช้ CASCADE และจะไม่ลบหากยังเป็น table
- เก็บ RPC `set_login_username` ไว้เป็นเส้นทางเปลี่ยนชื่อเดียวที่ UI เรียก ไม่เพิ่ม RPC ซ้ำเพียงเพื่อเปลี่ยนชื่อฟังก์ชัน
- เก็บตารางจำกัดการเดารหัสและใบรับแจ้งเตือนกันซ้ำไว้ เพราะมีหน้าที่ด้านความปลอดภัย/ความถูกต้อง
- ไม่ต้องรัน cleanup เพื่อแก้ env และอย่าลบ tables/RLS/ผู้ใช้/ธุรกรรมเพื่อแก้ล็อกอิน
