# แผนงาน: OHK SHOP — O-TOP ฮักกาฬสินธุ์ (Multi-vendor Marketplace)

## Context (ทำไมต้องทำ)
ลูกค้าต้องการสร้างแพลตฟอร์มอีคอมเมิร์ซแบบ "ผู้ขายหลายคน" (multi-vendor marketplace)
คล้าย Shopee/Lazada เน้นสินค้า OTOP ของจังหวัดกาฬสินธุ์ จุดเด่นคือ:
แบ่งโซนตามอำเภอ, ขายผ่านคลิปสั้น/Live สดแบบปักตะกร้า (คล้าย TikTok),
มีระบบคอมมิชชั่น/เชิญเพื่อน/คะแนนสะสม และชำระเงินผ่านบัญชีกลางด้วย QR PromptPay

โปรเจกต์เป็น greenfield (ไดเรกทอรี `d:\jetsada\ohk-shop` ว่างเปล่า)
แผนนี้ครอบคลุม: สถาปัตยกรรม + tech stack + data model + ฟีเจอร์ทั้งหมด + การวางโครงโปรเจกต์เริ่มต้น

### การตัดสินใจที่ยืนยันกับลูกค้าแล้ว
- **ช่องทาง:** เว็บ responsive + PWA (ติดตั้งบนมือถือได้ ไม่มีแอป native ในเฟสนี้)
- **วิดีโอ/Live:** ใช้บริการสำเร็จรูป (managed) — ไม่ self-host
- **ชำระเงิน:** QR PromptPay แบบ static จากบัญชีกลาง + อัปโหลดสลิป + ยืนยัน (ระบบช่วยตรวจ + แอดมินอนุมัติ)
- **ขอบเขต:** แผนสถาปัตยกรรมเต็ม + เริ่ม scaffold โครงโปรเจกต์จริง

---

## 1. Tech Stack ที่แนะนำ

| ชั้น | เทคโนโลยี | เหตุผล |
|------|-----------|--------|
| Framework | **Next.js 15 (App Router) + TypeScript** | Full-stack เดียวจบ, SSR/SEO ดีสำหรับหน้าสินค้า, รองรับ PWA |
| UI | **Tailwind CSS + shadcn/ui** | ปรับแต่งเร็ว, คอมโพเนนต์พร้อมใช้ |
| ไอคอน | **lucide-react** | ใช้ icon แทน emoji ตามที่ลูกค้ากำหนด |
| State/Data | **TanStack Query + Zustand** | จัดการ server/client state |
| API | **tRPC** (type-safe) บน Route Handlers | ไม่ต้องเขียน schema ซ้ำ, type ปลอดภัยทั้งระบบ |
| Database | **PostgreSQL 16** | รองรับ transaction การเงิน, full-text search, JSON |
| ORM | **Prisma** | Migration ชัดเจน, type-safe |
| Auth | **Auth.js (NextAuth v5)** | เบอร์โทร + OTP, อีเมล, แยก role (customer/seller/admin) |
| Cache/Queue | **Redis (Upstash) + BullMQ** | งานเบื้องหลัง: คำนวณคอมมิชชั่น, แจ้งเตือน, ตัดสต๊อก |
| Realtime | **Pusher / Ably (managed)** | แชต Live, ยอดคนดู, ปักตะกร้าเรียลไทม์, แจ้งเตือน |
| Media (รูป) | **Cloudflare R2** (S3-compatible) | เก็บรูปสินค้า/สลิป ราคาถูก |
| วิดีโอ/Live | **Cloudflare Stream** | คลิปสั้น (VOD) + Live streaming + ปรับความละเอียดอัตโนมัติ ในบริการเดียว |
| Search | PostgreSQL FTS → **Meilisearch** (เฟสถัดไป) | เริ่มเบา ขยายภายหลัง |
| PWA | **Serwist (next-pwa)** | Service worker, ติดตั้งหน้าจอ, push notification |
| QR PromptPay | ไลบรารี **promptpay-qr** | สร้าง QR จากเลขบัตร ปชช./เบอร์โทรบัญชีกลาง |
| ตรวจสลิป | **EasySlip / SlipOK API** | อ่านสลิปอัตโนมัติช่วยแอดมินยืนยัน |
| Deploy | **Docker** → VPS/Railway/Render | มี worker + Redis จึงเหมาะ container มากกว่า serverless ล้วน |

---

## 2. สถาปัตยกรรมระบบ (ภาพรวม)

```
[ PWA / เว็บเบราว์เซอร์ ]
        |
   Next.js (App Router) ── tRPC API ── PostgreSQL (Prisma)
        |                     |
   Auth.js              BullMQ Worker ── Redis
        |                     |
   Cloudflare Stream     External APIs:
   Cloudflare R2         - PromptPay QR
   Pusher/Ably           - EasySlip (ตรวจสลิป)
                         - ขนส่ง (Flash/J&T/ไปรษณีย์)
```

3 ส่วนหลัก: **เว็บลูกค้า/ผู้ขาย** (Next.js) · **หลังบ้านแอดมิน** (เส้นทาง `/admin` แยก layout) · **Worker** (งานเบื้องหลัง)

---

## 3. Data Model หลัก (Prisma schema)

กลุ่มผู้ใช้และโซน:
- `User` (role: CUSTOMER/SELLER/ADMIN/STAFF), `Address`
- `Zone` — 18 อำเภอกาฬสินธุ์ (เมือง, ยางตลาด, กมลาไสย, กุฉินารายณ์, สหัสขันธ์ ฯลฯ)
- `Shop` — สังกัด 1 zone, มี KYC, สถานะอนุมัติ, badge OTOP

สินค้า:
- `Category` (รองรับหมวดย่อย), `Product`, `ProductVariant` (ตัวเลือก/ราคา/สต๊อก), `ProductImage`

คำสั่งซื้อ:
- `Cart`, `CartItem`
- `Order` (1 ออเดอร์), `SubOrder` (แยกตามร้าน), `OrderItem`
- `Shipment` (เลขพัสดุ/สถานะ/ผู้ให้บริการขนส่ง)

การเงิน (บัญชีกลาง):
- `Payment` + `PaymentSlip` (รูปสลิป + ผลตรวจ EasySlip + สถานะยืนยัน)
- `Wallet` (กระเป๋าของร้าน/ผู้ใช้), `WalletTransaction` (ledger ทุกการเคลื่อนไหว)
- `Withdrawal` (คำขอถอนเงินร้านค้า + สถานะอนุมัติ)
- `CommissionRule`, `CommissionTransaction`

การตลาด/เนื้อหา:
- `VideoClip` (คลิปสั้น) + `ClipProduct` (สินค้าปักตะกร้าในคลิป)
- `LiveStream` + `LiveProduct` (ปักตะกร้าใน Live) + `LiveChatMessage`
- `Referral` (รหัสเชิญเพื่อน) + `ReferralReward`
- `PointAccount` + `PointTransaction` (คะแนนสะสม)
- `Promotion` / `Coupon`, `FlashSale`
- `Review` (รีวิว+รูป+ดาว), `Wishlist`, `Notification`, `AuditLog`

> ทุกธุรกรรมการเงินใช้ระบบ **ledger** (double-entry) — ไม่แก้ยอดคงเหลือตรง ๆ เพื่อให้ตรวจสอบย้อนหลังได้

---

## 4. ฟีเจอร์ตามที่ลูกค้าระบุ

1. **ระบบโซน/พื้นที่** — กรองสินค้า/ร้านตามอำเภอ, หน้ารวมแต่ละโซน, ส่งในอำเภอเดียวกันค่าส่งถูกกว่า
2. **หมวดหมู่สินค้า** — หลายระดับ พร้อมหน้าหมวด + ฟิลเตอร์ราคา/โซน/เรตติ้ง
3. **คลิปปักตะกร้า (TikTok-style)** — ฟีดเลื่อนแนวตั้ง, แตะสินค้าในคลิปสั่งซื้อได้, อัปโหลดผ่าน Cloudflare Stream
4. **Live สดปักตะกร้า** — สตรีมผ่าน Cloudflare Stream, แชตเรียลไทม์ (Pusher), ปักสินค้าระหว่างไลฟ์, นับคนดู
5. **ระบบคอมมิชชั่น** — ผู้สร้างคลิป/ไลฟ์ที่ทำให้เกิดยอดขายได้ส่วนแบ่ง, แอดมินตั้งอัตราต่อหมวด/ร้าน, ตัดจ่ายเข้า Wallet
6. **ระบบเชิญเพื่อน** — รหัส/ลิงก์เชิญ, ให้คะแนน/เครดิตทั้งผู้เชิญและผู้ถูกเชิญเมื่อสั่งซื้อครั้งแรก
7. **คะแนนสะสม** — ได้คะแนนจากการซื้อ/รีวิว/เชิญเพื่อน, ใช้เป็นส่วนลด, มีระดับสมาชิก (tier)
8. **ชำระเงินบัญชีกลาง** — สร้าง QR PromptPay จากเลขบัตร ปชช./เบอร์บัญชีกลาง, ลูกค้าโอน+อัปสลิป, EasySlip ช่วยตรวจ, แอดมินยืนยัน → เงินเข้าระบบ pending แล้วปล่อยให้ร้านเมื่อจัดส่งสำเร็จ
9. **ถอนเงินร้านค้า** — ร้านขอถอนจาก Wallet, แอดมินอนุมัติ, บันทึก ledger + หลักฐานโอน

### ฟีเจอร์เพิ่มเติมที่แนะนำ
- แชตผู้ซื้อ–ผู้ขาย, Flash Sale / คูปอง / โค้ดส่งฟรี
- รีวิวพร้อมรูป + ระบบเรตติ้งร้าน, Wishlist/รายการโปรด
- ติดตามพัสดุเชื่อมขนส่งไทย (Flash, J&T, ไปรษณีย์ไทย)
- ระบบคืนเงิน/ข้อพิพาท (dispute), ใบเสร็จ/ใบกำกับภาษี
- Push notification ผ่าน PWA, ป้ายรับรอง OTOP
- แดชบอร์ดยอดขายของร้าน, ค้นหา + แนะนำสินค้า, แบนเนอร์/CMS หน้าแรก

---

## 5. ระบบหลังบ้าน (Admin) แบบครบ

เส้นทาง `/admin` แยก layout + สิทธิ์ตาม role:
- แดชบอร์ดสรุป (ยอดขาย, ออเดอร์, ร้านใหม่, รายได้ค่าคอม)
- จัดการผู้ใช้ / อนุมัติร้าน + ตรวจ KYC
- จัดการสินค้า + ตรวจสอบเนื้อหา (moderation)
- จัดการออเดอร์ + คิวยืนยันสลิป + คิวอนุมัติถอนเงิน
- ตั้งค่าคอมมิชชั่น / โปรโมชั่น / Flash Sale / คูปอง
- จัดการโซนอำเภอ + หมวดหมู่
- ตรวจสอบคลิป/Live, จัดการข้อพิพาท/คืนเงิน
- รายงาน/วิเคราะห์, ตั้งค่าระบบ (บัญชีกลาง, อัตราคะแนน), Audit log

---

## 6. โครงสร้างโปรเจกต์ที่จะ scaffold

```
ohk-shop/
├─ src/
│  ├─ app/
│  │  ├─ (shop)/        # หน้าลูกค้า: หน้าแรก, สินค้า, คลิป, live, ตะกร้า
│  │  ├─ (seller)/      # แดชบอร์ดผู้ขาย
│  │  ├─ admin/         # หลังบ้าน
│  │  └─ api/           # Route handlers + tRPC + webhooks
│  ├─ server/           # tRPC routers, services, ledger logic
│  ├─ components/ui/    # shadcn/ui
│  ├─ lib/              # prisma, auth, promptpay, stream, pusher
│  └─ workers/          # BullMQ jobs
├─ prisma/schema.prisma
├─ public/ (manifest.json, icons PWA)
├─ docker-compose.yml   # postgres + redis สำหรับ dev
└─ .env.example
```

### ขั้นตอน scaffold (หลังอนุมัติแผน)
1. `create-next-app` (TS, Tailwind, App Router, src dir)
2. ติดตั้ง: prisma, @tanstack/react-query, trpc, next-auth, zustand, lucide-react, shadcn/ui, serwist, promptpay-qr, bullmq, ioredis
3. ตั้งค่า `docker-compose.yml` (Postgres + Redis) สำหรับ dev
4. เขียน `prisma/schema.prisma` ตาม data model ข้อ 3 + seed 18 อำเภอกาฬสินธุ์ + หมวดหมู่ตัวอย่าง
5. ตั้งค่า Auth.js (เบอร์โทร + OTP), tRPC base, layout 3 ส่วน
6. ทำหน้าแรก + หน้าสินค้า + ตะกร้า + checkout PromptPay เป็น MVP เดินได้
7. ตั้งค่า PWA (manifest + service worker)

---

## 7. แผนเฟสการพัฒนา (แนะนำ)

- **เฟส 1 (MVP):** auth, ร้าน/สินค้า/หมวดหมู่/โซน, ตะกร้า, checkout QR PromptPay + ยืนยันสลิป, หลังบ้านพื้นฐาน
- **เฟส 2:** คลิปปักตะกร้า, คอมมิชชั่น, คะแนนสะสม, เชิญเพื่อน, Wallet + ถอนเงิน
- **เฟส 3:** Live สด, แชต, Flash Sale/คูปอง, รีวิว, เชื่อมขนส่ง, push notification
- **เฟส 4:** วิเคราะห์ข้อมูล, ข้อพิพาท/คืนเงิน, Meilisearch, ปรับแต่งประสิทธิภาพ

---

## 8. การตรวจสอบ (Verification)

- `docker-compose up` → Postgres/Redis ทำงาน
- `npx prisma migrate dev` สำเร็จ + `prisma db seed` มี 18 อำเภอ
- `npm run dev` → หน้าแรกแสดงผล, ติดตั้ง PWA บนมือถือได้
- ทดลอง flow: สมัคร → เปิดร้าน → ลงสินค้า → ลูกค้าสั่งซื้อ → สร้าง QR PromptPay → อัปสลิป → แอดมินยืนยัน → เงินเข้า Wallet ร้าน
- `npm run build` ผ่านไม่มี type error
- ทดสอบ ledger: ผลรวม WalletTransaction = ยอดคงเหลือ Wallet เสมอ

---

## คำถาม/ข้อควรพิจารณาก่อนเริ่ม
- บัญชีกลางใช้ **เลขบัตร ปชช.** หรือ **เบอร์โทร** สำหรับ PromptPay (ต้องมีข้อมูลจริงตอนตั้งค่า env)
- ต้องสมัคร Cloudflare (Stream + R2), Pusher/Ably, EasySlip — มีค่าใช้จ่ายรายเดือน
- การถือเงินลูกค้าในบัญชีกลาง (escrow) อาจเข้าข่ายธุรกิจที่ต้องขออนุญาต ธปท. — ควรตรวจสอบด้านกฎหมาย
