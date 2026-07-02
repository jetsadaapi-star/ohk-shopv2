import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Clock,
  MapPin,
  PackageCheck,
  ShoppingBag,
  Truck,
  User,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { SellerShipmentForm } from "@/components/seller-shipment-form";
import { prisma } from "@/lib/prisma";
import { formatBaht } from "@/lib/utils";
import { auth } from "@/server/auth";

export const dynamic = "force-dynamic";

const ORDER_STATUS = {
  PENDING_PAYMENT: { label: "รอชำระเงิน", className: "bg-amber-100 text-amber-700" },
  PAID: { label: "ชำระแล้ว", className: "bg-emerald-100 text-emerald-700" },
  PROCESSING: { label: "กำลังจัดเตรียม", className: "bg-blue-100 text-blue-700" },
  SHIPPED: { label: "จัดส่งแล้ว", className: "bg-violet-100 text-violet-700" },
  COMPLETED: { label: "สำเร็จ", className: "bg-emerald-100 text-emerald-700" },
  CANCELLED: { label: "ยกเลิก", className: "bg-neutral-100 text-neutral-600" },
  REFUNDED: { label: "คืนเงิน", className: "bg-red-100 text-red-700" },
};

const SHIPMENT_STATUS = {
  PREPARING: "เตรียมพัสดุ",
  PICKED_UP: "รับพัสดุแล้ว",
  IN_TRANSIT: "ระหว่างจัดส่ง",
  DELIVERED: "จัดส่งสำเร็จ",
  FAILED: "จัดส่งไม่สำเร็จ",
};

export default async function SellerOrdersPage() {
  const session = await auth();
  const shop = await prisma.shop.findUnique({
    where: { ownerId: session!.user.id },
    select: { id: true, name: true, status: true },
  });

  if (!shop) {
    return (
      <Card className="mx-auto max-w-2xl overflow-hidden text-center">
        <div className="bg-neutral-950 px-6 py-10 text-white">
          <ShoppingBag className="mx-auto h-12 w-12 text-amber-300" />
          <h1 className="mt-4 text-3xl font-black">ยังไม่มีร้านค้า</h1>
          <p className="mt-2 text-sm text-white/70">
            เปิดร้านก่อนจึงจะเริ่มรับคำสั่งซื้อได้
          </p>
        </div>
        <div className="p-6">
          <Link
            href="/seller/register"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-bold text-white hover:bg-orange-700"
          >
            เปิดร้านค้า <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </Card>
    );
  }

  const subOrders = await prisma.subOrder.findMany({
    where: {
      shopId: shop.id,
      order: { payment: { status: "CONFIRMED" } },
    },
    orderBy: { order: { createdAt: "desc" } },
    take: 40,
    include: {
      order: {
        select: {
          orderNo: true,
          createdAt: true,
          shipRecipient: true,
          shipPhone: true,
          shipAddress: true,
          payment: { select: { status: true } },
        },
      },
      shipment: true,
      items: {
        include: {
          variant: { select: { name: true } },
          product: {
            select: {
              slug: true,
              sku: true,
              images: { take: 1, orderBy: { sortOrder: "asc" } },
            },
          },
        },
      },
    },
  });

  const waitingCount = subOrders.filter((order) => order.status === "PAID" || order.status === "PROCESSING").length;
  const shippedCount = subOrders.filter((order) => order.status === "SHIPPED").length;
  const payoutAmount = subOrders.reduce((total, order) => total + order.payoutAmount, 0);

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
              Order Operations
            </p>
            <h1 className="mt-2 text-3xl font-black">คำสั่งซื้อของร้าน</h1>
            <p className="mt-2 text-sm text-white/70">
              ติดตามออเดอร์ แพ็กสินค้า และเช็กยอดเงินที่จะปล่อยให้ร้าน
            </p>
          </div>
          <span className="w-fit rounded-full bg-white/12 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/15">
            {shop.name}
          </span>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric icon={<ShoppingBag />} label="ออเดอร์ทั้งหมด" value={subOrders.length.toLocaleString()} tone="orange" />
        <Metric icon={<Clock />} label="รอดำเนินการ" value={waitingCount.toLocaleString()} tone="amber" />
        <Metric icon={<Truck />} label="จัดส่งแล้ว" value={shippedCount.toLocaleString()} tone="violet" />
        <Metric icon={<Banknote />} label="ยอดรับสุทธิ" value={formatBaht(payoutAmount)} tone="emerald" />
      </div>

      {subOrders.length === 0 ? (
        <Card className="flex flex-col items-center p-10 text-center">
          <PackageCheck className="h-12 w-12 text-neutral-300" />
          <h2 className="mt-3 text-lg font-black text-neutral-950">ยังไม่มีคำสั่งซื้อ</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-neutral-500">
            เมื่อมีลูกค้าชำระเงินและแอดมินยืนยันแล้ว รายการออเดอร์ของร้านจะแสดงที่นี่พร้อมข้อมูลจัดส่ง
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {subOrders.map((subOrder) => (
            <OrderCard key={subOrder.id} subOrder={subOrder} />
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({
  subOrder,
}: {
  subOrder: {
    id: string;
    status: keyof typeof ORDER_STATUS;
    subtotal: number;
    shippingFee: number;
    payoutAmount: number;
    payoutReleased: boolean;
    shipment: {
      carrier: string | null;
      trackingNo: string | null;
      status: keyof typeof SHIPMENT_STATUS;
    } | null;
    order: {
      orderNo: string;
      createdAt: Date;
      shipRecipient: string;
      shipPhone: string;
      shipAddress: string;
      payment: { status: string } | null;
    };
    items: {
      id: string;
      productName: string;
      unitPrice: number;
      quantity: number;
      variant: { name: string } | null;
      product: {
        slug: string;
        sku: string | null;
        images: { url: string }[];
      };
    }[];
  };
}) {
  const status = ORDER_STATUS[subOrder.status];

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-neutral-100 bg-white px-4 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-black text-neutral-950">{subOrder.order.orderNo}</h2>
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${status.className}`}>
              {status.label}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap gap-3 text-xs font-semibold text-neutral-500">
            <span>{subOrder.order.createdAt.toLocaleDateString("th-TH")}</span>
            <span>{subOrder.items.length} รายการ</span>
            <span>{subOrder.order.payment?.status ?? "ยังไม่มีข้อมูลชำระเงิน"}</span>
          </div>
        </div>
        <div className="text-left sm:text-right">
          <div className="text-xs font-bold text-neutral-500">ยอดสุทธิร้าน</div>
          <div className="text-xl font-black text-orange-600">
            {formatBaht(subOrder.payoutAmount || subOrder.subtotal + subOrder.shippingFee)}
          </div>
        </div>
      </div>

      <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          {subOrder.items.map((item) => (
            <Link
              key={item.id}
              href={`/product/${item.product.slug}`}
              className="grid grid-cols-[64px_1fr_auto] items-center gap-3 rounded-lg border border-neutral-100 bg-neutral-50 p-2 transition hover:border-orange-200 hover:bg-white"
            >
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg bg-orange-50">
                {item.product.images[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.product.images[0].url} alt={item.productName} className="h-full w-full object-cover" />
                ) : (
                  <ShoppingBag className="h-6 w-6 text-orange-500" />
                )}
              </div>
              <div className="min-w-0">
                <div className="line-clamp-2 text-sm font-bold text-neutral-900">
                  {item.productName}
                </div>
                <div className="mt-1 text-xs text-neutral-500">
                  {item.variant?.name ?? item.product.sku ?? "มาตรฐาน"} · {item.quantity} ชิ้น
                </div>
              </div>
              <div className="text-right text-sm font-black text-neutral-950">
                {formatBaht(item.unitPrice * item.quantity)}
              </div>
            </Link>
          ))}
        </div>

        <div className="space-y-3">
          <InfoBlock
            icon={<User />}
            title={`${subOrder.order.shipRecipient} · ${subOrder.order.shipPhone}`}
            desc="ข้อมูลผู้รับสำหรับจัดส่งออเดอร์ของร้านนี้"
          />
          <InfoBlock icon={<MapPin />} title="ที่อยู่จัดส่ง" desc={subOrder.order.shipAddress} />
          <InfoBlock
            icon={<Truck />}
            title={subOrder.shipment ? SHIPMENT_STATUS[subOrder.shipment.status] : "ยังไม่มีเลขพัสดุ"}
            desc={subOrder.shipment?.trackingNo ?? subOrder.shipment?.carrier ?? "เตรียมข้อมูลจัดส่ง"}
          />
          <SellerShipmentForm
            subOrderId={subOrder.id}
            current={{
              carrier: subOrder.shipment?.carrier ?? null,
              trackingNo: subOrder.shipment?.trackingNo ?? null,
              status: subOrder.shipment?.status ?? null,
            }}
            disabled={
              subOrder.order.payment?.status !== "CONFIRMED" ||
              ["PENDING_PAYMENT", "CANCELLED", "REFUNDED", "COMPLETED"].includes(subOrder.status)
            }
          />
        </div>
      </div>
    </Card>
  );
}

function Metric({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "orange" | "amber" | "violet" | "emerald";
}) {
  const toneClass = {
    orange: "bg-orange-100 text-orange-700",
    amber: "bg-amber-100 text-amber-700",
    violet: "bg-violet-100 text-violet-700",
    emerald: "bg-emerald-100 text-emerald-700",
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

function InfoBlock({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-lg border border-neutral-100 bg-white p-3">
      <div className="flex gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 [&_svg]:h-4 [&_svg]:w-4">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="line-clamp-2 text-sm font-bold text-neutral-900">{title}</div>
          <div className="mt-1 line-clamp-3 text-xs leading-5 text-neutral-500">{desc}</div>
        </div>
      </div>
    </div>
  );
}
