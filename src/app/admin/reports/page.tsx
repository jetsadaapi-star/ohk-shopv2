"use client";

import { useMemo, useState } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import {
  Activity,
  CircleDollarSign,
  Download,
  FileSpreadsheet,
  FileJson,
  Filter,
  MapPin,
  Percent,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  Store,
  TrendingUp,
} from "lucide-react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
import { cn, formatBaht } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  AdminPage,
  AdminPanel,
  AdminStatCard,
  EmptyState,
  inputClass,
  Loading,
  StatusBadge,
} from "@/components/admin-ui";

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

const PRODUCT_STATUS: Record<string, { label: string; tone: "slate" | "blue" | "green" | "amber" | "red" | "violet" }> = {
  DRAFT: { label: "ร่าง", tone: "slate" },
  ACTIVE: { label: "เปิดขาย", tone: "green" },
  HIDDEN: { label: "ซ่อน", tone: "amber" },
  OUT_OF_STOCK: { label: "หมด", tone: "red" },
};

type ReportsData = inferRouterOutputs<AppRouter>["admin"]["reports"];
type CsvCell = string | number | null | undefined;
type ExportSection = "summary" | "ordersByStatus" | "topZones" | "topShops" | "topProducts" | "recentOrders";
type ReportOrderStatusFilter =
  | "ALL"
  | "REVENUE"
  | "NON_REVENUE"
  | "PENDING_PAYMENT"
  | "PAID"
  | "PROCESSING"
  | "SHIPPED"
  | "COMPLETED"
  | "CANCELLED"
  | "REFUNDED";
type ReportExportFilters = {
  createdFrom: string;
  createdTo: string;
  orderStatus: ReportOrderStatusFilter;
  topLimit: number;
  sections: ExportSection[];
  includeEmptySections: boolean;
};

const EXPORT_SECTION_OPTIONS: { value: ExportSection; label: string; description: string }[] = [
  { value: "summary", label: "สรุปภาพรวม", description: "ยอดขาย ออเดอร์ ร้านค้า และค่าคอม" },
  { value: "ordersByStatus", label: "ออเดอร์ตามสถานะ", description: "จำนวนและมูลค่าของแต่ละสถานะ" },
  { value: "topZones", label: "อันดับอำเภอ", description: "อำเภอที่มีร้านค้ามากที่สุด" },
  { value: "topShops", label: "อันดับร้านค้า", description: "ยอดขาย ค่าคอม และยอดจ่ายร้าน" },
  { value: "topProducts", label: "อันดับสินค้า", description: "สินค้าขายดีตามตัวกรองออเดอร์" },
  { value: "recentOrders", label: "รายการออเดอร์", description: "ออเดอร์ล่าสุดตามช่วงวันที่และสถานะ" },
];

const REPORT_STATUS_FILTERS: { value: ReportOrderStatusFilter; label: string }[] = [
  { value: "ALL", label: "ทุกสถานะ" },
  { value: "REVENUE", label: "เฉพาะสถานะที่นับรายได้" },
  { value: "NON_REVENUE", label: "สถานะที่ยังไม่นับรายได้" },
  ...Object.entries(ORDER_STATUS).map(([value, status]) => ({
    value: value as ReportOrderStatusFilter,
    label: status.label,
  })),
];

const DEFAULT_REPORT_EXPORT_FILTERS: ReportExportFilters = {
  createdFrom: "",
  createdTo: "",
  orderStatus: "ALL",
  topLimit: 10,
  sections: EXPORT_SECTION_OPTIONS.map((option) => option.value),
  includeEmptySections: true,
};

export default function AdminReportsPage() {
  const [filters, setFilters] = useState<ReportExportFilters>(DEFAULT_REPORT_EXPORT_FILTERS);
  const reportQueryInput = useMemo(
    () => ({
      createdFrom: filters.createdFrom ? dateFromInput(filters.createdFrom, "start") : undefined,
      createdTo: filters.createdTo ? dateFromInput(filters.createdTo, "end") : undefined,
      orderStatus: filters.orderStatus,
      topLimit: filters.topLimit,
    }),
    [filters.createdFrom, filters.createdTo, filters.orderStatus, filters.topLimit],
  );
  const { data, isLoading } = trpc.admin.reports.useQuery(reportQueryInput, {
    staleTime: 60_000,
  });
  const selectedSections = filters.sections.length;
  const allSectionsSelected = selectedSections === EXPORT_SECTION_OPTIONS.length;
  if (isLoading || !data) return <Loading />;

  const orderStatusTotal = data.ordersByStatus.reduce((sum, row) => sum + row._count, 0);
  const maxStatusCount = Math.max(1, ...data.ordersByStatus.map((row) => row._count));
  const maxZoneShops = Math.max(1, ...data.topZones.map((zone) => zone._count.shops));
  const maxShopSales = Math.max(1, ...data.topShops.map((shop) => shop.subtotal));
  const maxProductSold = Math.max(1, ...data.topProducts.map((product) => product.soldCount));
  const conversionShare = data.totalOrders > 0 ? Math.round((data.paidOrders / data.totalOrders) * 100) : 0;

  return (
    <AdminPage
      title="รายงาน"
      eyebrow="Analytics"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="admin" disabled={selectedSections === 0} onClick={() => exportReportsExcel(data, filters)}>
            <FileSpreadsheet className="h-4 w-4" /> Excel
          </Button>
          <Button size="sm" variant="adminOutline" disabled={selectedSections === 0} onClick={() => exportReportsCsv(data, filters)}>
            <Download className="h-4 w-4" /> CSV
          </Button>
          <Button size="sm" variant="adminOutline" disabled={selectedSections === 0} onClick={() => exportReportsJson(data, filters)}>
            <FileJson className="h-4 w-4" /> JSON
          </Button>
        </div>
      }
    >
      <AdminPanel
        title="ตัวกรองรายงานและการส่งออก"
        meta={`${selectedSections.toLocaleString()} จาก ${EXPORT_SECTION_OPTIONS.length.toLocaleString()} ชุดข้อมูล`}
        actions={
          <Button
            size="sm"
            variant="adminOutline"
            onClick={() => setFilters(DEFAULT_REPORT_EXPORT_FILTERS)}
          >
            <RotateCcw className="h-4 w-4" /> รีเซ็ต
          </Button>
        }
      >
        <div className="grid gap-4 p-4 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">จากวันที่</span>
              <input
                className={cn(inputClass, "w-full")}
                type="date"
                value={filters.createdFrom}
                onChange={(event) => setFilters((current) => ({ ...current, createdFrom: event.target.value }))}
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">ถึงวันที่</span>
              <input
                className={cn(inputClass, "w-full")}
                type="date"
                value={filters.createdTo}
                min={filters.createdFrom || undefined}
                onChange={(event) => setFilters((current) => ({ ...current, createdTo: event.target.value }))}
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">สถานะออเดอร์</span>
              <select
                className={cn(inputClass, "w-full")}
                value={filters.orderStatus}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    orderStatus: event.target.value as ReportOrderStatusFilter,
                  }))
                }
              >
                {REPORT_STATUS_FILTERS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">จำนวนอันดับ</span>
              <select
                className={cn(inputClass, "w-full")}
                value={filters.topLimit}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    topLimit: Number(event.target.value),
                  }))
                }
              >
                {[5, 10, 25, 50].map((limit) => (
                  <option key={limit} value={limit}>Top {limit}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                <Filter className="h-4 w-4 text-blue-600" /> เลือกข้อมูลในไฟล์ส่งออก
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="adminOutline"
                  onClick={() =>
                    setFilters((current) => ({
                      ...current,
                      sections: allSectionsSelected ? [] : EXPORT_SECTION_OPTIONS.map((option) => option.value),
                    }))
                  }
                >
                  {allSectionsSelected ? "ยกเลิกทั้งหมด" : "เลือกทั้งหมด"}
                </Button>
                <label className="inline-flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={filters.includeEmptySections}
                    onChange={(event) =>
                      setFilters((current) => ({ ...current, includeEmptySections: event.target.checked }))
                    }
                  />
                  รวมส่วนที่ไม่มีข้อมูล
                </label>
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {EXPORT_SECTION_OPTIONS.map((option) => {
                const checked = filters.sections.includes(option.value);
                return (
                  <label
                    key={option.value}
                    className={cn(
                      "flex min-h-16 cursor-pointer gap-3 rounded-lg border bg-white p-3 transition",
                      checked ? "border-blue-300 ring-2 ring-blue-500/10" : "border-slate-200 hover:border-slate-300",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={checked}
                      onChange={() =>
                        setFilters((current) => ({
                          ...current,
                          sections: checked
                            ? current.sections.filter((section) => section !== option.value)
                            : [...current.sections, option.value],
                        }))
                      }
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-950">{option.label}</span>
                      <span className="mt-0.5 block text-xs leading-5 text-slate-500">{option.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </AdminPanel>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          icon={<TrendingUp />}
          label="ยอดขายตามตัวกรอง"
          value={formatBaht(data.totalSales)}
          tone="green"
        />
        <AdminStatCard
          icon={<ShoppingBag />}
          label="ออเดอร์ที่ชำระแล้ว"
          value={data.paidOrders.toLocaleString()}
          tone="blue"
        />
        <AdminStatCard
          icon={<Percent />}
          label="ค่าคอมมิชชั่นรวม"
          value={formatBaht(data.commissionTotal)}
          tone="amber"
        />
        <AdminStatCard
          icon={<CircleDollarSign />}
          label="มูลค่าเฉลี่ยต่อออเดอร์"
          value={formatBaht(data.averageOrderValue)}
          tone="violet"
        />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <InsightCard
          icon={<ReceiptText />}
          label="ออเดอร์ตามตัวกรอง"
          value={data.totalOrders.toLocaleString()}
          description={`${conversionShare.toLocaleString()}% เทียบกับชุดที่นับยอดขาย`}
        />
        <InsightCard
          icon={<Store />}
          label="ร้านค้าที่เปิดขาย"
          value={data.activeShops.toLocaleString()}
          description="ร้านสถานะ APPROVED"
        />
        <InsightCard
          icon={<Activity />}
          label="อัตราค่าคอมเฉลี่ย"
          value={data.totalSales > 0 ? `${((data.commissionTotal / data.totalSales) * 100).toFixed(1)}%` : "0%"}
          description="เทียบค่าคอมกับยอดขายตามตัวกรอง"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <AdminPanel
          title="คำสั่งซื้อตามสถานะ"
          meta={`${orderStatusTotal.toLocaleString()} ออเดอร์ในระบบ`}
        >
          <div className="space-y-3 p-4">
            {data.ordersByStatus.length === 0 ? (
              <EmptyState text="ยังไม่มีข้อมูลคำสั่งซื้อ" />
            ) : (
              data.ordersByStatus.map((statusRow) => {
                const status = ORDER_STATUS[statusRow.status] ?? { label: statusRow.status, tone: "slate" as const };
                const percent = orderStatusTotal > 0 ? Math.round((statusRow._count / orderStatusTotal) * 100) : 0;
                return (
                  <div key={statusRow.status} className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                      <div className="text-right text-xs text-slate-500">
                        <span className="font-semibold text-slate-950">{statusRow._count.toLocaleString()}</span> ออเดอร์ · {percent.toLocaleString()}%
                      </div>
                    </div>
                    <Bar value={statusRow._count} max={maxStatusCount} tone={status.tone} />
                    <div className="mt-2 text-xs text-slate-500">
                      มูลค่า {formatBaht(statusRow._sum.grandTotal ?? 0)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </AdminPanel>

        <AdminPanel
          title="อำเภอที่มีร้านค้ามากที่สุด"
          meta={
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> Kalasin zones
            </span>
          }
        >
          <div className="space-y-3 p-4">
            {data.topZones.length === 0 ? (
              <EmptyState text="ยังไม่มีข้อมูลอำเภอ" />
            ) : (
              data.topZones.map((zone, index) => (
                <RankBar
                  key={zone.id}
                  rank={index + 1}
                  title={zone.name}
                  subtitle={`${zone._count.shops.toLocaleString()} ร้านค้า`}
                  value={zone._count.shops}
                  max={maxZoneShops}
                  tone="blue"
                />
              ))
            )}
          </div>
        </AdminPanel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <AdminPanel title="ร้านค้ายอดขายสูง" meta="เรียงจากยอด subtotal ของ sub-order ตามตัวกรอง">
          <div className="space-y-3 p-4">
            {data.topShops.length === 0 ? (
              <EmptyState text="ยังไม่มีข้อมูลร้านค้า" />
            ) : (
              data.topShops.map((shop, index) => (
                <RankBar
                  key={shop.shopId}
                  rank={index + 1}
                  title={shop.shopName}
                  subtitle={`${shop.zoneName} · ${shop.orderCount.toLocaleString()} ออเดอร์ · คอม ${formatBaht(shop.commission)}`}
                  value={shop.subtotal}
                  valueLabel={formatBaht(shop.subtotal)}
                  max={maxShopSales}
                  tone="green"
                />
              ))
            )}
          </div>
        </AdminPanel>

        <AdminPanel title="สินค้าขายดี" meta="อิงจากจำนวนสินค้าที่ขายในออเดอร์ตามตัวกรอง">
          <div className="space-y-3 p-4">
            {data.topProducts.length === 0 ? (
              <EmptyState text="ยังไม่มีข้อมูลสินค้า" />
            ) : (
              data.topProducts.map((product, index) => {
                const status = PRODUCT_STATUS[product.status] ?? { label: product.status, tone: "slate" as const };
                return (
                  <div key={product.id} className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-100 font-mono text-[10px] font-semibold text-slate-500">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <div className="truncate font-semibold text-slate-950">{product.name}</div>
                        </div>
                        <div className="mt-1 truncate text-xs text-slate-500">
                          {product.shop.name} · {product.category.name} · stock {product.stock.toLocaleString()}
                        </div>
                      </div>
                      <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                    </div>
                    <Bar value={product.soldCount} max={maxProductSold} tone="violet" />
                    <div className="mt-2 flex items-center justify-between gap-3 text-xs text-slate-500">
                      <span>ขายแล้ว {product.soldCount.toLocaleString()} ชิ้น</span>
                      <span className="font-semibold text-slate-950">{formatBaht(product.basePrice)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </AdminPanel>
      </div>

      <AdminPanel title="ออเดอร์ล่าสุด" meta="รายการล่าสุดในระบบเพื่อดูแนวโน้มระยะสั้น">
        {data.recentOrders.length === 0 ? (
          <div className="p-4"><EmptyState text="ยังไม่มีออเดอร์ล่าสุด" /></div>
        ) : (
          <>
            <div className="grid gap-3 p-4 lg:hidden">
              {data.recentOrders.map((order) => (
                <RecentOrderCard key={order.id} order={order} />
              ))}
            </div>
            <div className="hidden lg:block">
              <table className="w-full table-fixed text-xs">
                <colgroup>
                  <col className="w-[28%]" />
                  <col className="w-[24%]" />
                  <col className="w-[18%]" />
                  <col className="w-[14%]" />
                  <col className="w-[16%]" />
                </colgroup>
                <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                  <tr className="border-b border-slate-100">
                    <th className="px-4 py-3 font-semibold">เลขออเดอร์</th>
                    <th className="px-4 py-3 font-semibold">ลูกค้า</th>
                    <th className="px-4 py-3 font-semibold">ยอดรวม</th>
                    <th className="px-4 py-3 font-semibold">สถานะ</th>
                    <th className="px-4 py-3 text-right font-semibold">วันที่</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentOrders.map((order) => {
                    const status = ORDER_STATUS[order.status] ?? { label: order.status, tone: "slate" as const };
                    return (
                      <tr key={order.id} className="transition hover:bg-slate-50">
                        <td className="px-4 py-3 align-middle">
                          <div className="font-semibold text-slate-950">{order.orderNo}</div>
                          <div className="mt-0.5 text-[11px] text-slate-400">{order._count.subOrders.toLocaleString()} ร้านค้า</div>
                        </td>
                        <td className="px-4 py-3 align-middle text-slate-700">{order.user.name}</td>
                        <td className="px-4 py-3 align-middle font-semibold text-slate-950">{formatBaht(order.grandTotal)}</td>
                        <td className="px-4 py-3 align-middle"><StatusBadge tone={status.tone}>{status.label}</StatusBadge></td>
                        <td className="px-4 py-3 text-right align-middle text-slate-500">{formatDate(order.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </AdminPanel>
    </AdminPage>
  );
}

function InsightCard({
  icon,
  label,
  value,
  description,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 [&_svg]:h-4 [&_svg]:w-4">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">{label}</div>
          <div className="mt-1 text-lg font-semibold text-slate-950">{value}</div>
          <div className="mt-1 text-xs leading-5 text-slate-500">{description}</div>
        </div>
      </div>
    </div>
  );
}

function RankBar({
  rank,
  title,
  subtitle,
  value,
  valueLabel,
  max,
  tone,
}: {
  rank: number;
  title: string;
  subtitle: string;
  value: number;
  valueLabel?: string;
  max: number;
  tone: "blue" | "green" | "violet";
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-100 font-mono text-[10px] font-semibold text-slate-500">
              {String(rank).padStart(2, "0")}
            </span>
            <div className="truncate font-semibold text-slate-950">{title}</div>
          </div>
          <div className="mt-1 truncate text-xs text-slate-500">{subtitle}</div>
        </div>
        <div className="shrink-0 text-right text-xs font-semibold text-slate-950">
          {valueLabel ?? value.toLocaleString()}
        </div>
      </div>
      <Bar value={value} max={max} tone={tone} />
    </div>
  );
}

function Bar({
  value,
  max,
  tone,
}: {
  value: number;
  max: number;
  tone: "slate" | "blue" | "green" | "amber" | "red" | "violet";
}) {
  const width = max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0;
  const color = {
    slate: "bg-slate-500",
    blue: "bg-blue-500",
    green: "bg-emerald-500",
    amber: "bg-amber-500",
    red: "bg-red-500",
    violet: "bg-violet-500",
  }[tone];
  return (
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
      <div className={cn("h-full rounded-full", color)} style={{ width: `${width}%` }} />
    </div>
  );
}

function RecentOrderCard({
  order,
}: {
  order: {
    id: string;
    orderNo: string;
    status: string;
    grandTotal: number;
    createdAt: Date;
    user: { name: string };
    _count: { subOrders: number };
  };
}) {
  const status = ORDER_STATUS[order.status] ?? { label: order.status, tone: "slate" as const };
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-semibold text-slate-950">{order.orderNo}</div>
          <div className="mt-1 text-xs text-slate-500">{order.user.name}</div>
        </div>
        <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 text-sm">
        <div className="text-slate-500">{order._count.subOrders.toLocaleString()} ร้านค้า · {formatDate(order.createdAt)}</div>
        <div className="font-semibold text-slate-950">{formatBaht(order.grandTotal)}</div>
      </div>
    </article>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(value);
}

function dateFromInput(value: string, edge: "start" | "end") {
  const date = new Date(`${value}T${edge === "start" ? "00:00:00.000" : "23:59:59.999"}`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function hasExportSection(filters: ReportExportFilters, section: ExportSection, rowCount = 1) {
  return filters.sections.includes(section) && (filters.includeEmptySections || rowCount > 0 || section === "summary");
}

function exportFilterRows(filters: ReportExportFilters): CsvCell[][] {
  return [
    ["ช่วงวันที่", filters.createdFrom || filters.createdTo ? `${filters.createdFrom || "เริ่มต้น"} ถึง ${filters.createdTo || "ปัจจุบัน"}` : "ทั้งหมด"],
    ["สถานะออเดอร์", REPORT_STATUS_FILTERS.find((option) => option.value === filters.orderStatus)?.label ?? filters.orderStatus],
    ["จำนวนอันดับ", `Top ${filters.topLimit}`],
    ["ชุดข้อมูล", EXPORT_SECTION_OPTIONS.filter((option) => filters.sections.includes(option.value)).map((option) => option.label).join(", ") || "-"],
    ["รวมส่วนที่ไม่มีข้อมูล", filters.includeEmptySections ? "ใช่" : "ไม่"],
  ];
}

function exportReportsExcel(data: ReportsData, filters: ReportExportFilters) {
  const generatedAt = new Date();
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Arial, Tahoma, sans-serif; color: #0f172a; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    h2 { font-size: 15px; margin: 22px 0 8px; }
    .meta { color: #64748b; font-size: 12px; margin-bottom: 18px; }
    table { border-collapse: collapse; width: 100%; margin-bottom: 12px; }
    th { background: #0f172a; color: #ffffff; font-weight: 700; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 9px; font-size: 12px; vertical-align: top; }
    td.number { text-align: right; mso-number-format: "0.00"; }
    td.integer { text-align: right; mso-number-format: "0"; }
  </style>
</head>
<body>
  <h1>OHK Shop Reports</h1>
  <div class="meta">ส่งออกเมื่อ ${escapeHtml(formatDateTime(generatedAt))}</div>
  ${excelSection("เงื่อนไขการส่งออก", ["ตัวกรอง", "ค่า"], exportFilterRows(filters))}
  ${hasExportSection(filters, "summary") ? excelSection("สรุป", ["รายการ", "ค่า"], [
    ["ยอดขายตามตัวกรอง (บาท)", toBaht(data.totalSales)],
    ["ออเดอร์ที่ชำระแล้ว", data.paidOrders],
    ["ออเดอร์ตามตัวกรอง", data.totalOrders],
    ["ร้านที่เปิดขาย", data.activeShops],
    ["ค่าคอมมิชชั่นรวม (บาท)", toBaht(data.commissionTotal)],
    ["มูลค่าเฉลี่ยต่อออเดอร์ (บาท)", toBaht(data.averageOrderValue)],
  ]) : ""}
  ${hasExportSection(filters, "ordersByStatus", data.ordersByStatus.length) ? excelSection("คำสั่งซื้อตามสถานะ", ["สถานะ", "จำนวน", "มูลค่า (บาท)"], data.ordersByStatus.map((row) => [
    ORDER_STATUS[row.status]?.label ?? row.status,
    row._count,
    toBaht(row._sum.grandTotal ?? 0),
  ])) : ""}
  ${hasExportSection(filters, "topZones", data.topZones.length) ? excelSection("อำเภอที่มีร้านค้ามากที่สุด", ["อันดับ", "อำเภอ", "ร้านค้า"], data.topZones.map((zone, index) => [
    index + 1,
    zone.name,
    zone._count.shops,
  ])) : ""}
  ${hasExportSection(filters, "topShops", data.topShops.length) ? excelSection("ร้านค้ายอดขายสูง", ["อันดับ", "ร้านค้า", "อำเภอ", "ออเดอร์", "ยอดขาย (บาท)", "ค่าคอม (บาท)", "ยอดจ่ายร้าน (บาท)", "เรตติ้ง"], data.topShops.map((shop, index) => [
    index + 1,
    shop.shopName,
    shop.zoneName,
    shop.orderCount,
    toBaht(shop.subtotal),
    toBaht(shop.commission),
    toBaht(shop.payoutAmount),
    shop.ratingAvg.toFixed(1),
  ])) : ""}
  ${hasExportSection(filters, "topProducts", data.topProducts.length) ? excelSection("สินค้าขายดี", ["อันดับ", "สินค้า", "ร้านค้า", "หมวดหมู่", "สถานะ", "ขายแล้ว", "คงเหลือ", "ราคา (บาท)"], data.topProducts.map((product, index) => [
    index + 1,
    product.name,
    product.shop.name,
    product.category.name,
    PRODUCT_STATUS[product.status]?.label ?? product.status,
    product.soldCount,
    product.stock,
    toBaht(product.basePrice),
  ])) : ""}
  ${hasExportSection(filters, "recentOrders", data.recentOrders.length) ? excelSection("ออเดอร์ล่าสุด", ["เลขออเดอร์", "ลูกค้า", "สถานะ", "ยอดรวม (บาท)", "จำนวนร้านค้า", "วันที่"], data.recentOrders.map((order) => [
    order.orderNo,
    order.user.name,
    ORDER_STATUS[order.status]?.label ?? order.status,
    toBaht(order.grandTotal),
    order._count.subOrders,
    formatDateTime(order.createdAt),
  ])) : ""}
</body>
</html>`;

  downloadText(
    `ohk-reports-table-${fileDate(generatedAt)}.xls`,
    `\uFEFF${html}`,
    "application/vnd.ms-excel;charset=utf-8",
  );
}

function exportReportsCsv(data: ReportsData, filters: ReportExportFilters) {
  const generatedAt = new Date();
  const rows: CsvCell[][] = [
    ["OHK Shop Reports"],
    ["ส่งออกเมื่อ", formatDateTime(generatedAt)],
    [],
    ["เงื่อนไขการส่งออก", "ตัวกรอง", "ค่า"],
    ...exportFilterRows(filters).map((row) => ["เงื่อนไขการส่งออก", ...row]),
  ];

  if (hasExportSection(filters, "summary")) {
    rows.push(
      [],
      ["สรุป", "รายการ", "ค่า"],
      ["สรุป", "ยอดขายตามตัวกรอง (บาท)", toBaht(data.totalSales)],
      ["สรุป", "ออเดอร์ที่ชำระแล้ว", data.paidOrders],
      ["สรุป", "ออเดอร์ตามตัวกรอง", data.totalOrders],
      ["สรุป", "ร้านที่เปิดขาย", data.activeShops],
      ["สรุป", "ค่าคอมมิชชั่นรวม (บาท)", toBaht(data.commissionTotal)],
      ["สรุป", "มูลค่าเฉลี่ยต่อออเดอร์ (บาท)", toBaht(data.averageOrderValue)],
    );
  }

  if (hasExportSection(filters, "ordersByStatus", data.ordersByStatus.length)) {
    rows.push(
      [],
      ["คำสั่งซื้อตามสถานะ", "สถานะ", "จำนวน", "มูลค่า (บาท)"],
      ...data.ordersByStatus.map((row) => [
        "คำสั่งซื้อตามสถานะ",
        ORDER_STATUS[row.status]?.label ?? row.status,
        row._count,
        toBaht(row._sum.grandTotal ?? 0),
      ]),
    );
  }

  if (hasExportSection(filters, "topZones", data.topZones.length)) {
    rows.push(
      [],
      ["อำเภอที่มีร้านค้ามากที่สุด", "อันดับ", "อำเภอ", "ร้านค้า"],
      ...data.topZones.map((zone, index) => [
        "อำเภอที่มีร้านค้ามากที่สุด",
        index + 1,
        zone.name,
        zone._count.shops,
      ]),
    );
  }

  if (hasExportSection(filters, "topShops", data.topShops.length)) {
    rows.push(
      [],
      ["ร้านค้ายอดขายสูง", "อันดับ", "ร้านค้า", "อำเภอ", "ออเดอร์", "ยอดขาย (บาท)", "ค่าคอม (บาท)", "ยอดจ่ายร้าน (บาท)", "เรตติ้ง"],
      ...data.topShops.map((shop, index) => [
        "ร้านค้ายอดขายสูง",
        index + 1,
        shop.shopName,
        shop.zoneName,
        shop.orderCount,
        toBaht(shop.subtotal),
        toBaht(shop.commission),
        toBaht(shop.payoutAmount),
        shop.ratingAvg.toFixed(1),
      ]),
    );
  }

  if (hasExportSection(filters, "topProducts", data.topProducts.length)) {
    rows.push(
      [],
      ["สินค้าขายดี", "อันดับ", "สินค้า", "ร้านค้า", "หมวดหมู่", "สถานะ", "ขายแล้ว", "คงเหลือ", "ราคา (บาท)"],
      ...data.topProducts.map((product, index) => [
        "สินค้าขายดี",
        index + 1,
        product.name,
        product.shop.name,
        product.category.name,
        PRODUCT_STATUS[product.status]?.label ?? product.status,
        product.soldCount,
        product.stock,
        toBaht(product.basePrice),
      ]),
    );
  }

  if (hasExportSection(filters, "recentOrders", data.recentOrders.length)) {
    rows.push(
      [],
      ["ออเดอร์ล่าสุด", "เลขออเดอร์", "ลูกค้า", "สถานะ", "ยอดรวม (บาท)", "จำนวนร้านค้า", "วันที่"],
      ...data.recentOrders.map((order) => [
        "ออเดอร์ล่าสุด",
        order.orderNo,
        order.user.name,
        ORDER_STATUS[order.status]?.label ?? order.status,
        toBaht(order.grandTotal),
        order._count.subOrders,
        formatDateTime(order.createdAt),
      ]),
    );
  }

  downloadText(`ohk-reports-${fileDate(generatedAt)}.csv`, `\uFEFF${toCsv(rows)}`, "text/csv;charset=utf-8");
}

function exportReportsJson(data: ReportsData, filters: ReportExportFilters) {
  const generatedAt = new Date();
  const payload: Record<string, unknown> = {
    generatedAt: generatedAt.toISOString(),
    filters: {
      createdFrom: filters.createdFrom || null,
      createdTo: filters.createdTo || null,
      orderStatus: filters.orderStatus,
      orderStatusLabel: REPORT_STATUS_FILTERS.find((option) => option.value === filters.orderStatus)?.label ?? filters.orderStatus,
      topLimit: filters.topLimit,
      sections: filters.sections,
      includeEmptySections: filters.includeEmptySections,
    },
  };
  if (hasExportSection(filters, "summary")) {
    payload.summary = {
      totalSales: data.totalSales,
      paidOrders: data.paidOrders,
      totalOrders: data.totalOrders,
      activeShops: data.activeShops,
      averageOrderValue: data.averageOrderValue,
      commissionTotal: data.commissionTotal,
    };
  }
  if (hasExportSection(filters, "ordersByStatus", data.ordersByStatus.length)) payload.ordersByStatus = data.ordersByStatus;
  if (hasExportSection(filters, "topZones", data.topZones.length)) payload.topZones = data.topZones;
  if (hasExportSection(filters, "topShops", data.topShops.length)) payload.topShops = data.topShops;
  if (hasExportSection(filters, "topProducts", data.topProducts.length)) payload.topProducts = data.topProducts;
  if (hasExportSection(filters, "recentOrders", data.recentOrders.length)) payload.recentOrders = data.recentOrders;

  downloadText(
    `ohk-reports-${fileDate(generatedAt)}.json`,
    JSON.stringify(payload, null, 2),
    "application/json;charset=utf-8",
  );
}

function excelSection(title: string, headers: string[], rows: CsvCell[][]) {
  const bodyRows = rows.length > 0 ? rows : [["ไม่มีข้อมูล"]];
  const colSpan = Math.max(headers.length, 1);

  return `
    <h2>${escapeHtml(title)}</h2>
    <table>
      <thead>
        <tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr>
      </thead>
      <tbody>
        ${bodyRows
          .map((row) => {
            if (row.length === 1 && headers.length > 1) {
              return `<tr><td colspan="${colSpan}">${escapeHtml(row[0])}</td></tr>`;
            }
            return `<tr>${row.map((cell) => `<td class="${excelCellClass(cell)}">${escapeHtml(cell)}</td>`).join("")}</tr>`;
          })
          .join("")}
      </tbody>
    </table>
  `;
}

function excelCellClass(value: CsvCell) {
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value)) return value.includes(".") ? "number" : "integer";
  return "";
}

function toCsv(rows: CsvCell[][]) {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

function csvCell(value: CsvCell) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function escapeHtml(value: CsvCell) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function downloadText(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function toBaht(satang: number) {
  return (satang / 100).toFixed(2);
}

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short" }).format(value);
}

function fileDate(value: Date) {
  return value.toISOString().slice(0, 10);
}
