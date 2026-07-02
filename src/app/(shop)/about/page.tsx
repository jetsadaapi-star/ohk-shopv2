import Link from "next/link";
import {
  BadgeCheck,
  HeartHandshake,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const [shopCount, productCount, zoneCount] = await Promise.all([
    prisma.shop.count({ where: { status: "APPROVED" } }),
    prisma.product.count({ where: { status: "ACTIVE" } }),
    prisma.zone.count(),
  ]);

  return (
    <div className="space-y-8 pb-8">
      <section className="overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_360px] lg:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
              About OHK SHOP
            </p>
            <h1 className="mt-3 text-3xl font-black leading-tight sm:text-5xl">
              ตลาดออนไลน์สินค้าชุมชน
              <span className="block text-amber-200">O-TOP ฮักกาฬสินธุ์</span>
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/72 sm:text-base">
              OHK SHOP รวมร้านท้องถิ่น สินค้า OTOP งานคราฟต์ อาหาร ของฝาก
              และช่องทางคลิป/ไลฟ์ไว้ในที่เดียว เพื่อให้ลูกค้าซื้อได้มั่นใจ
              และผู้ขายท้องถิ่นจัดการร้านได้ง่ายขึ้น
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                href="/products"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-bold text-white hover:bg-orange-700"
              >
                <ShoppingBag className="h-4 w-4" />
                เลือกซื้อสินค้า
              </Link>
              <Link
                href="/seller/register"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-neutral-950 hover:bg-orange-50"
              >
                <Store className="h-4 w-4" />
                เปิดร้านค้า
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <HeroStat label="ร้านค้า" value={shopCount.toLocaleString()} />
            <HeroStat label="สินค้า" value={productCount.toLocaleString()} />
            <HeroStat label="อำเภอ" value={zoneCount.toLocaleString()} />
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ValueCard
          icon={<ShieldCheck />}
          title="บัญชีกลาง"
          desc="ช่วยให้การชำระเงินปลอดภัยขึ้นสำหรับทั้งลูกค้าและร้านค้า"
          tone="orange"
        />
        <ValueCard
          icon={<BadgeCheck />}
          title="ร้านตรวจสอบได้"
          desc="ระบบรองรับการอนุมัติร้านและสถานะ OTOP เพื่อสร้างความเชื่อมั่น"
          tone="emerald"
        />
        <ValueCard
          icon={<Truck />}
          title="ส่งตรงจากชุมชน"
          desc="รองรับร้านค้าจากอำเภอต่าง ๆ ในจังหวัดกาฬสินธุ์"
          tone="teal"
        />
        <ValueCard
          icon={<PackageCheck />}
          title="จัดการครบ"
          desc="ผู้ขายมี Seller Center สำหรับสินค้า ออเดอร์ คอนเทนต์ และกระเป๋าเงิน"
          tone="amber"
        />
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-5 w-5 text-orange-600" />
            <h2 className="text-xl font-black text-neutral-950">เราทำเพื่อใคร</h2>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <Audience title="ลูกค้า" desc="ค้นหาสินค้าชุมชน ดูรีวิว ดูคลิป/ไลฟ์ และชำระเงินอย่างมั่นใจ" />
            <Audience title="ผู้ขาย" desc="เปิดหน้าร้าน จัดการสินค้า รับออเดอร์ และติดตามรายได้ในระบบเดียว" />
            <Audience title="ชุมชน" desc="เพิ่มช่องทางขายให้ผู้ผลิตท้องถิ่นและช่วยให้สินค้าเข้าถึงตลาดออนไลน์" />
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-teal-600" />
            <h2 className="text-xl font-black text-neutral-950">พื้นที่ให้บริการ</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-neutral-500">
            เริ่มต้นจากจังหวัดกาฬสินธุ์ รองรับการค้นหาตามอำเภอ หมวดหมู่
            และร้านค้าที่ผ่านการอนุมัติ
          </p>
          <Link
            href="/products"
            className="mt-5 inline-flex h-10 items-center rounded-lg border border-neutral-200 bg-white px-4 text-sm font-bold text-neutral-700 hover:bg-neutral-50"
          >
            ดูสินค้าในพื้นที่
          </Link>
        </Card>
      </section>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/10 p-3 text-center ring-1 ring-white/15">
      <div className="truncate text-2xl font-black">{value}</div>
      <div className="mt-1 truncate text-xs font-semibold text-white/64">{label}</div>
    </div>
  );
}

function ValueCard({
  icon,
  title,
  desc,
  tone,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  tone: "orange" | "emerald" | "teal" | "amber";
}) {
  const toneClass = {
    orange: "bg-orange-100 text-orange-700",
    emerald: "bg-emerald-100 text-emerald-700",
    teal: "bg-teal-100 text-teal-700",
    amber: "bg-amber-100 text-amber-700",
  }[tone];

  return (
    <Card className="p-4">
      <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${toneClass} [&_svg]:h-5 [&_svg]:w-5`}>
        {icon}
      </div>
      <h2 className="mt-4 font-black text-neutral-950">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-neutral-500">{desc}</p>
    </Card>
  );
}

function Audience({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-lg bg-neutral-50 p-4">
      <h3 className="font-black text-neutral-950">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-neutral-500">{desc}</p>
    </div>
  );
}
