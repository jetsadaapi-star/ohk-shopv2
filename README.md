# OHK SHOP — O-TOP ฮักกาฬสินธุ์

ตลาดออนไลน์แบบผู้ขายหลายคน (multi-vendor marketplace) สำหรับสินค้า OTOP จังหวัดกาฬสินธุ์
คล้าย Shopee/Lazada — มีระบบโซนตามอำเภอ, คลิป/ไลฟ์ปักตะกร้า, คอมมิชชั่น, เชิญเพื่อน,
คะแนนสะสม, ชำระเงินผ่าน QR PromptPay บัญชีกลาง และระบบจัดการหลังบ้านครบ

## Tech Stack

- **Next.js 16** (App Router) + TypeScript + Tailwind CSS v4
- **tRPC** — API type-safe / **Prisma** + PostgreSQL
- **Auth.js (NextAuth v5)** — ล็อกอินด้วยเบอร์โทร + รหัสผ่าน, แยก role
- **lucide-react** — ไอคอน (ไม่ใช้ emoji)
- **promptpay-qr** — สร้าง QR PromptPay บัญชีกลาง
- PWA (manifest + service worker)
- เฟสถัดไป: Cloudflare Stream (คลิป/ไลฟ์), Pusher (เรียลไทม์), BullMQ + Redis (งานเบื้องหลัง)

## เริ่มต้นใช้งาน

ต้องมี **Node.js 20+** และ **Docker** (สำหรับ Postgres + Redis)

```bash
# 1. คัดลอกค่า env แล้วแก้ไขตามต้องการ
cp .env.example .env

# 2. เปิดฐานข้อมูล Postgres + Redis
npm run db:up

# 3. สร้างตาราง + ข้อมูลตัวอย่าง (18 อำเภอ, หมวดหมู่, ร้าน/สินค้าตัวอย่าง)
npm run db:migrate
npm run db:seed

# 4. รัน dev server
npm run dev
```

เปิด http://localhost:3000

> ถ้าไม่มี Docker — ติดตั้ง PostgreSQL/Redis เองแล้วแก้ `DATABASE_URL` / `REDIS_URL` ใน `.env`

### บัญชีทดลอง (จาก seed)

| บทบาท | เบอร์โทร | รหัสผ่าน |
|-------|----------|----------|
| แอดมิน | 0800000000 | admin1234 |
| ผู้ขาย | 0811111111 | seller1234 |

## โครงสร้างโปรเจกต์

```
src/
├─ app/
│  ├─ (shop)/        หน้าลูกค้า — แรก, สินค้า, รายละเอียด, คลิป, ไลฟ์, ตะกร้า
│  ├─ seller/        แดชบอร์ดผู้ขาย
│  ├─ admin/         ระบบจัดการหลังบ้าน (guard เฉพาะ ADMIN/STAFF)
│  ├─ login/         เข้าสู่ระบบ
│  ├─ api/           tRPC + Auth.js
│  └─ manifest.ts    PWA manifest
├─ server/
│  ├─ auth.ts        ตั้งค่า Auth.js
│  ├─ trpc.ts        tRPC init + procedure (public/protected/admin)
│  └─ routers/       zone, category, product
├─ components/       UI + คอมโพเนนต์ที่ใช้ซ้ำ
└─ lib/              prisma, promptpay, utils
prisma/
├─ schema.prisma     data model ทั้งหมด
└─ seed.ts           ข้อมูลเริ่มต้น
```

## สถานะการพัฒนา

**ทำงานได้แล้ว (เฟส 1):**
- โครงสร้าง 3 ส่วน (ลูกค้า/ผู้ขาย/แอดมิน) + schema ครบ + PWA
- หน้าแรก / รายการสินค้า (กรองโซน·หมวด·ค้นหา) / รายละเอียดสินค้า
- ตะกร้าสินค้า (แยกตามร้าน) → checkout → สร้างออเดอร์แยก SubOrder ตามร้าน
- ชำระเงิน QR PromptPay บัญชีกลาง → อัปโหลดสลิป → แอดมินยืนยัน
- กระเป๋าเงินร้านค้า (ledger) + ขอถอนเงิน + แอดมินอนุมัติถอน/คืนเงิน
- เปิดร้าน + เพิ่มสินค้า + คำนวณค่าคอมมิชชั่นตอนยืนยันชำระเงิน
- หลังบ้าน: แดชบอร์ด, คิวยืนยันสลิป, อนุมัติร้าน/KYC, อนุมัติถอนเงิน

**ที่ต้องทำต่อ:** จัดการออเดอร์ฝั่งร้าน, เชิญเพื่อน, คะแนนสะสม,
คลิป/ไลฟ์ (Cloudflare Stream), หน้าจัดการหลังบ้านที่เหลือ (สินค้า/โปรโมชั่น/รายงาน)

> ไฟล์อัปโหลด (สลิป/รูปสินค้า) เก็บที่ `public/uploads` สำหรับ dev — โปรดักชันเปลี่ยนเป็น Cloudflare R2/S3 ที่ `src/app/api/upload/route.ts`

## หมายเหตุสำคัญ

- **บัญชีกลาง PromptPay:** ตั้งค่า `PROMPTPAY_ACCOUNT` ใน `.env` (เลขบัตร ปชช. 13 หลัก หรือเบอร์โทร 10 หลัก)
- **จำนวนเงิน** เก็บเป็น **สตางค์ (integer)** ทั้งระบบ — ใช้ `formatBaht()` แสดงผล
- **การถือเงินลูกค้าในบัญชีกลาง (escrow)** อาจเข้าข่ายธุรกิจที่ต้องขออนุญาต ธปท. — ควรตรวจสอบด้านกฎหมายก่อนเปิดให้บริการจริง
