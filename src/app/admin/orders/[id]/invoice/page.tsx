import { notFound } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import { CreditCard, Package, ReceiptText, Truck, UserRound } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatBaht } from "@/lib/utils";
import { PrintPageButton } from "@/components/print-page-button";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

const ORDER_STATUS: Record<string, string> = {
  PENDING_PAYMENT: "รอชำระเงิน",
  PAID: "ชำระแล้ว",
  PROCESSING: "กำลังจัดเตรียม",
  SHIPPED: "จัดส่งแล้ว",
  COMPLETED: "สำเร็จ",
  CANCELLED: "ยกเลิก",
  REFUNDED: "คืนเงิน",
};

const PAYMENT_STATUS: Record<string, string> = {
  AWAITING_SLIP: "รอสลิป",
  UNDER_REVIEW: "รอตรวจสอบ",
  CONFIRMED: "ยืนยันแล้ว",
  REJECTED: "ปฏิเสธ",
};

const SHIPMENT_STATUS: Record<string, string> = {
  PREPARING: "เตรียมพัสดุ",
  PICKED_UP: "รับพัสดุแล้ว",
  IN_TRANSIT: "ระหว่างจัดส่ง",
  DELIVERED: "ส่งสำเร็จ",
  FAILED: "จัดส่งไม่สำเร็จ",
};

const MAX_PRINT_ROWS = 10;

type InvoiceLineItem = {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  shopName: string;
  product: { sku: string | null; unit: string | null };
  variant: { name: string; sku: string | null } | null;
};

type ShipmentSummary = {
  status: string;
  carrier: string;
  trackingNo: string;
};

export default async function AdminOrderInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, phone: true, email: true } },
      payment: true,
      subOrders: {
        include: {
          shop: { select: { name: true } },
          shipment: true,
          items: {
            include: {
              product: { select: { sku: true, unit: true } },
              variant: { select: { name: true, sku: true } },
            },
            orderBy: { id: "asc" },
          },
        },
        orderBy: { id: "asc" },
      },
    },
  });

  if (!order) notFound();

  const lineItems: InvoiceLineItem[] = order.subOrders.flatMap((subOrder) =>
    subOrder.items.map((item) => ({
      ...item,
      shopName: subOrder.shop.name,
      amount: item.unitPrice * item.quantity,
    })),
  );
  const visibleItems = lineItems.slice(0, MAX_PRINT_ROWS);
  const hiddenItems = lineItems.slice(MAX_PRINT_ROWS);
  const hiddenItemTotal = hiddenItems.reduce((sum, item) => sum + item.amount, 0);
  const itemCount = lineItems.reduce((sum, item) => sum + item.quantity, 0);
  const orderLabel = ORDER_STATUS[order.status] ?? order.status;
  const paymentLabel = order.payment ? PAYMENT_STATUS[order.payment.status] : "-";
  const issuedAt = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(order.createdAt);
  const confirmedAt = order.payment?.confirmedAt
    ? new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(order.payment.confirmedAt)
    : "-";
  const shipmentSummary = formatShipmentSummary(order.subOrders);

  return (
    <main className="invoice-page-root min-h-screen bg-[#edf2f4] text-slate-950 print:bg-white">
      <style>{`
        .invoice-print-paper {
          display: none;
        }
        @media print {
          @page {
            size: A4;
            margin: 10mm;
          }
          html,
          body {
            width: 210mm !important;
            margin: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
          }
          body * {
            visibility: hidden !important;
          }
          .admin-shell-sidebar,
          .admin-shell-topbar,
          .invoice-no-print,
          .invoice-screen {
            display: none !important;
          }
          .admin-shell-root,
          .admin-shell-content,
          .admin-shell-main,
          .admin-shell-inner {
            width: 100% !important;
            max-width: none !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          .invoice-page-root {
            width: 190mm !important;
            max-width: 190mm !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          .invoice-print-paper,
          .invoice-print-paper * {
            visibility: visible !important;
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }
          .invoice-print-paper {
            display: block !important;
            position: static !important;
            width: 190mm !important;
            height: 277mm !important;
            overflow: hidden !important;
            margin: 0 !important;
            padding: 10mm !important;
            border: 0 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            background: #ffffff !important;
            font-size: 10px !important;
            line-height: 1.32 !important;
            color: #111827 !important;
            page-break-after: avoid !important;
            page-break-inside: avoid !important;
          }
          .invoice-section {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          .invoice-table th {
            padding: 5px 6px !important;
            font-size: 8px !important;
          }
          .invoice-table td {
            padding: 5px 6px !important;
          }
          .invoice-total {
            font-size: 21px !important;
          }
        }
      `}</style>

      <section className="invoice-screen px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="invoice-no-print flex items-center justify-between gap-3">
            <Button asChild variant="adminOutline">
              <Link href="/admin/orders">กลับคำสั่งซื้อ</Link>
            </Button>
            <PrintPageButton />
          </div>

          <article className="overflow-hidden rounded-lg bg-white shadow-xl shadow-slate-950/10 ring-1 ring-slate-200">
            <header className="bg-slate-950 px-6 py-6 text-white">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <div className="inline-flex rounded bg-emerald-500 px-2 py-1 text-xs font-bold tracking-tight text-white">
                    OHK
                  </div>
                  <h1 className="mt-4 text-3xl font-semibold tracking-tight">Invoice</h1>
                  <div className="mt-1 font-mono text-sm text-slate-300">{order.orderNo}</div>
                </div>
                <div className="grid gap-2 text-sm sm:grid-cols-2 lg:min-w-[420px]">
                  <StatusPill label="คำสั่งซื้อ" value={orderLabel} tone={getOrderTone(order.status)} />
                  <StatusPill label="ชำระเงิน" value={paymentLabel} tone={getPaymentTone(order.payment?.status)} />
                </div>
              </div>
            </header>

            <section className="grid gap-3 border-b border-slate-100 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
              <PreviewMetric icon={<ReceiptText className="h-4 w-4" />} label="วันที่ออกเอกสาร" value={issuedAt} />
              <PreviewMetric icon={<Package className="h-4 w-4" />} label="จำนวนสินค้า" value={`${itemCount.toLocaleString()} ชิ้น`} />
              <PreviewMetric icon={<Truck className="h-4 w-4" />} label="จัดส่ง" value={shipmentSummary.status} />
              <PreviewMetric icon={<CreditCard className="h-4 w-4" />} label="ยอดสุทธิ" value={formatBaht(order.grandTotal)} strong />
            </section>

            <section className="grid gap-5 p-5 lg:grid-cols-[1fr_340px]">
              <div className="space-y-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <PreviewInfoCard
                    icon={<UserRound className="h-5 w-5" />}
                    title="ลูกค้า"
                    rows={[
                      ["ชื่อ", order.user.name],
                      ["โทร", order.user.phone ?? order.shipPhone],
                      ["อีเมล", order.user.email ?? "-"],
                    ]}
                  />
                  <PreviewInfoCard
                    icon={<Truck className="h-5 w-5" />}
                    title="ที่อยู่จัดส่ง"
                    rows={[
                      ["ผู้รับ", order.shipRecipient],
                      ["โทร", order.shipPhone],
                      ["ที่อยู่", order.shipAddress],
                    ]}
                  />
                </div>

                <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <h2 className="text-sm font-semibold text-slate-950">รายการสินค้า</h2>
                    <span className="text-xs text-slate-500">{lineItems.length.toLocaleString()} รายการ</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {lineItems.map((item, index) => (
                      <div key={item.id} className="grid gap-3 px-4 py-3 md:grid-cols-[1fr_110px_120px] md:items-center">
                        <div className="min-w-0">
                          <div className="flex items-start gap-3">
                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-100 font-mono text-[10px] font-semibold text-slate-500">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-slate-950">{item.productName}</div>
                              <div className="mt-0.5 truncate text-xs text-slate-500">
                                {item.shopName} / SKU {item.variant?.sku ?? item.product.sku ?? "-"}
                                {item.variant?.name ? ` / ${item.variant.name}` : ""}
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="text-xs text-slate-600 md:text-right">
                          {item.quantity.toLocaleString()} {item.product.unit || "ชิ้น"} x {formatBaht(item.unitPrice)}
                        </div>
                        <div className="text-sm font-semibold text-slate-950 md:text-right">{formatBaht(item.amount)}</div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <aside className="space-y-4">
                <PreviewInfoCard
                  icon={<CreditCard className="h-5 w-5" />}
                  title="การชำระเงิน"
                  rows={[
                    ["สถานะ", paymentLabel],
                    ["ยอดที่ชำระ", order.payment ? formatBaht(order.payment.amount) : "-"],
                    ["วันที่ยืนยัน", confirmedAt],
                  ]}
                />

                <PreviewInfoCard
                  icon={<Truck className="h-5 w-5" />}
                  title="การจัดส่ง"
                  rows={[
                    ["สถานะ", shipmentSummary.status],
                    ["ขนส่ง", shipmentSummary.carrier],
                    ["เลขพัสดุ", shipmentSummary.trackingNo],
                  ]}
                />

                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <h2 className="text-sm font-semibold text-emerald-950">สรุปยอด</h2>
                  <div className="mt-4 space-y-2 text-sm">
                    <TotalRow label="ค่าสินค้า" value={formatBaht(order.subtotal)} />
                    <TotalRow label="ค่าจัดส่ง" value={formatBaht(order.shippingFee)} />
                    <TotalRow label="ส่วนลด" value={`-${formatBaht(order.discount)}`} />
                    <TotalRow label="แต้มที่ใช้" value={`-${formatBaht(order.pointUsed)}`} />
                  </div>
                  <div className="mt-4 border-t border-emerald-700 pt-4">
                    <div className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800">ยอดสุทธิ</div>
                    <div className="mt-1 text-right text-3xl font-semibold tracking-tight text-slate-950">
                      {formatBaht(order.grandTotal)}
                    </div>
                  </div>
                </div>
              </aside>
            </section>
          </article>
        </div>
      </section>

      <PrintDocument
        orderNo={order.orderNo}
        orderStatus={orderLabel}
        paymentStatus={paymentLabel}
        issuedAt={issuedAt}
        confirmedAt={confirmedAt}
        itemCount={itemCount}
        customer={{
          name: order.user.name,
          phone: order.user.phone ?? order.shipPhone,
          email: order.user.email ?? "-",
        }}
        shipping={{
          recipient: order.shipRecipient,
          phone: order.shipPhone,
          address: order.shipAddress,
        }}
        paymentAmount={order.payment ? formatBaht(order.payment.amount) : "-"}
        shipmentSummary={shipmentSummary}
        visibleItems={visibleItems}
        hiddenItemsCount={hiddenItems.length}
        hiddenItemTotal={hiddenItemTotal}
        totals={{
          subtotal: formatBaht(order.subtotal),
          shippingFee: formatBaht(order.shippingFee),
          discount: `-${formatBaht(order.discount)}`,
          pointUsed: `-${formatBaht(order.pointUsed)}`,
          grandTotal: formatBaht(order.grandTotal),
        }}
      />
    </main>
  );
}

function PrintDocument({
  orderNo,
  orderStatus,
  paymentStatus,
  issuedAt,
  confirmedAt,
  itemCount,
  customer,
  shipping,
  paymentAmount,
  shipmentSummary,
  visibleItems,
  hiddenItemsCount,
  hiddenItemTotal,
  totals,
}: {
  orderNo: string;
  orderStatus: string;
  paymentStatus: string;
  issuedAt: string;
  confirmedAt: string;
  itemCount: number;
  customer: { name: string; phone: string; email: string };
  shipping: { recipient: string; phone: string; address: string };
  paymentAmount: string;
  shipmentSummary: ShipmentSummary;
  visibleItems: InvoiceLineItem[];
  hiddenItemsCount: number;
  hiddenItemTotal: number;
  totals: {
    subtotal: string;
    shippingFee: string;
    discount: string;
    pointUsed: string;
    grandTotal: string;
  };
}) {
  return (
    <article className="invoice-print-paper">
      <header className="invoice-section border-b-2 border-slate-950 pb-5">
        <div className="flex items-start justify-between gap-8">
          <div>
            <div className="text-xl font-semibold tracking-tight text-slate-950">OHK Shop</div>
            <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              OTOP Commerce Platform
            </div>
            <div className="mt-4 max-w-md text-xs leading-5 text-slate-600">
              ใบสรุปรายการสั่งซื้อสำหรับลูกค้า ใช้ประกอบการรับสินค้าและตรวจสอบยอดชำระเงิน
            </div>
          </div>

          <div className="min-w-[210px] text-right">
            <h1 className="text-3xl font-semibold uppercase tracking-tight text-slate-950">Invoice</h1>
            <div className="mt-2 text-xs text-slate-500">เลขที่เอกสาร</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-950">{orderNo}</div>
          </div>
        </div>
      </header>

      <section className="invoice-section mt-4 grid grid-cols-4 border border-slate-300 text-xs">
        <SummaryCell label="วันที่ออกเอกสาร" value={issuedAt} />
        <SummaryCell label="สถานะคำสั่งซื้อ" value={orderStatus} />
        <SummaryCell label="สถานะชำระเงิน" value={paymentStatus} />
        <SummaryCell label="จำนวนสินค้า" value={`${itemCount.toLocaleString()} ชิ้น`} last />
      </section>

      <section className="invoice-section mt-5 grid grid-cols-2 gap-8">
        <InfoBlock
          title="ข้อมูลลูกค้า"
          rows={[
            ["ชื่อ", customer.name],
            ["โทร", customer.phone],
            ["อีเมล", customer.email],
          ]}
        />
        <InfoBlock
          title="ที่อยู่จัดส่ง"
          rows={[
            ["ผู้รับ", shipping.recipient],
            ["โทร", shipping.phone],
            ["ที่อยู่", shipping.address],
          ]}
        />
      </section>

      <section className="invoice-section mt-4 grid grid-cols-2 gap-8">
        <InfoBlock
          title="การชำระเงิน"
          rows={[
            ["สถานะ", paymentStatus],
            ["ยอดที่ชำระ", paymentAmount],
            ["วันที่ยืนยัน", confirmedAt],
          ]}
        />
        <InfoBlock
          title="การจัดส่ง"
          rows={[
            ["สถานะ", shipmentSummary.status],
            ["ขนส่ง", shipmentSummary.carrier],
            ["เลขพัสดุ", shipmentSummary.trackingNo],
          ]}
        />
      </section>

      <section className="invoice-section mt-5 overflow-hidden border border-slate-300">
        <table className="invoice-table w-full border-collapse text-xs">
          <thead className="bg-slate-950 text-white">
            <tr className="text-left text-[9px] uppercase tracking-[0.12em]">
              <th className="w-[34px] px-3 py-2 text-center font-semibold">#</th>
              <th className="px-3 py-2 font-semibold">รายการสินค้า</th>
              <th className="w-[78px] px-3 py-2 text-right font-semibold">จำนวน</th>
              <th className="w-[96px] px-3 py-2 text-right font-semibold">ราคา/หน่วย</th>
              <th className="w-[108px] px-3 py-2 text-right font-semibold">รวม</th>
            </tr>
          </thead>
          <tbody>
            {visibleItems.map((item, index) => (
              <tr key={item.id} className="border-b border-slate-200 last:border-b-0">
                <td className="px-3 py-2 text-center align-top font-mono text-[10px] text-slate-500">
                  {String(index + 1).padStart(2, "0")}
                </td>
                <td className="px-3 py-2 align-top">
                  <div className="font-semibold text-slate-950">{item.productName}</div>
                  <div className="mt-0.5 text-[10px] text-slate-500">
                    {item.shopName} / SKU {item.variant?.sku ?? item.product.sku ?? "-"}
                    {item.variant?.name ? ` / ${item.variant.name}` : ""}
                  </div>
                </td>
                <td className="px-3 py-2 text-right align-top text-slate-700">
                  {item.quantity.toLocaleString()} {item.product.unit || "ชิ้น"}
                </td>
                <td className="px-3 py-2 text-right align-top text-slate-700">{formatBaht(item.unitPrice)}</td>
                <td className="px-3 py-2 text-right align-top font-semibold text-slate-950">{formatBaht(item.amount)}</td>
              </tr>
            ))}
            {hiddenItemsCount > 0 && (
              <tr className="border-b border-slate-200 bg-slate-50">
                <td className="px-3 py-2 text-center align-top text-slate-500">-</td>
                <td className="px-3 py-2 align-top">
                  <div className="font-semibold text-slate-950">รายการอื่น ๆ {hiddenItemsCount.toLocaleString()} รายการ</div>
                  <div className="mt-0.5 text-[10px] text-slate-500">รวมอยู่ในยอดคำสั่งซื้อนี้แล้ว</div>
                </td>
                <td className="px-3 py-2 text-right align-top text-slate-500">-</td>
                <td className="px-3 py-2 text-right align-top text-slate-500">-</td>
                <td className="px-3 py-2 text-right align-top font-semibold text-slate-950">{formatBaht(hiddenItemTotal)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="invoice-section mt-5 grid grid-cols-[1fr_250px] gap-8">
        <div className="border-t border-slate-300 pt-3 text-xs leading-5 text-slate-600">
          <div className="font-semibold text-slate-950">หมายเหตุ</div>
          <div className="mt-1">
            โปรดตรวจสอบชื่อผู้รับ เบอร์โทร ที่อยู่จัดส่ง และรายการสินค้า หากข้อมูลไม่ถูกต้องกรุณาติดต่อร้านค้าหรือฝ่ายบริการลูกค้า
          </div>
        </div>

        <aside className="space-y-2 text-xs">
          <TotalRow label="ค่าสินค้า" value={totals.subtotal} />
          <TotalRow label="ค่าจัดส่ง" value={totals.shippingFee} />
          <TotalRow label="ส่วนลด" value={totals.discount} />
          <TotalRow label="แต้มที่ใช้" value={totals.pointUsed} />
          <div className="mt-3 border-t-2 border-slate-950 pt-3">
            <div className="flex items-end justify-between gap-4">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">ยอดสุทธิ</span>
              <span className="invoice-total text-3xl font-semibold tracking-tight text-slate-950">
                {totals.grandTotal}
              </span>
            </div>
          </div>
        </aside>
      </section>

      <section className="invoice-section mt-10 grid grid-cols-2 gap-12">
        <Signature label="ผู้ขาย / ผู้จัดส่ง" />
        <Signature label="ผู้รับสินค้า" />
      </section>

      <footer className="invoice-section mt-5 flex items-center justify-between border-t border-slate-200 pt-3 text-[10px] text-slate-500">
        <span>OHK Shop</span>
        <span>หน้า 1 / 1</span>
      </footer>
    </article>
  );
}

function formatShipmentSummary(
  subOrders: Array<{
    shipment: { carrier: string | null; trackingNo: string | null; status: string } | null;
  }>,
): ShipmentSummary {
  const shipments = subOrders.map((subOrder) => subOrder.shipment).filter(Boolean);
  const firstShipment = shipments[0];

  if (!firstShipment) {
    return { status: "ยังไม่มีข้อมูลจัดส่ง", carrier: "-", trackingNo: "-" };
  }

  const hasMultiple = shipments.length > 1;
  return {
    status: `${SHIPMENT_STATUS[firstShipment.status] ?? firstShipment.status}${hasMultiple ? ` และอีก ${shipments.length - 1} รายการ` : ""}`,
    carrier: firstShipment.carrier ?? "-",
    trackingNo: firstShipment.trackingNo ?? "-",
  };
}

function getOrderTone(status: string) {
  if (status === "COMPLETED" || status === "PAID") return "green";
  if (status === "SHIPPED" || status === "PROCESSING") return "blue";
  if (status === "PENDING_PAYMENT") return "amber";
  if (status === "CANCELLED" || status === "REFUNDED") return "red";
  return "slate";
}

function getPaymentTone(status?: string) {
  if (status === "CONFIRMED") return "green";
  if (status === "UNDER_REVIEW") return "blue";
  if (status === "AWAITING_SLIP") return "amber";
  if (status === "REJECTED") return "red";
  return "slate";
}

function StatusPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: string;
}) {
  const toneClass = {
    slate: "border-slate-600 bg-slate-800 text-slate-100",
    green: "border-emerald-400 bg-emerald-500/15 text-emerald-100",
    blue: "border-blue-400 bg-blue-500/15 text-blue-100",
    amber: "border-amber-300 bg-amber-500/15 text-amber-100",
    red: "border-red-400 bg-red-500/15 text-red-100",
  }[tone] ?? "border-slate-600 bg-slate-800 text-slate-100";

  return (
    <div className={`rounded-lg border px-3 py-2 ${toneClass}`}>
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-70">{label}</div>
      <div className="mt-1 text-sm font-semibold">{value}</div>
    </div>
  );
}

function PreviewMetric({
  icon,
  label,
  value,
  strong = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <span className="flex h-7 w-7 items-center justify-center rounded bg-emerald-50 text-emerald-700">
          {icon}
        </span>
        {label}
      </div>
      <div className={strong ? "mt-3 truncate text-xl font-semibold text-slate-950" : "mt-3 truncate text-sm font-semibold text-slate-950"}>
        {value}
      </div>
    </div>
  );
}

function PreviewInfoCard({
  icon,
  title,
  rows,
}: {
  icon: ReactNode;
  title: string;
  rows: Array<[string, string]>;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
        <span className="flex h-8 w-8 items-center justify-center rounded bg-slate-100 text-slate-700">
          {icon}
        </span>
        {title}
      </h2>
      <div className="mt-4 space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[76px_1fr] gap-3">
            <span className="text-slate-500">{label}</span>
            <span className="font-medium leading-6 text-slate-950">{value || "-"}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function SummaryCell({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <div className={last ? "px-3 py-2" : "border-r border-slate-300 px-3 py-2"}>
      <div className="text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</div>
      <div className="mt-1 truncate font-semibold text-slate-950">{value}</div>
    </div>
  );
}

function InfoBlock({ title, rows }: { title: string; rows: Array<[string, string]> }) {
  return (
    <section>
      <h2 className="border-b border-slate-300 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        {title}
      </h2>
      <div className="mt-2 space-y-1.5 text-xs">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[64px_1fr] gap-3">
            <span className="text-slate-500">{label}</span>
            <span className="font-medium leading-5 text-slate-950">{value || "-"}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-slate-600">{label}</span>
      <span className="font-semibold text-slate-950">{value}</span>
    </div>
  );
}

function Signature({ label }: { label: string }) {
  return (
    <div className="pt-7">
      <div className="border-t border-slate-400 pt-2 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
        {label}
      </div>
    </div>
  );
}
