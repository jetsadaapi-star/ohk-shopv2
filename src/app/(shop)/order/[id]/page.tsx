import { notFound, redirect } from "next/navigation";
import Image from "next/image";
import { CheckCircle2, Clock, PackageCheck, QrCode, ReceiptText, Truck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { auth } from "@/server/auth";
import { createPromptPayQr } from "@/lib/promptpay";
import { Card } from "@/components/ui/card";
import { SlipUpload } from "@/components/slip-upload";
import { CancelUnpaidOrderButton } from "@/components/cancel-unpaid-order-button";
import { ConfirmReceivedButton } from "@/components/confirm-received-button";
import { formatBaht } from "@/lib/utils";

export const dynamic = "force-dynamic";

const ORDER_STATUS: Record<string, string> = {
  PENDING_PAYMENT: "รอชำระเงิน",
  PAID: "ชำระเงินแล้ว",
  PROCESSING: "ร้านกำลังจัดเตรียม",
  SHIPPED: "จัดส่งแล้ว",
  COMPLETED: "สำเร็จ",
  CANCELLED: "ยกเลิก",
  REFUNDED: "คืนเงินแล้ว",
};

const PAYMENT_STATUS: Record<string, string> = {
  AWAITING_SLIP: "รออัปโหลดสลิป",
  UNDER_REVIEW: "รอแอดมินตรวจสอบ",
  CONFIRMED: "ยืนยันแล้ว",
  REJECTED: "ถูกปฏิเสธ",
};

const SHIPMENT_STATUS: Record<string, string> = {
  PREPARING: "ร้านกำลังเตรียมพัสดุ",
  PICKED_UP: "ขนส่งรับพัสดุแล้ว",
  IN_TRANSIT: "ระหว่างจัดส่ง",
  DELIVERED: "จัดส่งสำเร็จ",
  FAILED: "จัดส่งไม่สำเร็จ",
};

export default async function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      subOrders: {
        include: {
          items: true,
          shipment: true,
          shop: { select: { name: true } },
        },
      },
      payment: { include: { slips: { orderBy: { createdAt: "desc" } } } },
    },
  });
  if (!order || order.userId !== session.user.id) notFound();

  const payment = order.payment;
  const needPay = payment && payment.status !== "CONFIRMED" &&
    payment.status !== "REJECTED";
  const canCancel = order.status === "PENDING_PAYMENT" && payment?.status !== "CONFIRMED";
  const qr = needPay ? await createPromptPayQr(payment.amount) : null;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="rounded-lg bg-neutral-950 p-5 text-white shadow-sm">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
          Order Detail
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-black">คำสั่งซื้อ {order.orderNo}</h1>
            <p className="mt-1 text-sm text-white/70">
              ตรวจสอบรายการสินค้าและสถานะชำระเงิน
            </p>
          </div>
          <span className="w-fit rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
            {ORDER_STATUS[order.status]}
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {order.subOrders.map((sub) => (
            <Card key={sub.id} className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-neutral-100 bg-orange-50 px-4 py-3 text-sm font-black text-neutral-900">
                <PackageCheck className="h-4 w-4 text-orange-600" />
                {sub.shop.name}
              </div>
              <ul className="divide-y divide-neutral-100 text-sm">
                {sub.items.map((it) => (
                  <li key={it.id} className="flex justify-between gap-3 px-4 py-3">
                    <span className="font-semibold text-neutral-800">
                      {it.productName} × {it.quantity}
                    </span>
                    <span className="font-black text-neutral-950">
                      {formatBaht(it.unitPrice * it.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              {sub.shipment && (
                <div className="border-t border-neutral-100 bg-neutral-50 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-teal-700 ring-1 ring-neutral-200">
                      <Truck className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-black text-neutral-950">
                        {SHIPMENT_STATUS[sub.shipment.status] ?? sub.shipment.status}
                      </div>
                      <div className="mt-1 text-xs leading-5 text-neutral-500">
                        {sub.shipment.carrier ?? "ขนส่ง"} · {sub.shipment.trackingNo ?? "ยังไม่มีเลขพัสดุ"}
                      </div>
                    </div>
                  </div>
                  {sub.status === "SHIPPED" && sub.shipment.status !== "DELIVERED" && (
                    <div className="mt-3">
                      <ConfirmReceivedButton subOrderId={sub.id} />
                    </div>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>

        <div className="space-y-4">
          <Card className="p-5 text-sm">
            <div className="mb-4 flex items-center gap-2 font-black text-neutral-950">
              <ReceiptText className="h-5 w-5 text-teal-600" />
              สรุปคำสั่งซื้อ
            </div>
            <Row label="ราคาสินค้า" value={formatBaht(order.subtotal)} />
            <Row label="ค่าจัดส่ง" value={formatBaht(order.shippingFee)} />
            {order.discount > 0 && <Row label="ส่วนลด" value={`-${formatBaht(order.discount)}`} tone="green" />}
            {order.pointUsed > 0 && <Row label="ใช้แต้ม" value={`${order.pointUsed.toLocaleString()} แต้ม`} tone="green" />}
            <div className="mt-3 flex justify-between border-t border-neutral-100 pt-3">
              <span className="font-black text-neutral-950">ยอดชำระทั้งสิ้น</span>
              <span className="text-2xl font-black text-orange-600">
                {formatBaht(order.grandTotal)}
              </span>
            </div>
          </Card>

          {payment && (
            <Card className="space-y-4 p-5">
              <div className="flex items-start gap-2 font-black text-neutral-950">
                <QrCode className="h-5 w-5 text-orange-600" />
                <div className="min-w-0 flex-1">
                  <div>ชำระเงินผ่าน QR PromptPay</div>
                  <div className="mt-0.5 text-xs font-semibold text-neutral-500">
                    {PAYMENT_STATUS[payment.status]}
                  </div>
                </div>
              </div>

              {payment.status === "CONFIRMED" ? (
                <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                  ยืนยันการชำระเงินเรียบร้อยแล้ว
                </div>
              ) : payment.status === "UNDER_REVIEW" ? (
                <div className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-700">
                  <Clock className="h-5 w-5" />
                  ส่งสลิปแล้ว รอแอดมินตรวจสอบและยืนยัน
                </div>
              ) : (
                <>
                  {qr && (
                    <div className="flex flex-col items-center gap-3 rounded-lg bg-neutral-50 p-4">
                      <Image
                        src={qr.dataUrl}
                        alt="QR PromptPay"
                        width={240}
                        height={240}
                        unoptimized
                      />
                      <p className="text-center text-xs leading-5 text-neutral-500">
                        บัญชีกลางระบบ โอน {formatBaht(payment.amount)} แล้วอัปโหลดสลิป
                      </p>
                    </div>
                  )}
                  <SlipUpload paymentId={payment.id} />
                </>
              )}
              {canCancel && <CancelUnpaidOrderButton orderId={order.id} />}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "green";
}) {
  return (
    <div className="flex justify-between text-neutral-600">
      <span>{label}</span>
      <span className={tone === "green" ? "font-semibold text-emerald-700" : undefined}>{value}</span>
    </div>
  );
}
