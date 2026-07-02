import Link from "next/link";
import { ArrowRight, Clock, Package, ShoppingBag, Star, Store, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { formatBaht } from "@/lib/utils";
import { auth } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function SellerDashboard() {
  const session = await auth();
  const shop = await prisma.shop.findUnique({
    where: { ownerId: session!.user.id },
    include: {
      wallet: true,
      _count: { select: { products: true } },
    },
  });

  if (!shop) {
    return (
      <div className="mx-auto max-w-2xl overflow-hidden rounded-lg border border-orange-100 bg-white text-center shadow-sm">
        <div className="bg-gradient-to-br from-orange-500 to-teal-500 px-8 py-10 text-white">
          <Store className="mx-auto h-12 w-12" />
          <h1 className="mt-4 text-3xl font-black">ยังไม่มีร้านค้า</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/82">
            เปิดร้านขายสินค้า OTOP ของคุณบน OHK SHOP ได้ฟรี
          </p>
        </div>
        <div className="p-6">
          <Button asChild size="lg">
            <Link href="/seller/register">
              เปิดร้านค้า <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const confirmedOrderWhere = {
    shopId: shop.id,
    order: { payment: { status: "CONFIRMED" } },
  } as const;
  const [confirmedOrderCount, waitingFulfillmentCount, confirmedPayout] = await Promise.all([
    prisma.subOrder.count({ where: confirmedOrderWhere }),
    prisma.subOrder.count({
      where: {
        ...confirmedOrderWhere,
        status: { in: ["PAID", "PROCESSING"] },
      },
    }),
    prisma.subOrder.aggregate({
      where: confirmedOrderWhere,
      _sum: { payoutAmount: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
              Seller Dashboard
            </p>
            <h1 className="mt-2 text-3xl font-black">{shop.name}</h1>
            <p className="mt-2 text-sm text-white/70">
              ภาพรวมสินค้า ออเดอร์ คะแนนร้าน และยอดเงินที่ถอนได้
            </p>
          </div>
          <span
            className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${
              shop.status === "APPROVED"
                ? "bg-emerald-100 text-emerald-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {shop.status === "APPROVED" ? "เปิดขายอยู่" : "รออนุมัติ"}
          </span>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<Package />} label="สินค้า" value={String(shop._count.products)} tone="orange" />
        <Stat icon={<ShoppingBag />} label="ออเดอร์ยืนยัน" value={confirmedOrderCount.toLocaleString()} tone="teal" />
        <Stat icon={<Clock />} label="รอจัดการ" value={waitingFulfillmentCount.toLocaleString()} tone="amber" />
        <Stat
          icon={<Wallet />}
          label="ยอดถอนได้"
          value={formatBaht(shop.wallet?.balance ?? 0)}
          tone="emerald"
        />
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Star className="h-4 w-4 text-amber-500" />
              <div className="text-sm font-black text-neutral-950">
                คะแนนร้าน {shop.ratingAvg.toFixed(1)} จาก {shop.ratingCount.toLocaleString()} รีวิว
              </div>
            </div>
            <p className="mt-1 text-sm text-neutral-500">
              ยอดรับสุทธิจากออเดอร์ที่ยืนยันแล้วทั้งหมด {formatBaht(confirmedPayout._sum.payoutAmount ?? 0)}
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/seller/orders">
              ดูออเดอร์ <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-neutral-100 px-5 py-4">
          <h2 className="font-black text-neutral-950">เริ่มต้นใช้งาน</h2>
          <p className="mt-1 text-sm text-neutral-500">
            งานสำคัญที่ร้านค้าต้องใช้บ่อย
          </p>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-3">
          <ActionLink href="/seller/products" title="เพิ่มสินค้า" desc="สร้างและจัดการสินค้า" />
          <ActionLink href="/seller/content" title="คลิป / ไลฟ์" desc="เตรียมคอนเทนต์ขายสินค้า" />
          <ActionLink href="/seller/wallet" title="ถอนเงิน" desc="ดูยอดและส่งคำขอถอน" />
        </div>
      </Card>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "orange" | "teal" | "emerald" | "amber";
}) {
  const toneClass = {
    orange: "bg-orange-100 text-orange-700",
    teal: "bg-teal-100 text-teal-700",
    emerald: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
  }[tone];

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-xs font-bold text-neutral-500">{label}</div>
          <div className="mt-1 truncate text-2xl font-black text-neutral-950">{value}</div>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${toneClass} [&_svg]:h-5 [&_svg]:w-5`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

function ActionLink({
  href,
  title,
  desc,
}: {
  href: string;
  title: string;
  desc: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-lg border border-neutral-200 bg-neutral-50 p-4 transition hover:border-orange-200 hover:bg-white hover:shadow-sm"
    >
      <div className="font-black text-neutral-950">{title}</div>
      <div className="mt-1 text-sm text-neutral-500">{desc}</div>
      <div className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-orange-700">
        ไปต่อ <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}
