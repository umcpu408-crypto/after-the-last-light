# AFTER THE LAST LIGHT

เว็บไซต์ Time Capsule ธีม Dreamy / immersive

## ไฟล์ในโปรเจกต์
- `index.html`, `style.css`, `app.js`: เว็บไซต์ฝั่งผู้ใช้
- `config.js`: ค่าการเชื่อมต่อ Supabase (ใส่เฉพาะ Project URL และ anon/public key)
- `supabase/schema.sql`: โครงสร้างฐานข้อมูลและ RPC สำหรับสุ่มข้อความ
- `supabase/functions/capsule-api/index.ts`: Edge Function สำหรับสร้างข้อความ สุ่มข้อความ และตอบกลับผ่าน Resend

## สถานะปัจจุบัน
ไฟล์เว็บไซต์ถูกอัปโหลดไว้ที่ root ของ repository แล้ว แต่หน้าเว็บยังอยู่ในโหมดตัวอย่างจนกว่าจะตั้งค่า Supabase ใน `config.js` และตั้งค่า Edge Function secrets ให้ครบ การส่งข้อความและอีเมลจึงยังไม่พร้อมใช้งานจริงในตอนนี้

## ตั้งค่า Supabase
1. เปิด Supabase Dashboard ของโปรเจกต์
2. ไปที่ Project Settings → API แล้วคัดลอก Project URL และ anon/public key
3. ใส่ค่าทั้งสองลงใน `config.js`
4. ตรวจสอบว่ามีตาราง `public.capsules` และฟังก์ชัน `claim_random_capsule()` ตาม `supabase/schema.sql`
5. Deploy Edge Function `capsule-api` จากไฟล์ใน `supabase/functions/capsule-api/index.ts`

## ตั้งค่า Resend
เพิ่ม secrets ใน Supabase → Edge Functions → Secrets:
- `RESEND_API_KEY`
- `FROM_EMAIL` (อีเมลผู้ส่งที่ยืนยันโดเมนแล้ว)
- `ALLOWED_ORIGIN` (URL เว็บไซต์จริง)

ห้ามใส่ `SUPABASE_SERVICE_ROLE_KEY` หรือ `RESEND_API_KEY` ในไฟล์ frontend หรือ GitHub repository

## เปิด GitHub Pages
1. เปิดแท็บ Settings ของ repository
2. เลือก Pages
3. ใน Build and deployment เลือก Deploy from a branch
4. เลือก branch `main` และ folder `/ (root)) แล้วกด Save
5. รอ GitHub สร้าง URL เว็บไซต์ในหน้า Pages

URL repository: https://github.com/umcpu408-crypto/after-the-last-light

## ก่อนเปิดให้คนทั่วไปใช้
ควรเพิ่ม CAPTCHA / rate limiting, การยืนยันอีเมล, การรายงานเนื้อหา และนโยบายความเป็นส่วนตัว รวมถึงทดสอบ CORS และการยืนยันตัวตนของ Edge Function ก่อนรับข้อมูลจริง
