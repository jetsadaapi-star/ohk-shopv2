import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Bell,
  Heart,
  PackageCheck,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Star,
  WalletCards,
} from "lucide-react";
import { AccountSignOut } from "@/components/account-sign-out";
import { AccountAddressManager } from "@/components/account-address-manager";
import { AccountNotifications } from "@/components/account-notifications";
import { AccountProfileEditor } from "@/components/account-profile-editor";
import { AccountSecurityCard } from "@/components/account-security-card";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { formatBaht } from "@/lib/utils";
import { auth } from "@/server/auth";

export const dynamic = "force-dynamic";

const ORDER_STATUS: Record<string, { label: string; className: string }> = {
  PENDING_PAYMENT: { label: "รอชำระเงิน", className: "bg-amber-100 text-amber-700" },
  PAID: { label: "ชำระแล้ว", className: "bg-emerald-100 text-emerald-700" },
  PROCESSING: { label: "กำลังจัดเตรียม", className: "bg-blue-100 text-blue-700" },
  SHIPPED: { label: "จัดส่งแล้ว", className: "bg-violet-100 text-violet-700" },
  COMPLETED: { label: "สำเร็จ", className: "bg-emerald-100 text-emerald-700" },
  CANCELLED: { label: "ยกเลิก", className: "bg-neutral-100 text-neutral-600" },
  REFUNDED: { label: "คืนเงิน", className: "bg-red-100 text-red-700" },
};

const PAYMENT_STATUS: Record<string, string> = {
  AWAITING_SLIP: "รอสลิป",
  UNDER_REVIEW: "รอตรวจ",
  CONFIRMED: "ยืนยันแล้ว",
  REJECTED: "ปฏิเสธ",
};

export default async function AccountPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [user, zones] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      include: {
        addresses: {
          orderBy: [{ isDefault: "desc" }, { label: "asc" }],
          include: { zone: { select: { name: true } } },
        },
        orders: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            payment: { select: { status: true } },
            subOrders: {
              include: {
                shop: { select: { name: true } },
                _count: { select: { items: true } },
              },
            },
          },
        },
        wishlist: {
          orderBy: { createdAt: "desc" },
          take: 4,
          include: {
            product: {
              include: {
                images: { take: 1, orderBy: { sortOrder: "asc" } },
                shop: {
                  select: {
                    name: true,
                    isOtopCertified: true,
                    zone: { select: { name: true } },
                  },
                },
              },
            },
          },
        },
        notifications: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
        pointAccount: true,
        shop: {
          select: {
            name: true,
            status: true,
            ratingAvg: true,
            ratingCount: true,
            _count: { select: { products: true, subOrders: true } },
          },
        },
      },
    }),
    prisma.zone.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!user) redirect("/login");

  const paidTotal = user.orders
    .filter((order) => !["CANCELLED", "REFUNDED"].includes(order.status))
    .reduce((total, order) => total + order.grandTotal, 0);
  const unreadNotifications = user.notifications.filter((item) => !item.isRead).length;

  return (
    <div className="space-y-6 pb-8">
      <section className="overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="flex min-w-0 gap-4">
            <AccountProfileEditor
              profile={{
                name: user.name,
                phone: user.phone,
                email: user.email,
                avatarUrl: user.avatarUrl,
                role: user.role,
              }}
            />
          </div>
          <AccountSignOut />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric icon={<ReceiptText />} label="คำสั่งซื้อล่าสุด" value={user.orders.length.toLocaleString()} tone="orange" />
        <Metric icon={<WalletCards />} label="ยอดซื้อรวม" value={formatBaht(paidTotal)} tone="teal" />
        <Metric icon={<Star />} label="แต้มสะสม" value={(user.pointAccount?.balance ?? 0).toLocaleString()} tone="amber" />
        <Metric icon={<Bell />} label="แจ้งเตือนใหม่" value={unreadNotifications.toLocaleString()} tone="rose" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <main className="space-y-5">
          <Card className="overflow-hidden">
            <SectionHeader icon={<PackageCheck />} title="คำสั่งซื้อล่าสุด" actionHref="/cart" actionLabel="ไปตะกร้า" />
            {user.orders.length === 0 ? (
              <EmptyBlock
                icon={<ShoppingBag />}
                title="ยังไม่มีคำสั่งซื้อ"
                desc="เลือกซื้อสินค้า OTOP แล้วคำสั่งซื้อจะแสดงที่นี่"
                actionHref="/products"
                actionLabel="เลือกซื้อสินค้า"
              />
            ) : (
              <div className="divide-y divide-neutral-100">
                {user.orders.map((order) => {
                  const status = ORDER_STATUS[order.status];
                  const itemCount = order.subOrders.reduce((total, subOrder) => total + subOrder._count.items, 0);

                  return (
                    <Link
                      key={order.id}
                      href={`/order/${order.id}`}
                      className="grid gap-3 p-4 transition hover:bg-orange-50/60 sm:grid-cols-[1fr_auto] sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="font-black text-neutral-950">{order.orderNo}</div>
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${status.className}`}>
                            {status.label}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-3 text-xs font-semibold text-neutral-500">
                          <span>{order.createdAt.toLocaleDateString("th-TH")}</span>
                          <span>{itemCount.toLocaleString()} ชิ้น</span>
                          <span>{order.subOrders.length.toLocaleString()} ร้าน</span>
                          {order.payment?.status && <span>{PAYMENT_STATUS[order.payment.status]}</span>}
                        </div>
                      </div>
                      <div className="text-left sm:text-right">
                        <div className="text-xs font-bold text-neutral-500">ยอดชำระ</div>
                        <div className="text-lg font-black text-orange-600">
                          {formatBaht(order.grandTotal)}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <SectionHeader icon={<Heart />} title="สินค้าที่สนใจ" actionHref="/products" actionLabel="ดูสินค้า" />
            {user.wishlist.length === 0 ? (
              <EmptyBlock
                icon={<Heart />}
                title="ยังไม่มี wishlist"
                desc="กดบันทึกสินค้าที่สนใจ แล้วรายการจะแสดงที่นี่"
                actionHref="/products"
                actionLabel="สำรวจสินค้า"
              />
            ) : (
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                {user.wishlist.map(({ product }) => (
                  <Link
                    key={product.id}
                    href={`/product/${product.slug}`}
                    className="grid grid-cols-[64px_1fr] gap-3 rounded-lg border border-neutral-100 bg-neutral-50 p-2 transition hover:border-orange-200 hover:bg-white"
                  >
                    <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg bg-orange-50">
                      {product.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={product.images[0].url} alt={product.name} className="h-full w-full object-cover" />
                      ) : (
                        <ShoppingBag className="h-7 w-7 text-orange-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="line-clamp-2 text-sm font-bold text-neutral-900">
                        {product.name}
                      </div>
                      <div className="mt-1 text-sm font-black text-orange-600">
                        {formatBaht(product.basePrice)}
                      </div>
                      <div className="mt-1 truncate text-xs text-neutral-500">
                        {product.shop.zone.name}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </main>

        <aside className="space-y-5">
          <Card className="overflow-hidden">
            <AccountAddressManager addresses={user.addresses} zones={zones} />
          </Card>

          <Card className="overflow-hidden">
            <AccountNotifications notifications={user.notifications} />
          </Card>

          <Card className="overflow-hidden">
            <AccountSecurityCard />
          </Card>

          <Card className="p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-black text-neutral-950">สถานะผู้ขาย</h2>
                {user.shop ? (
                  <div className="mt-2 space-y-2 text-sm text-neutral-600">
                    <div className="font-bold text-neutral-950">{user.shop.name}</div>
                    <div>{user.shop.status} · {user.shop._count.products} สินค้า · {user.shop._count.subOrders} ออเดอร์</div>
                    <Link href="/seller" className="inline-flex font-bold text-orange-700 hover:text-orange-800">
                      ไป Seller Center
                    </Link>
                  </div>
                ) : (
                  <div className="mt-2 text-sm leading-6 text-neutral-500">
                    ยังไม่ได้เปิดร้าน
                    <Link href="/seller/register" className="ml-1 font-bold text-orange-700 hover:text-orange-800">
                      เปิดร้านค้า
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </div>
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
  tone: "orange" | "teal" | "amber" | "rose";
}) {
  const toneClass = {
    orange: "bg-orange-100 text-orange-700",
    teal: "bg-teal-100 text-teal-700",
    amber: "bg-amber-100 text-amber-700",
    rose: "bg-rose-100 text-rose-700",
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

function SectionHeader({
  icon,
  title,
  actionHref,
  actionLabel,
}: {
  icon: React.ReactNode;
  title: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3">
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-100 text-orange-700 [&_svg]:h-4 [&_svg]:w-4">
          {icon}
        </div>
        <h2 className="font-black text-neutral-950">{title}</h2>
      </div>
      {actionHref && actionLabel && (
        <Link href={actionHref} className="text-xs font-bold text-orange-700 hover:text-orange-800">
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

function EmptyBlock({
  icon,
  title,
  desc,
  actionHref,
  actionLabel,
  compact = false,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  actionHref?: string;
  actionLabel?: string;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? "p-6" : "p-10"}`}>
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400 [&_svg]:h-6 [&_svg]:w-6">
        {icon}
      </div>
      <h3 className="mt-3 font-black text-neutral-950">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-neutral-500">{desc}</p>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="mt-4 inline-flex h-10 items-center rounded-lg bg-orange-600 px-4 text-sm font-bold text-white hover:bg-orange-700"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
