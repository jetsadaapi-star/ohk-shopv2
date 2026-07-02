import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  Banknote,
  Clock,
  ReceiptText,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatBaht } from "@/lib/utils";
import {
  AdminPage,
  AdminPanel,
  DataTable,
  EmptyState,
  MetricCard,
  StatusBadge,
  TableCell,
} from "@/components/admin-ui";

export const dynamic = "force-dynamic";

const ORDER_STATUS: Record<
  string,
  { label: string; tone: "slate" | "blue" | "green" | "amber" | "red" | "violet" }
> = {
  PENDING_PAYMENT: { label: "รอชำระเงิน", tone: "amber" },
  PAID: { label: "ชำระแล้ว", tone: "green" },
  PROCESSING: { label: "จัดเตรียม", tone: "blue" },
  SHIPPED: { label: "จัดส่งแล้ว", tone: "violet" },
  COMPLETED: { label: "สำเร็จ", tone: "green" },
  CANCELLED: { label: "ยกเลิก", tone: "slate" },
  REFUNDED: { label: "คืนเงิน", tone: "red" },
};

export default async function AdminDashboard() {
  const [
    users,
    shops,
    pendingShops,
    products,
    orders,
    paid,
    slipQueue,
    withdrawQueue,
    recentOrders,
    recentShops,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.shop.count(),
    prisma.shop.count({ where: { status: "PENDING" } }),
    prisma.product.count(),
    prisma.order.count(),
    prisma.order.aggregate({
      where: { status: { in: ["PAID", "PROCESSING", "SHIPPED", "COMPLETED"] } },
      _sum: { grandTotal: true },
    }),
    prisma.payment.count({ where: { status: "UNDER_REVIEW" } }),
    prisma.withdrawal.count({ where: { status: "REQUESTED" } }),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true } } },
    }),
    prisma.shop.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: { zone: { select: { name: true } } },
    }),
  ]);

  return (
    <AdminPage
      title="แดชบอร์ดปฏิบัติการ"
      eyebrow="Operations"
      actions={
        <Link
          href="/admin/reports"
          className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          รายงาน <ArrowRight className="h-4 w-4" />
        </Link>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="ยอดขายที่ชำระแล้ว"
          value={formatBaht(paid._sum.grandTotal ?? 0)}
          icon={<TrendingUp />}
          tone="green"
        />
        <MetricCard
          label="คำสั่งซื้อทั้งหมด"
          value={orders.toLocaleString()}
          icon={<ShoppingBag />}
          tone="blue"
        />
        <MetricCard
          label="ร้านค้า"
          value={shops.toLocaleString()}
          icon={<Store />}
          tone="violet"
        />
        <MetricCard
          label="ผู้ใช้งาน"
          value={users.toLocaleString()}
          icon={<Users />}
          tone="slate"
        />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <QueueLink
          href="/admin/slips"
          icon={<ReceiptText />}
          label="สลิปรอตรวจ"
          count={slipQueue}
        />
        <QueueLink
          href="/admin/shops"
          icon={<Store />}
          label="ร้านค้ารออนุมัติ"
          count={pendingShops}
        />
        <QueueLink
          href="/admin/withdrawals"
          icon={<Banknote />}
          label="คำขอถอนเงิน"
          count={withdrawQueue}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        <AdminPanel
          title="คำสั่งซื้อล่าสุด"
          meta={`มีสินค้าในระบบ ${products.toLocaleString()} รายการ`}
          actions={<PanelLink href="/admin/orders" label="ดูทั้งหมด" />}
        >
          {recentOrders.length === 0 ? (
            <div className="p-4">
              <EmptyState text="ยังไม่มีคำสั่งซื้อ" />
            </div>
          ) : (
            <DataTable
              className="rounded-none border-0 shadow-none"
              head={["เลขออเดอร์", "ลูกค้า", "ยอด", "สถานะ", "วันที่"]}
            >
              {recentOrders.map((order) => {
                const status = ORDER_STATUS[order.status];
                return (
                  <tr key={order.id}>
                    <TableCell className="font-medium text-slate-950">{order.orderNo}</TableCell>
                    <TableCell>{order.user.name}</TableCell>
                    <TableCell className="font-medium text-slate-950">
                      {formatBaht(order.grandTotal)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                    </TableCell>
                    <TableCell>{order.createdAt.toLocaleDateString("th-TH")}</TableCell>
                  </tr>
                );
              })}
            </DataTable>
          )}
        </AdminPanel>

        <AdminPanel title="ร้านค้าใหม่" actions={<PanelLink href="/admin/shops" label="ดูทั้งหมด" />}>
          {recentShops.length === 0 ? (
            <div className="p-4">
              <EmptyState text="ยังไม่มีร้านค้าใหม่" />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentShops.map((shop) => (
                <li key={shop.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-100 text-blue-700">
                    <Store className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-950">{shop.name}</div>
                    <div className="text-xs text-slate-500">อ.{shop.zone.name}</div>
                  </div>
                  {shop.status === "PENDING" && (
                    <StatusBadge tone="amber">
                      <Clock className="mr-1 h-3 w-3" /> รออนุมัติ
                    </StatusBadge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </AdminPanel>
      </div>
    </AdminPage>
  );
}

function QueueLink({
  href,
  icon,
  label,
  count,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  count: number;
}) {
  const urgent = count > 0;
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:shadow-md"
    >
      <div className={urgent ? "text-amber-700" : "text-slate-500"}>{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-slate-700">{label}</div>
        <div className="text-xs text-slate-500">{count.toLocaleString()} รายการ</div>
      </div>
      <ArrowRight className="h-4 w-4 text-slate-400" />
    </Link>
  );
}

function PanelLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="text-xs font-medium text-blue-700 hover:text-blue-900">
      {label}
    </Link>
  );
}
