"use client";

import Image from "next/image";
import type { inferRouterOutputs } from "@trpc/server";
import {
  AlertTriangle,
  Banknote,
  Check,
  Clock3,
  Eye,
  ImageIcon,
  ReceiptText,
  Search,
  ShieldCheck,
  WalletCards,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
import { cn, formatBaht } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  AdminConfirmDialog,
  AdminModal,
  AdminPage,
  AdminPanel,
  AdminStatCard,
  AdminToastStack,
  type AdminToast,
  EmptyState,
  inputClass,
  Loading,
  StatusBadge,
} from "@/components/admin-ui";

type PaymentItem = inferRouterOutputs<AppRouter>["admin"]["pendingSlips"][number];
type SlipItem = PaymentItem["slips"][number];
type ConfirmAction =
  | { type: "APPROVE"; payment: PaymentItem }
  | { type: "REJECT"; payment: PaymentItem };

export default function AdminSlipsPage() {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.admin.pendingSlips.useQuery(undefined, {
    staleTime: 30_000,
  });
  const payments = useMemo(() => data ?? [], [data]);
  const [query, setQuery] = useState("");
  const [selectedPayment, setSelectedPayment] = useState<PaymentItem | null>(null);
  const [selectedSlip, setSelectedSlip] = useState<{ payment: PaymentItem; slip: SlipItem } | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [notices, setNotices] = useState<AdminToast[]>([]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return payments;
    return payments.filter((payment) =>
      [
        payment.order.orderNo,
        payment.order.shipRecipient,
        payment.order.shipPhone,
        payment.order.user.name,
        payment.order.user.phone ?? "",
        payment.slips.map((slip) => slip.slipRef ?? "").join(" "),
      ].some((value) => value.toLowerCase().includes(normalized)),
    );
  }, [payments, query]);

  const totalAmount = filtered.reduce((sum, payment) => sum + payment.amount, 0);
  const allSlipCount = payments.reduce((sum, payment) => sum + payment.slips.length, 0);
  const autoVerifiedCount = payments.reduce(
    (sum, payment) => sum + payment.slips.filter((slip) => slip.autoVerified).length,
    0,
  );
  const mismatchCount = payments.filter((payment) =>
    payment.slips.some((slip) => typeof slip.slipAmount === "number" && slip.slipAmount !== payment.amount),
  ).length;

  const showNotice = (notice: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const refresh = () => utils.admin.pendingSlips.invalidate();
  const approveSlip = trpc.admin.confirmSlip.useMutation({
    onSuccess: () => {
      refresh();
      setConfirmAction(null);
      setSelectedPayment(null);
      setSelectedSlip(null);
      showNotice({ tone: "success", title: "ยืนยันสลิปแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "ยืนยันสลิปไม่สำเร็จ", message: error.message }),
  });
  const rejectSlip = trpc.admin.rejectSlip.useMutation({
    onSuccess: () => {
      refresh();
      setConfirmAction(null);
      setSelectedPayment(null);
      setSelectedSlip(null);
      showNotice({ tone: "success", title: "ปฏิเสธสลิปแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "ปฏิเสธสลิปไม่สำเร็จ", message: error.message }),
  });
  const pending = approveSlip.isPending || rejectSlip.isPending;

  function clearFilters() {
    setQuery("");
  }

  function runConfirmAction() {
    if (!confirmAction) return;
    if (confirmAction.type === "APPROVE") {
      approveSlip.mutate({ paymentId: confirmAction.payment.id });
      return;
    }
    rejectSlip.mutate({ paymentId: confirmAction.payment.id });
  }

  return (
    <AdminPage title="ตรวจสลิป" eyebrow="Payment Review">
      <AdminToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard icon={<ReceiptText />} label="รายการรอตรวจ" value={payments.length.toLocaleString()} tone="amber" />
        <AdminStatCard icon={<WalletCards />} label="ยอดตามตัวกรอง" value={formatBaht(totalAmount)} tone="green" />
        <AdminStatCard icon={<ImageIcon />} label="รูปสลิปทั้งหมด" value={allSlipCount.toLocaleString()} tone="blue" />
        <AdminStatCard icon={<ShieldCheck />} label="ตรวจอัตโนมัติผ่าน" value={autoVerifiedCount.toLocaleString()} tone="violet" />
      </div>

      {mismatchCount > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-semibold">พบสลิปที่ยอดจากระบบตรวจไม่ตรงกับยอดชำระ {mismatchCount.toLocaleString()} รายการ</div>
              <div className="mt-1 text-xs leading-5 text-amber-700">ควรเปิดดูภาพสลิปและรายละเอียดก่อนยืนยันรายการเหล่านี้</div>
            </div>
          </div>
        </div>
      )}

      <AdminPanel
        title="ตัวกรอง"
        meta={`${filtered.length.toLocaleString()} จาก ${payments.length.toLocaleString()} รายการ`}
        actions={<Button size="sm" variant="adminOutline" onClick={clearFilters}>ล้างตัวกรอง</Button>}
      >
        <div className="p-4">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาเลขออเดอร์ ผู้รับ เบอร์โทร หรือเลขอ้างอิงสลิป"
              className={`${inputClass} w-full pl-9`}
            />
          </label>
        </div>
      </AdminPanel>

      <AdminPanel title="คิวตรวจสลิป" meta="เปิดดูหลักฐาน เทียบยอด แล้วจึงยืนยันหรือปฏิเสธ">
        {isLoading ? (
          <div className="p-4"><Loading /></div>
        ) : filtered.length === 0 ? (
          <div className="p-4"><EmptyState text="ไม่มีสลิปรอตรวจสอบตามเงื่อนไข" /></div>
        ) : (
          <>
            <div className="grid gap-3 p-4 xl:hidden">
              {filtered.map((payment) => (
                <SlipCard
                  key={payment.id}
                  payment={payment}
                  pending={pending}
                  onView={() => setSelectedPayment(payment)}
                  onViewSlip={(slip) => setSelectedSlip({ payment, slip })}
                  onApprove={() => setConfirmAction({ type: "APPROVE", payment })}
                  onReject={() => setConfirmAction({ type: "REJECT", payment })}
                />
              ))}
            </div>

            <div className="hidden xl:block">
              <table className="w-full table-fixed text-xs">
                <colgroup>
                  <col className="w-[20%]" />
                  <col className="w-[26%]" />
                  <col className="w-[20%]" />
                  <col className="w-[18%]" />
                  <col className="w-[16%]" />
                </colgroup>
                <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                  <tr className="border-b border-slate-100">
                    <th className="px-4 py-3 font-semibold">สลิป</th>
                    <th className="px-4 py-3 font-semibold">คำสั่งซื้อ</th>
                    <th className="px-4 py-3 font-semibold">ยอดชำระ</th>
                    <th className="px-4 py-3 font-semibold">ข้อมูลตรวจ</th>
                    <th className="px-4 py-3 text-right font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((payment) => (
                    <SlipRow
                      key={payment.id}
                      payment={payment}
                      pending={pending}
                      onView={() => setSelectedPayment(payment)}
                      onViewSlip={(slip) => setSelectedSlip({ payment, slip })}
                      onApprove={() => setConfirmAction({ type: "APPROVE", payment })}
                      onReject={() => setConfirmAction({ type: "REJECT", payment })}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </AdminPanel>

      {selectedPayment && (
        <AdminModal title={`ตรวจสลิป ${selectedPayment.order.orderNo}`} onClose={() => !pending && setSelectedPayment(null)} maxWidth="max-w-5xl">
          <PaymentDetail
            payment={selectedPayment}
            pending={pending}
            onViewSlip={(slip) => setSelectedSlip({ payment: selectedPayment, slip })}
            onApprove={() => setConfirmAction({ type: "APPROVE", payment: selectedPayment })}
            onReject={() => setConfirmAction({ type: "REJECT", payment: selectedPayment })}
          />
        </AdminModal>
      )}

      {selectedSlip && (
        <AdminModal title={`ภาพสลิป ${selectedSlip.payment.order.orderNo}`} onClose={() => setSelectedSlip(null)} maxWidth="max-w-3xl">
          <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
            <div className="flex justify-center rounded-lg bg-slate-950/95 p-3">
              <Image
                src={selectedSlip.slip.imageUrl}
                alt={`สลิป ${selectedSlip.payment.order.orderNo}`}
                width={720}
                height={960}
                unoptimized
                className="max-h-[70vh] w-auto rounded-lg object-contain"
              />
            </div>
            <SlipInspector payment={selectedSlip.payment} slip={selectedSlip.slip} />
          </div>
        </AdminModal>
      )}

      {confirmAction && (
        <AdminConfirmDialog
          icon={confirmAction.type === "APPROVE" ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
          title={confirmAction.type === "APPROVE" ? "ยืนยันสลิปนี้?" : "ปฏิเสธสลิปนี้?"}
          description={
            <span>
              รายการ <span className="font-semibold text-slate-950">{confirmAction.payment.order.orderNo}</span> ยอดชำระ <span className="font-semibold text-slate-950">{formatBaht(confirmAction.payment.amount)}</span>
            </span>
          }
          confirmLabel={pending ? "กำลังดำเนินการ..." : confirmAction.type === "APPROVE" ? "ยืนยันสลิป" : "ปฏิเสธสลิป"}
          pending={pending}
          onCancel={() => setConfirmAction(null)}
          onConfirm={runConfirmAction}
        />
      )}
    </AdminPage>
  );
}

function getLatestSlip(payment: PaymentItem) {
  return payment.slips[0];
}

function hasAmountMismatch(payment: PaymentItem) {
  return payment.slips.some((slip) => typeof slip.slipAmount === "number" && slip.slipAmount !== payment.amount);
}

function formatDate(value: Date | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short" }).format(value);
}

function SlipThumbs({
  payment,
  onViewSlip,
}: {
  payment: PaymentItem;
  onViewSlip: (slip: SlipItem) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {payment.slips.slice(0, 4).map((slip) => (
        <button key={slip.id} type="button" onClick={() => onViewSlip(slip)} className="group relative">
          <Image
            src={slip.imageUrl}
            alt={`สลิป ${payment.order.orderNo}`}
            width={74}
            height={96}
            unoptimized
            className="h-24 w-[74px] rounded-lg border border-slate-200 object-cover shadow-sm transition group-hover:border-slate-400"
          />
          {slip.autoVerified && (
            <span className="absolute right-1 top-1 rounded-full bg-emerald-500 p-1 text-white">
              <ShieldCheck className="h-3 w-3" />
            </span>
          )}
        </button>
      ))}
      {payment.slips.length > 4 && (
        <div className="flex h-24 w-[74px] items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs font-semibold text-slate-500">
          +{(payment.slips.length - 4).toLocaleString()}
        </div>
      )}
    </div>
  );
}

function OrderSummary({ payment }: { payment: PaymentItem }) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <div className="truncate font-semibold text-slate-950">{payment.order.orderNo}</div>
        <StatusBadge tone="amber">รอตรวจ</StatusBadge>
        {hasAmountMismatch(payment) && <StatusBadge tone="red">ยอดไม่ตรง</StatusBadge>}
      </div>
      <div className="mt-1 text-xs text-slate-500">
        ผู้รับ: {payment.order.shipRecipient} · {payment.order.shipPhone}
      </div>
      <div className="mt-1 text-xs text-slate-400">
        ลูกค้า: {payment.order.user.name} · {payment.order.user.phone ?? "-"}
      </div>
    </div>
  );
}

function AmountBlock({ payment }: { payment: PaymentItem }) {
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">ยอดที่ต้องตรวจ</div>
      <div className="mt-1 text-lg font-semibold text-slate-950">{formatBaht(payment.amount)}</div>
      <div className="mt-0.5 text-xs text-slate-500">ยอดออเดอร์ {formatBaht(payment.order.grandTotal)}</div>
    </div>
  );
}

function SlipMeta({ payment }: { payment: PaymentItem }) {
  const latest = getLatestSlip(payment);
  return (
    <div className="grid gap-1 text-xs text-slate-600">
      <MetaLine icon={<Clock3 />} label="อัปโหลดล่าสุด" value={formatDate(latest?.createdAt ?? null)} />
      <MetaLine icon={<Banknote />} label="ยอดบนสลิป" value={latest?.slipAmount ? formatBaht(latest.slipAmount) : "-"} />
      <MetaLine icon={<ReceiptText />} label="อ้างอิง" value={latest?.slipRef ?? "-"} />
    </div>
  );
}

function MetaLine({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="shrink-0 text-slate-400 [&_svg]:h-3.5 [&_svg]:w-3.5">{icon}</span>
      <span className="shrink-0 text-slate-400">{label}</span>
      <span className="min-w-0 truncate font-semibold text-slate-800">{value}</span>
    </div>
  );
}

function SlipActions({
  pending,
  onView,
  onApprove,
  onReject,
}: {
  pending: boolean;
  onView: () => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button size="sm" variant="adminOutline" onClick={onView}>
        <Eye className="h-4 w-4" /> ตรวจ
      </Button>
      <Button size="sm" variant="admin" disabled={pending} onClick={onApprove}>
        <Check className="h-4 w-4" /> ยืนยัน
      </Button>
      <Button size="sm" variant="adminDanger" disabled={pending} onClick={onReject}>
        <X className="h-4 w-4" /> ปฏิเสธ
      </Button>
    </div>
  );
}

function SlipRow({
  payment,
  pending,
  onView,
  onViewSlip,
  onApprove,
  onReject,
}: {
  payment: PaymentItem;
  pending: boolean;
  onView: () => void;
  onViewSlip: (slip: SlipItem) => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <tr className={cn("transition hover:bg-slate-50", hasAmountMismatch(payment) && "bg-amber-50/40")}>
      <td className="px-4 py-4 align-middle">
        <SlipThumbs payment={payment} onViewSlip={onViewSlip} />
      </td>
      <td className="px-4 py-4 align-middle">
        <OrderSummary payment={payment} />
      </td>
      <td className="px-4 py-4 align-middle">
        <AmountBlock payment={payment} />
      </td>
      <td className="px-4 py-4 align-middle">
        <SlipMeta payment={payment} />
      </td>
      <td className="px-4 py-4 align-middle">
        <SlipActions pending={pending} onView={onView} onApprove={onApprove} onReject={onReject} />
      </td>
    </tr>
  );
}

function SlipCard({
  payment,
  pending,
  onView,
  onViewSlip,
  onApprove,
  onReject,
}: {
  payment: PaymentItem;
  pending: boolean;
  onView: () => void;
  onViewSlip: (slip: SlipItem) => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <article className={cn("rounded-lg border border-slate-200 bg-white p-4 shadow-sm", hasAmountMismatch(payment) && "border-amber-200 bg-amber-50/40")}>
      <div className="flex items-start justify-between gap-3">
        <OrderSummary payment={payment} />
        <div className="shrink-0 text-right">
          <div className="text-xs text-slate-400">ยอดชำระ</div>
          <div className="font-semibold text-slate-950">{formatBaht(payment.amount)}</div>
        </div>
      </div>
      <div className="mt-4">
        <SlipThumbs payment={payment} onViewSlip={onViewSlip} />
      </div>
      <div className="mt-4 rounded-lg bg-slate-50 p-3">
        <SlipMeta payment={payment} />
      </div>
      <div className="mt-4">
        <SlipActions pending={pending} onView={onView} onApprove={onApprove} onReject={onReject} />
      </div>
    </article>
  );
}

function PaymentDetail({
  payment,
  pending,
  onViewSlip,
  onApprove,
  onReject,
}: {
  payment: PaymentItem;
  pending: boolean;
  onViewSlip: (slip: SlipItem) => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {payment.slips.map((slip) => (
            <button key={slip.id} type="button" onClick={() => onViewSlip(slip)} className="group text-left">
              <Image
                src={slip.imageUrl}
                alt={`สลิป ${payment.order.orderNo}`}
                width={180}
                height={240}
                unoptimized
                className="aspect-[3/4] w-full rounded-lg border border-slate-200 object-cover shadow-sm transition group-hover:border-slate-400"
              />
              <div className="mt-2 text-xs text-slate-500">{formatDate(slip.createdAt)}</div>
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <DetailBox title="คำสั่งซื้อ">
          <OrderSummary payment={payment} />
        </DetailBox>
        <DetailBox title="ยอดเงิน">
          <div className="space-y-2 text-sm">
            <TotalLine label="ยอดชำระ" value={formatBaht(payment.amount)} strong />
            <TotalLine label="ยอดออเดอร์" value={formatBaht(payment.order.grandTotal)} />
            <TotalLine label="จำนวนสลิป" value={`${payment.slips.length.toLocaleString()} รูป`} />
          </div>
        </DetailBox>
        <DetailBox title="ข้อมูลสลิปล่าสุด">
          <SlipMeta payment={payment} />
        </DetailBox>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row lg:flex-col">
          <Button variant="admin" disabled={pending} onClick={onApprove}>
            <Check className="h-4 w-4" /> ยืนยันสลิป
          </Button>
          <Button variant="adminDanger" disabled={pending} onClick={onReject}>
            <X className="h-4 w-4" /> ปฏิเสธสลิป
          </Button>
        </div>
      </div>
    </div>
  );
}

function SlipInspector({ payment, slip }: { payment: PaymentItem; slip: SlipItem }) {
  const mismatch = typeof slip.slipAmount === "number" && slip.slipAmount !== payment.amount;
  return (
    <div className="space-y-3">
      <DetailBox title="ผลตรวจสลิป">
        <div className="space-y-2 text-sm">
          <TotalLine label="ยอดที่ต้องชำระ" value={formatBaht(payment.amount)} strong />
          <TotalLine label="ยอดบนสลิป" value={slip.slipAmount ? formatBaht(slip.slipAmount) : "-"} />
          <TotalLine label="เลขอ้างอิง" value={slip.slipRef ?? "-"} />
          <TotalLine label="วันที่บนสลิป" value={formatDate(slip.slipDate)} />
          <TotalLine label="อัปโหลดเมื่อ" value={formatDate(slip.createdAt)} />
        </div>
      </DetailBox>
      <div className={cn("rounded-lg border p-3 text-sm", mismatch ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700")}>
        {mismatch ? "ยอดบนสลิปไม่ตรงกับยอดชำระ กรุณาตรวจภาพก่อนยืนยัน" : "ไม่พบความต่างของยอดจากข้อมูลที่ระบบอ่านได้"}
      </div>
    </div>
  );
}

function DetailBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-3">
      <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function TotalLine({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className={strong ? "font-semibold text-slate-950" : "font-medium text-slate-800"}>{value}</span>
    </div>
  );
}
