"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { inferRouterOutputs } from "@trpc/server";
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Eye,
  PackageCheck,
  Printer,
  Save,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { trpc } from "@/trpc/react";
import { formatBaht } from "@/lib/utils";
import type { AppRouter } from "@/server/routers/_app";
import {
  AdminConfirmDialog,
  AdminPage,
  AdminPanel,
  AdminStatCard,
  AdminToastStack,
  type AdminToast,
  EmptyState,
  Loading,
  StatusBadge,
  inputClass,
} from "@/components/admin-ui";
import { Button } from "@/components/ui/button";

const ORDER_STATUSES = [
  "ALL",
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
] as const;

const PAYMENT_STATUSES = [
  "ALL",
  "AWAITING_SLIP",
  "UNDER_REVIEW",
  "CONFIRMED",
  "REJECTED",
] as const;

const SHIPMENT_STATUSES = ["PREPARING", "PICKED_UP", "IN_TRANSIT", "DELIVERED", "FAILED"] as const;

type OrderStatusFilter = (typeof ORDER_STATUSES)[number];
type OrderStatus = Exclude<OrderStatusFilter, "ALL">;
type PaymentStatusFilter = (typeof PAYMENT_STATUSES)[number];
type PaymentStatus = Exclude<PaymentStatusFilter, "ALL">;
type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];
type OrderRow = inferRouterOutputs<AppRouter>["admin"]["orders"]["items"][number];

const ORDER_STATUS: Record<
  OrderStatus,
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

const PAYMENT_STATUS: Record<
  PaymentStatus,
  { label: string; tone: "slate" | "blue" | "green" | "amber" | "red" | "violet" }
> = {
  AWAITING_SLIP: { label: "รอสลิป", tone: "amber" },
  UNDER_REVIEW: { label: "รอตรวจ", tone: "blue" },
  CONFIRMED: { label: "ยืนยันแล้ว", tone: "green" },
  REJECTED: { label: "ปฏิเสธ", tone: "red" },
};

const SHIPMENT_STATUS_LABEL: Record<ShipmentStatus, string> = {
  PREPARING: "เตรียมพัสดุ",
  PICKED_UP: "รับพัสดุแล้ว",
  IN_TRANSIT: "ระหว่างจัดส่ง",
  DELIVERED: "ส่งสำเร็จ",
  FAILED: "จัดส่งไม่สำเร็จ",
};

const PAGE_SIZES = [10, 20, 50, 100] as const;

export default function AdminOrdersPage() {
  const utils = trpc.useUtils();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatusFilter>("ALL");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatusFilter>("ALL");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZES)[number]>(20);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [statusDraft, setStatusDraft] = useState<OrderStatus>("PROCESSING");
  const [paymentDraft, setPaymentDraft] = useState<PaymentStatus>("AWAITING_SLIP");
  const [shipmentDraft, setShipmentDraft] = useState({
    subOrderId: "",
    carrier: "",
    trackingNo: "",
    status: "PREPARING" as ShipmentStatus,
  });
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState<{ id: string; orderNo: string } | null>(null);
  const [toasts, setToasts] = useState<AdminToast[]>([]);

  const queryInput = useMemo(
    () => ({
      search: search || undefined,
      status,
      paymentStatus,
      createdFrom: createdFrom || undefined,
      createdTo: createdTo || undefined,
      page,
      pageSize,
    }),
    [createdFrom, createdTo, page, pageSize, paymentStatus, search, status],
  );

  const { data, isLoading } = trpc.admin.orders.useQuery(queryInput);
  const { data: detail, isLoading: detailLoading } = trpc.admin.orderDetail.useQuery(
    { orderId: selectedOrderId ?? "" },
    { enabled: Boolean(selectedOrderId) },
  );
  const orders = data?.items ?? [];
  const totalItems = data?.totalItems ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const currentPage = data?.page ?? page;
  const currentPageSize = data?.pageSize ?? pageSize;
  const startItem = totalItems === 0 ? 0 : currentPage * currentPageSize - currentPageSize + 1;
  const endItem = Math.min(totalItems, currentPage * currentPageSize);

  const refreshOrders = () => {
    utils.admin.orders.invalidate();
    if (selectedOrderId) utils.admin.orderDetail.invalidate({ orderId: selectedOrderId });
  };
  const pushToast = (toast: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { ...toast, id }].slice(-4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };
  const removeToast = (id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };
  const updateOrderStatus = trpc.admin.updateOrderStatus.useMutation({
    onSuccess: (_order, variables) => {
      refreshOrders();
      pushToast({
        tone: "success",
        title: "บันทึกสถานะออเดอร์แล้ว",
        message: `เปลี่ยนเป็น ${ORDER_STATUS[variables.status].label}`,
      });
    },
    onError: (error) => {
      pushToast({ tone: "error", title: "บันทึกสถานะไม่สำเร็จ", message: error.message });
    },
  });
  const updatePaymentStatus = trpc.admin.updatePaymentStatus.useMutation({
    onSuccess: (_payment, variables) => {
      refreshOrders();
      pushToast({
        tone: "success",
        title: "บันทึกสถานะชำระเงินแล้ว",
        message: `เปลี่ยนเป็น ${PAYMENT_STATUS[variables.status].label}`,
      });
    },
    onError: (error) => {
      pushToast({ tone: "error", title: "บันทึกการชำระเงินไม่สำเร็จ", message: error.message });
    },
  });
  const updateShipment = trpc.admin.updateShipment.useMutation({
    onSuccess: (_shipment, variables) => {
      refreshOrders();
      pushToast({
        tone: "success",
        title: "บันทึกข้อมูลจัดส่งแล้ว",
        message: `${SHIPMENT_STATUS_LABEL[variables.status]}${variables.trackingNo ? ` · ${variables.trackingNo}` : ""}`,
      });
    },
    onError: (error) => {
      pushToast({ tone: "error", title: "บันทึกข้อมูลจัดส่งไม่สำเร็จ", message: error.message });
    },
  });
  const deleteOrder = trpc.admin.deleteOrder.useMutation({
    onSuccess: () => {
      setSelectedOrderId(null);
      setConfirmDeleteOrder(null);
      utils.admin.orders.invalidate();
      pushToast({ tone: "success", title: "ลบออเดอร์แล้ว", message: "รายการถูกนำออกจากระบบเรียบร้อย" });
    },
    onError: (error) => {
      pushToast({ tone: "error", title: "ลบออเดอร์ไม่สำเร็จ", message: error.message });
    },
  });

  useEffect(() => {
    if (!detail) return;
    Promise.resolve().then(() => {
      setStatusDraft(detail.status);
      if (detail.payment?.status) setPaymentDraft(detail.payment.status);
      const firstSubOrder = detail.subOrders[0];
      if (firstSubOrder) {
        setShipmentDraft({
          subOrderId: firstSubOrder.id,
          carrier: firstSubOrder.shipment?.carrier ?? "",
          trackingNo: firstSubOrder.shipment?.trackingNo ?? "",
          status: firstSubOrder.shipment?.status ?? "PREPARING",
        });
      }
    });
  }, [detail]);

  function updateFilters(next: {
    search?: string;
    status?: OrderStatusFilter;
    paymentStatus?: PaymentStatusFilter;
    createdFrom?: string;
    createdTo?: string;
  }) {
    if (next.search !== undefined) setSearch(next.search);
    if (next.status !== undefined) setStatus(next.status);
    if (next.paymentStatus !== undefined) setPaymentStatus(next.paymentStatus);
    if (next.createdFrom !== undefined) setCreatedFrom(next.createdFrom);
    if (next.createdTo !== undefined) setCreatedTo(next.createdTo);
    setPage(1);
  }

  function clearFilters() {
    setSearch("");
    setStatus("ALL");
    setPaymentStatus("ALL");
    setCreatedFrom("");
    setCreatedTo("");
    setPage(1);
  }

  return (
    <AdminPage title="คำสั่งซื้อ" eyebrow="Order operations">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard icon={<ShoppingBag />} label="ทั้งหมด" value={(data?.stats.total ?? 0).toLocaleString()} active={status === "ALL"} onClick={() => updateFilters({ status: "ALL" })} />
        <AdminStatCard icon={<PackageCheck />} label="กำลังดำเนินการ" value={(data?.stats.processing ?? 0).toLocaleString()} active={status === "PROCESSING"} tone="blue" onClick={() => updateFilters({ status: "PROCESSING" })} />
        <AdminStatCard icon={<Truck />} label="จัดส่งแล้ว" value={(data?.stats.shipped ?? 0).toLocaleString()} active={status === "SHIPPED"} tone="violet" onClick={() => updateFilters({ status: "SHIPPED" })} />
        <AdminStatCard icon={<Banknote />} label="มูลค่าตามตัวกรอง" value={formatBaht(data?.stats.filteredValue ?? 0)} tone="green" />
      </div>

      <AdminPanel title="ตัวกรอง" meta="ค้นหาเฉพาะข้อมูลที่ต้องใช้ในการปฏิบัติงาน" actions={<Button variant="adminOutline" size="sm" onClick={clearFilters}>ล้างตัวกรอง</Button>}>
        <div className="grid gap-3 p-5 md:grid-cols-[1fr_180px_180px_150px_150px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => updateFilters({ search: event.target.value })} placeholder="เลขออเดอร์ ลูกค้า เบอร์โทร ร้านค้า" className={`${inputClass} w-full pl-9`} />
          </label>
          <select value={status} onChange={(event) => updateFilters({ status: event.target.value as OrderStatusFilter })} className={`${inputClass} w-full`}>
            <option value="ALL">ทุกสถานะออเดอร์</option>
            {ORDER_STATUSES.filter((item) => item !== "ALL").map((item) => <option key={item} value={item}>{ORDER_STATUS[item].label}</option>)}
          </select>
          <select value={paymentStatus} onChange={(event) => updateFilters({ paymentStatus: event.target.value as PaymentStatusFilter })} className={`${inputClass} w-full`}>
            <option value="ALL">ทุกสถานะชำระเงิน</option>
            {PAYMENT_STATUSES.filter((item) => item !== "ALL").map((item) => <option key={item} value={item}>{PAYMENT_STATUS[item].label}</option>)}
          </select>
          <input type="date" value={createdFrom} onChange={(event) => updateFilters({ createdFrom: event.target.value })} className={`${inputClass} w-full`} />
          <input type="date" value={createdTo} onChange={(event) => updateFilters({ createdTo: event.target.value })} className={`${inputClass} w-full`} />
        </div>
      </AdminPanel>

      <AdminPanel
        title="รายการคำสั่งซื้อ"
        meta={`${startItem.toLocaleString()}-${endItem.toLocaleString()} จาก ${totalItems.toLocaleString()} รายการ`}
        actions={
          <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value) as (typeof PAGE_SIZES)[number]); setPage(1); }} className={`${inputClass} h-8 w-28 text-xs`}>
            {PAGE_SIZES.map((size) => <option key={size} value={size}>{size} / หน้า</option>)}
          </select>
        }
      >
        {isLoading ? (
          <div className="p-5"><Loading /></div>
        ) : orders.length === 0 ? (
          <div className="p-5"><EmptyState text="ไม่พบคำสั่งซื้อตามเงื่อนไข" /></div>
        ) : (
          <>
            <div className="grid gap-3 p-4 xl:hidden">
              {orders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  onView={() => setSelectedOrderId(order.id)}
                />
              ))}
            </div>

            <div className="hidden xl:block">
              <table className="w-full table-fixed text-xs">
                <colgroup>
                  <col className="w-[30%]" />
                  <col className="w-[20%]" />
                  <col className="w-[14%]" />
                  <col className="w-[18%]" />
                  <col className="w-[18%]" />
                  <col className="w-[112px]" />
                </colgroup>
                <thead className="bg-slate-50/80">
                  <tr className="border-b border-slate-100 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                    <th className="px-4 py-3 font-semibold">คำสั่งซื้อ</th>
                    <th className="px-4 py-3 font-semibold">ลูกค้า</th>
                    <th className="px-4 py-3 font-semibold">ยอดรวม</th>
                    <th className="px-4 py-3 font-semibold">สถานะ</th>
                    <th className="px-4 py-3 font-semibold">จัดส่ง</th>
                    <th className="px-4 py-3 text-right font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((order) => (
                    <tr key={order.id} className="transition hover:bg-slate-50">
                      <td className="px-4 py-4 align-middle">
                        <OrderIdentity order={order} onView={() => setSelectedOrderId(order.id)} />
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <CustomerBlock order={order} />
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <div className="font-semibold text-slate-950">{formatBaht(order.grandTotal)}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{order._count.subOrders.toLocaleString()} ร้านค้า</div>
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <OrderStatusBadges order={order} />
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <ShipmentBlock order={order} />
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <OrderActions order={order} onView={() => setSelectedOrderId(order.id)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 md:flex-row md:items-center md:justify-between">
              <div className="text-sm text-slate-500">หน้า {currentPage.toLocaleString()} จาก {totalPages.toLocaleString()}</div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="adminOutline" disabled={currentPage <= 1} onClick={() => setPage((prev) => Math.max(1, prev - 1))}><ChevronLeft className="h-4 w-4" /> ก่อนหน้า</Button>
                <Button size="sm" variant="adminOutline" disabled={currentPage >= totalPages} onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}>ถัดไป <ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          </>
        )}
      </AdminPanel>

      {selectedOrderId && (
        <div className="fixed inset-0 z-[90] bg-slate-950/35 backdrop-blur-sm">
          <button className="absolute inset-0 cursor-default" onClick={() => setSelectedOrderId(null)} aria-label="ปิดรายละเอียด" />
          <aside className="absolute right-0 top-0 flex h-full w-full max-w-2xl flex-col overflow-hidden bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">Order detail</div>
                <h2 className="mt-1 text-xl font-semibold text-slate-950">{detail?.orderNo ?? "กำลังโหลด..."}</h2>
              </div>
              <button className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={() => setSelectedOrderId(null)} aria-label="ปิด">
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading || !detail ? (
              <div className="p-5"><Loading /></div>
            ) : (
              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                <div className="grid gap-3 sm:grid-cols-3">
                  <InfoBox label="ยอดรวม" value={formatBaht(detail.grandTotal)} />
                  <InfoBox label="ลูกค้า" value={detail.user.name} />
                  <InfoBox label="วันที่" value={detail.createdAt.toLocaleDateString("th-TH")} />
                </div>

                <section className="rounded-lg border border-slate-200 p-4">
                  <SectionTitle title="แก้ไขสถานะ" />
                  <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
                    <select value={statusDraft} onChange={(event) => setStatusDraft(event.target.value as OrderStatus)} className={`${inputClass} w-full`}>
                      {ORDER_STATUSES.filter((item) => item !== "ALL").map((item) => <option key={item} value={item}>{ORDER_STATUS[item].label}</option>)}
                    </select>
                    <Button variant="admin" disabled={updateOrderStatus.isPending} onClick={() => updateOrderStatus.mutate({ orderId: detail.id, status: statusDraft })}>
                      <Save className="h-4 w-4" /> บันทึกสถานะ
                    </Button>
                    <select value={paymentDraft} onChange={(event) => setPaymentDraft(event.target.value as PaymentStatus)} className={`${inputClass} w-full`}>
                      {PAYMENT_STATUSES.filter((item) => item !== "ALL").map((item) => <option key={item} value={item}>{PAYMENT_STATUS[item].label}</option>)}
                    </select>
                    <Button variant="adminOutline" disabled={!detail.payment || updatePaymentStatus.isPending} onClick={() => updatePaymentStatus.mutate({ orderId: detail.id, status: paymentDraft })}>
                      <Save className="h-4 w-4" /> บันทึกชำระเงิน
                    </Button>
                  </div>
                </section>

                <section className="rounded-lg border border-slate-200 p-4">
                  <SectionTitle title="ข้อมูลจัดส่ง" />
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <select value={shipmentDraft.subOrderId} onChange={(event) => {
                      const subOrder = detail.subOrders.find((item) => item.id === event.target.value);
                      setShipmentDraft({
                        subOrderId: event.target.value,
                        carrier: subOrder?.shipment?.carrier ?? "",
                        trackingNo: subOrder?.shipment?.trackingNo ?? "",
                        status: subOrder?.shipment?.status ?? "PREPARING",
                      });
                    }} className={`${inputClass} w-full`}>
                      {detail.subOrders.map((subOrder) => <option key={subOrder.id} value={subOrder.id}>{subOrder.shop.name}</option>)}
                    </select>
                    <select value={shipmentDraft.status} onChange={(event) => setShipmentDraft((prev) => ({ ...prev, status: event.target.value as ShipmentStatus }))} className={`${inputClass} w-full`}>
                      {SHIPMENT_STATUSES.map((item) => <option key={item} value={item}>{SHIPMENT_STATUS_LABEL[item]}</option>)}
                    </select>
                    <input value={shipmentDraft.carrier} onChange={(event) => setShipmentDraft((prev) => ({ ...prev, carrier: event.target.value }))} placeholder="ขนส่ง เช่น ไปรษณีย์ไทย / J&T" className={`${inputClass} w-full`} />
                    <input value={shipmentDraft.trackingNo} onChange={(event) => setShipmentDraft((prev) => ({ ...prev, trackingNo: event.target.value }))} placeholder="เลขพัสดุ" className={`${inputClass} w-full`} />
                    <Button className="sm:col-span-2" variant="admin" disabled={!shipmentDraft.subOrderId || updateShipment.isPending} onClick={() => updateShipment.mutate(shipmentDraft)}>
                      <Truck className="h-4 w-4" /> บันทึกข้อมูลจัดส่ง
                    </Button>
                  </div>
                </section>

                <section className="rounded-lg border border-slate-200 p-4">
                  <SectionTitle title="รายการสินค้า" />
                  <div className="mt-3 space-y-3">
                    {detail.subOrders.map((subOrder) => (
                      <div key={subOrder.id} className="rounded-lg bg-slate-50 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="font-semibold text-slate-800">{subOrder.shop.name}</div>
                          <StatusBadge tone={ORDER_STATUS[subOrder.status].tone}>{ORDER_STATUS[subOrder.status].label}</StatusBadge>
                        </div>
                        <div className="mt-3 divide-y divide-slate-200">
                          {subOrder.items.map((item) => (
                            <div key={item.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                              <div>
                                <div className="font-medium text-slate-800">{item.productName}</div>
                                <div className="text-xs text-slate-400">{item.variant?.name ?? item.product.sku ?? "-"}</div>
                              </div>
                              <div className="text-right">
                                <div className="font-semibold text-slate-950">{formatBaht(item.unitPrice * item.quantity)}</div>
                                <div className="text-xs text-slate-400">{item.quantity} x {formatBaht(item.unitPrice)}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-lg border border-slate-200 p-4">
                  <SectionTitle title="ที่อยู่และเอกสาร" />
                  <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                    <div className="font-semibold text-slate-800">{detail.shipRecipient} · {detail.shipPhone}</div>
                    <div className="mt-1">{detail.shipAddress}</div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="adminOutline" asChild>
                      <Link href={`/admin/orders/${detail.id}/invoice`} target="_blank">
                        <Printer className="h-4 w-4" /> Print invoice
                      </Link>
                    </Button>
                    <Button
                      variant="adminDanger"
                      disabled={deleteOrder.isPending}
                      onClick={() => setConfirmDeleteOrder({ id: detail.id, orderNo: detail.orderNo })}
                    >
                      <Trash2 className="h-4 w-4" /> ลบออเดอร์
                    </Button>
                  </div>
                  {(deleteOrder.error || updateOrderStatus.error || updatePaymentStatus.error || updateShipment.error) && (
                    <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      {deleteOrder.error?.message || updateOrderStatus.error?.message || updatePaymentStatus.error?.message || updateShipment.error?.message}
                    </div>
                  )}
                </section>
              </div>
            )}
          </aside>
        </div>
      )}
      {confirmDeleteOrder && (
        <AdminConfirmDialog
          icon={<Trash2 className="h-5 w-5" />}
          title="ลบคำสั่งซื้อนี้?"
          description={
            <>
              คำสั่งซื้อ <span className="font-semibold text-slate-950">{confirmDeleteOrder.orderNo}</span> จะถูกลบถาวร หากมีธุรกรรมการเงินระบบจะป้องกันไม่ให้ลบ
            </>
          }
          confirmLabel={deleteOrder.isPending ? "กำลังลบ..." : "ลบคำสั่งซื้อ"}
          pending={deleteOrder.isPending}
          onCancel={() => setConfirmDeleteOrder(null)}
          onConfirm={() => deleteOrder.mutate({ orderId: confirmDeleteOrder.id })}
        />
      )}
      <AdminToastStack notices={toasts} onClose={removeToast} />
    </AdminPage>
  );
}

function getOrderItemCount(order: OrderRow) {
  return order.subOrders.reduce((sum, subOrder) => sum + subOrder._count.items, 0);
}

function OrderIdentity({ order, onView }: { order: OrderRow; onView: () => void }) {
  return (
    <button type="button" onClick={onView} className="block min-w-0 text-left">
      <div className="truncate font-semibold text-slate-950">{order.orderNo}</div>
      <div className="mt-0.5 text-[11px] text-slate-400">
        {order.createdAt.toLocaleDateString("th-TH")} · {getOrderItemCount(order).toLocaleString()} ชิ้น
      </div>
    </button>
  );
}

function CustomerBlock({ order }: { order: OrderRow }) {
  return (
    <div className="min-w-0">
      <div className="truncate font-medium text-slate-800">{order.user.name}</div>
      <div className="mt-0.5 truncate text-[11px] text-slate-400">{order.user.phone ?? order.shipPhone ?? "-"}</div>
    </div>
  );
}

function OrderStatusBadges({ order }: { order: OrderRow }) {
  const orderStatus = ORDER_STATUS[order.status];
  const payment = order.payment?.status ? PAYMENT_STATUS[order.payment.status] : undefined;

  return (
    <div className="flex flex-wrap gap-1.5">
      <StatusBadge tone={orderStatus.tone}>{orderStatus.label}</StatusBadge>
      {payment && <StatusBadge tone={payment.tone}>{payment.label}</StatusBadge>}
    </div>
  );
}

function ShipmentBlock({ order }: { order: OrderRow }) {
  const primarySubOrder = order.subOrders[0];
  const shipment = primarySubOrder?.shipment;

  return (
    <div className="min-w-0">
      <div className="truncate font-medium text-slate-700">{shipment?.trackingNo ?? "ยังไม่มีเลขพัสดุ"}</div>
      <div className="mt-0.5 truncate text-[11px] text-slate-400">
        {primarySubOrder?.shop.name ?? "-"}{shipment?.status ? ` · ${SHIPMENT_STATUS_LABEL[shipment.status]}` : ""}
      </div>
    </div>
  );
}

function OrderActions({ order, onView }: { order: OrderRow; onView: () => void }) {
  return (
    <div className="flex justify-end gap-2">
      <Button size="sm" variant="adminOutline" onClick={onView} title="ดูคำสั่งซื้อ">
        <Eye className="h-4 w-4" />
      </Button>
      <Button size="sm" variant="adminOutline" asChild title="พิมพ์ invoice">
        <Link href={`/admin/orders/${order.id}/invoice`} target="_blank">
          <Printer className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}

function OrderCard({ order, onView }: { order: OrderRow; onView: () => void }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <OrderIdentity order={order} onView={onView} />
        <div className="shrink-0 text-right">
          <div className="font-semibold text-slate-950">{formatBaht(order.grandTotal)}</div>
          <div className="mt-0.5 text-[11px] text-slate-400">{order._count.subOrders.toLocaleString()} ร้านค้า</div>
        </div>
      </div>
      <div className="mt-3">
        <OrderStatusBadges order={order} />
      </div>
      <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">ลูกค้า</div>
          <div className="mt-1">
            <CustomerBlock order={order} />
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">จัดส่ง</div>
          <div className="mt-1">
            <ShipmentBlock order={order} />
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <OrderActions order={order} onView={onView} />
      </div>
    </article>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{label}</div>
      <div className="mt-1 truncate font-semibold text-slate-950">{value}</div>
    </div>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <h3 className="text-sm font-semibold text-slate-950">{title}</h3>;
}
