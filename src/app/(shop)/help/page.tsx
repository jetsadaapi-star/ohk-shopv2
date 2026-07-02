import Link from "next/link";
import {
  CircleHelp,
  CreditCard,
  MessageCircle,
  PackageCheck,
  ReceiptText,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  Truck,
  UploadCloud,
} from "lucide-react";
import { Card } from "@/components/ui/card";

const BUYER_STEPS = [
  {
    icon: <Search />,
    title: "ค้นหาสินค้า",
    desc: "เลือกจากหน้าแรก หมวดหมู่ อำเภอ หรือค้นหาชื่อสินค้าโดยตรง",
  },
  {
    icon: <ShoppingCart />,
    title: "เพิ่มลงตะกร้า",
    desc: "ตรวจสินค้าแต่ละร้านและปรับจำนวนก่อนสั่งซื้อ",
  },
  {
    icon: <CreditCard />,
    title: "ชำระเงิน",
    desc: "สแกน QR PromptPay และอัปโหลดสลิปผ่านหน้าคำสั่งซื้อ",
  },
  {
    icon: <Truck />,
    title: "รอจัดส่ง",
    desc: "ติดตามสถานะคำสั่งซื้อได้จากหน้าบัญชีของคุณ",
  },
];

const SELLER_STEPS = [
  {
    icon: <Store />,
    title: "สมัครเปิดร้าน",
    desc: "กรอกชื่อร้าน รายละเอียด และพื้นที่อำเภอของร้าน",
  },
  {
    icon: <PackageCheck />,
    title: "เพิ่มสินค้า",
    desc: "สร้างสินค้า ตั้งราคา และรอการอนุมัติ/เปิดขายตามสถานะระบบ",
  },
  {
    icon: <MessageCircle />,
    title: "ทำคอนเทนต์",
    desc: "สร้างคลิปหรือตั้งเวลาไลฟ์เพื่อผูกสินค้าที่ต้องการขาย",
  },
  {
    icon: <ReceiptText />,
    title: "จัดการออเดอร์",
    desc: "ดูรายการสั่งซื้อและติดตามยอดเงินใน Seller Center",
  },
];

const FAQS = [
  {
    q: "ต้องเข้าสู่ระบบก่อนซื้อหรือไม่",
    a: "ต้องเข้าสู่ระบบก่อนดูตะกร้า สั่งซื้อ ชำระเงิน และติดตามคำสั่งซื้อ เพื่อให้ระบบผูกข้อมูลกับบัญชีของคุณได้ถูกต้อง",
  },
  {
    q: "ชำระเงินอย่างไร",
    a: "หลังยืนยันคำสั่งซื้อ ระบบจะแสดง QR PromptPay ของบัญชีกลาง จากนั้นอัปโหลดสลิปในหน้าคำสั่งซื้อเพื่อรอตรวจสอบ",
  },
  {
    q: "เปิดร้านค้าต้องทำอย่างไร",
    a: "เข้า Seller Center แล้วสมัครเปิดร้าน กรอกข้อมูลร้านและอำเภอ จากนั้นจัดการสินค้า คอนเทนต์ และกระเป๋าเงินได้ในพื้นที่ผู้ขาย",
  },
  {
    q: "ดูคำสั่งซื้อย้อนหลังได้ที่ไหน",
    a: "หลังเข้าสู่ระบบ เข้าเมนูบัญชีผู้ใช้ /account เพื่อดูคำสั่งซื้อล่าสุด ที่อยู่ แจ้งเตือน และข้อมูลร้านค้าของคุณ",
  },
];

export default function HelpPage() {
  return (
    <div className="space-y-8 pb-8">
      <section className="overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_360px] lg:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
              Help Center
            </p>
            <h1 className="mt-3 text-3xl font-black leading-tight sm:text-5xl">
              ศูนย์ช่วยเหลือ OHK SHOP
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/72 sm:text-base">
              รวมขั้นตอนการซื้อสินค้า การชำระเงิน การเปิดร้าน และคำถามที่พบบ่อย
              สำหรับลูกค้าและผู้ขายในระบบ
            </p>
          </div>
          <Card className="border-white/15 bg-white/10 p-4 text-white shadow-none">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-300 text-neutral-950">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-black">ซื้อขายผ่านบัญชีกลาง</h2>
                <p className="mt-2 text-sm leading-6 text-white/70">
                  ชำระเงินและตรวจสลิปในระบบ ช่วยให้การซื้อขายเป็นขั้นตอนและติดตามได้
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <GuideSection title="สำหรับลูกค้า" steps={BUYER_STEPS} />
        <GuideSection title="สำหรับผู้ขาย" steps={SELLER_STEPS} />
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden">
          <div className="flex items-center gap-2 border-b border-neutral-100 px-5 py-4">
            <CircleHelp className="h-5 w-5 text-orange-600" />
            <h2 className="text-xl font-black text-neutral-950">คำถามที่พบบ่อย</h2>
          </div>
          <div className="divide-y divide-neutral-100">
            {FAQS.map((faq) => (
              <div key={faq.q} className="p-5">
                <h3 className="font-black text-neutral-950">{faq.q}</h3>
                <p className="mt-2 text-sm leading-6 text-neutral-500">{faq.a}</p>
              </div>
            ))}
          </div>
        </Card>

        <aside className="space-y-4">
          <QuickHelp
            icon={<UploadCloud />}
            title="อัปโหลดสลิป"
            desc="หลังชำระเงิน กลับไปที่หน้าคำสั่งซื้อเพื่อแนบสลิป"
            href="/account"
            label="ไปหน้าบัญชี"
          />
          <QuickHelp
            icon={<Store />}
            title="เปิดร้านค้า"
            desc="สมัครเป็นผู้ขายและเริ่มเพิ่มสินค้าได้จาก Seller Center"
            href="/seller/register"
            label="สมัครเปิดร้าน"
          />
          <QuickHelp
            icon={<ShoppingCart />}
            title="เริ่มซื้อสินค้า"
            desc="สำรวจสินค้า OTOP จากร้านชุมชนและเพิ่มลงตะกร้า"
            href="/products"
            label="เลือกซื้อสินค้า"
          />
        </aside>
      </section>
    </div>
  );
}

function GuideSection({
  title,
  steps,
}: {
  title: string;
  steps: { icon: React.ReactNode; title: string; desc: string }[];
}) {
  return (
    <Card className="p-5">
      <h2 className="text-xl font-black text-neutral-950">{title}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {steps.map((step, index) => (
          <div key={step.title} className="rounded-lg bg-neutral-50 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-700 [&_svg]:h-5 [&_svg]:w-5">
                {step.icon}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-orange-700">
                  ขั้นตอนที่ {index + 1}
                </div>
                <h3 className="mt-1 font-black text-neutral-950">{step.title}</h3>
                <p className="mt-1 text-sm leading-6 text-neutral-500">{step.desc}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function QuickHelp({
  icon,
  title,
  desc,
  href,
  label,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  href: string;
  label: string;
}) {
  return (
    <Card className="p-4">
      <div className="flex gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700 [&_svg]:h-5 [&_svg]:w-5">
          {icon}
        </div>
        <div className="min-w-0">
          <h2 className="font-black text-neutral-950">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-neutral-500">{desc}</p>
          <Link href={href} className="mt-3 inline-flex text-sm font-bold text-orange-700 hover:text-orange-800">
            {label}
          </Link>
        </div>
      </div>
    </Card>
  );
}
