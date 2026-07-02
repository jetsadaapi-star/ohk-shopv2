"use client";

import type { inferRouterOutputs } from "@trpc/server";
import {
  Banknote,
  Check,
  Download,
  FileText,
  Loader2,
  RotateCcw,
  Search,
  Store,
  Upload,
  WalletCards,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { trpc } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { formatBaht } from "@/lib/utils";
import type { AppRouter } from "@/server/routers/_app";
import {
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

type WithdrawalItem = inferRouterOutputs<AppRouter>["admin"]["withdrawals"]["items"][number];
type WithdrawalStatusFilter = "ALL" | "REQUESTED" | "APPROVED" | "PAID" | "REJECTED";

const STATUS_OPTIONS: Array<{ value: WithdrawalStatusFilter; label: string }> = [
  { value: "ALL", label: "ทุกสถานะ" },
  { value: "REQUESTED", label: "รอดำเนินการ" },
  { value: "APPROVED", label: "อนุมัติแล้ว" },
  { value: "PAID", label: "โอนแล้ว" },
  { value: "REJECTED", label: "ปฏิเสธ" },
];

const STATUS_META = {
  REQUESTED: { label: "รอดำเนินการ", tone: "amber" },
  APPROVED: { label: "อนุมัติแล้ว", tone: "blue" },
  PAID: { label: "โอนแล้ว", tone: "green" },
  REJECTED: { label: "ปฏิเสธ", tone: "red" },
} as const;

const LIMIT_OPTIONS = [100, 300, 500, 1000];

export default function AdminWithdrawalsPage() {
  const utils = trpc.useUtils();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<WithdrawalStatusFilter>("ALL");
  const [requestedFrom, setRequestedFrom] = useState("");
  const [requestedTo, setRequestedTo] = useState("");
  const [processedFrom, setProcessedFrom] = useState("");
  const [processedTo, setProcessedTo] = useState("");
  const [limit, setLimit] = useState(300);
  const [notices, setNotices] = useState<AdminToast[]>([]);
  const [paidTarget, setPaidTarget] = useState<WithdrawalItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<WithdrawalItem | null>(null);
  const [paidForm, setPaidForm] = useState({ proofUrl: "", note: "" });
  const [rejectNote, setRejectNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const filterInput = useMemo(
    () => ({
      search: query.trim() || undefined,
      status,
      requestedFrom: requestedFrom || undefined,
      requestedTo: requestedTo ? nextDate(requestedTo) : undefined,
      processedFrom: processedFrom || undefined,
      processedTo: processedTo ? nextDate(processedTo) : undefined,
      limit,
    }),
    [limit, processedFrom, processedTo, query, requestedFrom, requestedTo, status],
  );

  const { data, isLoading } = trpc.admin.withdrawals.useQuery(filterInput, {
    staleTime: 30_000,
  });
  const withdrawals = data?.items ?? [];
  const countByStatus = data?.countByStatus ?? {
    REQUESTED: 0,
    APPROVED: 0,
    PAID: 0,
    REJECTED: 0,
  };
  const pendingCount = countByStatus.REQUESTED + countByStatus.APPROVED;
  const shopCount = new Set(withdrawals.map((withdrawal) => withdrawal.shop.name)).size;

  const showNotice = (notice: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const refresh = () => utils.admin.withdrawals.invalidate();
  const markPaid = trpc.admin.markWithdrawalPaid.useMutation({
    onSuccess: () => {
      refresh();
      setPaidTarget(null);
      setPaidForm({ proofUrl: "", note: "" });
      showNotice({ tone: "success", title: "บันทึกว่าโอนแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "บันทึกไม่สำเร็จ", message: error.message }),
  });
  const reject = trpc.admin.rejectWithdrawal.useMutation({
    onSuccess: () => {
      refresh();
      setRejectTarget(null);
      setRejectNote("");
      showNotice({ tone: "success", title: "ปฏิเสธคำขอถอนแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "ปฏิเสธไม่สำเร็จ", message: error.message }),
  });

  async function uploadProof(file: File) {
    setUploadError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "อัปโหลดไม่สำเร็จ");
      setPaidForm((prev) => ({ ...prev, proofUrl: json.url }));
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "อัปโหลดไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  }

  function clearFilters() {
    setQuery("");
    setStatus("ALL");
    setRequestedFrom("");
    setRequestedTo("");
    setProcessedFrom("");
    setProcessedTo("");
    setLimit(300);
  }

  function exportCsv() {
    const rows = [
      [
        "id",
        "shop",
        "status",
        "amount",
        "bank_name",
        "bank_account",
        "bank_account_name",
        "requested_at",
        "processed_at",
        "proof_url",
        "note",
      ],
      ...withdrawals.map((withdrawal) => [
        withdrawal.id,
        withdrawal.shop.name,
        STATUS_META[withdrawal.status].label,
        String(withdrawal.amount / 100),
        withdrawal.bankName,
        withdrawal.bankAccount,
        withdrawal.bankAccName,
        withdrawal.requestedAt.toISOString(),
        withdrawal.processedAt?.toISOString() ?? "",
        withdrawal.proofUrl ?? "",
        withdrawal.note ?? "",
      ]),
    ];
    downloadCsv(`withdrawals-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  }

  return (
    <AdminPage
      title="คำขอถอนเงิน"
      eyebrow="Payout Operations"
      actions={
        <Button variant="adminOutline" onClick={exportCsv} disabled={withdrawals.length === 0}>
          <Download className="h-4 w-4" />
          ส่งออก CSV
        </Button>
      }
    >
      <AdminToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard icon={<WalletCards />} label="รอดำเนินการ" value={pendingCount.toLocaleString()} tone="amber" active={status === "REQUESTED" || status === "APPROVED"} onClick={() => setStatus("REQUESTED")} />
        <AdminStatCard icon={<Banknote />} label="ยอดตามตัวกรอง" value={formatBaht(data?.totalAmount ?? 0)} tone="green" />
        <AdminStatCard icon={<Check />} label="โอนแล้ว" value={countByStatus.PAID.toLocaleString()} tone="blue" active={status === "PAID"} onClick={() => setStatus("PAID")} />
        <AdminStatCard icon={<Store />} label="ร้านในผลลัพธ์" value={shopCount.toLocaleString()} tone="violet" />
      </div>

      <AdminPanel
        title="ตัวกรอง"
        meta={`แสดง ${withdrawals.length.toLocaleString()} จาก ${data?.totalItems?.toLocaleString() ?? "0"} รายการ`}
        actions={
          <Button size="sm" variant="adminOutline" onClick={clearFilters}>
            <RotateCcw className="h-4 w-4" />
            ล้างตัวกรอง
          </Button>
        }
      >
        <div className="grid gap-3 p-4 lg:grid-cols-[minmax(220px,1.4fr)_180px_160px_160px_160px_160px_130px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาร้าน ธนาคาร เลขบัญชี ชื่อบัญชี หรือหมายเหตุ"
              className={`${inputClass} w-full pl-9`}
            />
          </label>
          <select value={status} onChange={(event) => setStatus(event.target.value as WithdrawalStatusFilter)} className={`${inputClass} w-full`}>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <input type="date" value={requestedFrom} onChange={(event) => setRequestedFrom(event.target.value)} className={`${inputClass} w-full`} title="วันที่ขอถอนเริ่มต้น" />
          <input type="date" value={requestedTo} onChange={(event) => setRequestedTo(event.target.value)} className={`${inputClass} w-full`} title="วันที่ขอถอนสิ้นสุด" />
          <input type="date" value={processedFrom} onChange={(event) => setProcessedFrom(event.target.value)} className={`${inputClass} w-full`} title="วันที่ดำเนินการเริ่มต้น" />
          <input type="date" value={processedTo} onChange={(event) => setProcessedTo(event.target.value)} className={`${inputClass} w-full`} title="วันที่ดำเนินการสิ้นสุด" />
          <select value={limit} onChange={(event) => setLimit(Number(event.target.value))} className={`${inputClass} w-full`}>
            {LIMIT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} รายการ
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-500 sm:grid-cols-2 lg:grid-cols-4">
          <span>วันที่ขอถอน: {requestedFrom || "-"} ถึง {requestedTo || "-"}</span>
          <span>วันที่ดำเนินการ: {processedFrom || "-"} ถึง {processedTo || "-"}</span>
          <span>รอดำเนินการ {countByStatus.REQUESTED.toLocaleString()} / อนุมัติ {countByStatus.APPROVED.toLocaleString()}</span>
          <span>ปฏิเสธ {countByStatus.REJECTED.toLocaleString()} รายการ</span>
        </div>
      </AdminPanel>

      <AdminPanel title="รายการถอนเงิน" meta="ตรวจสอบ ยืนยันโอน ดูประวัติ และส่งออกข้อมูลตามตัวกรอง">
        {isLoading ? (
          <div className="p-4"><Loading /></div>
        ) : withdrawals.length === 0 ? (
          <div className="p-4"><EmptyState text="ไม่มีคำขอถอนเงินตามเงื่อนไข" /></div>
        ) : (
          <div className="divide-y divide-slate-100">
            {withdrawals.map((withdrawal) => (
              <WithdrawalRow
                key={withdrawal.id}
                withdrawal={withdrawal}
                markPending={markPaid.isPending}
                rejectPending={reject.isPending}
                onOpenPaid={() => {
                  setUploadError("");
                  setPaidForm({ proofUrl: withdrawal.proofUrl ?? "", note: withdrawal.note ?? "" });
                  setPaidTarget(withdrawal);
                }}
                onOpenReject={() => {
                  setRejectNote(withdrawal.note ?? "");
                  setRejectTarget(withdrawal);
                }}
              />
            ))}
          </div>
        )}
      </AdminPanel>

      {paidTarget && (
        <AdminModal title="ยืนยันการโอนเงิน" onClose={() => !markPaid.isPending && setPaidTarget(null)} maxWidth="max-w-xl">
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-700">ยอดโอน</div>
              <div className="mt-1 text-2xl font-semibold text-emerald-900">{formatBaht(paidTarget.amount)}</div>
              <div className="mt-2 text-xs leading-5 text-emerald-800">
                {paidTarget.shop.name} · {paidTarget.bankName} · {paidTarget.bankAccount} · {paidTarget.bankAccName}
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600">หลักฐานการโอน</span>
              <div className="mt-1 flex flex-col gap-2 sm:flex-row">
                <input
                  value={paidForm.proofUrl}
                  onChange={(event) => setPaidForm((prev) => ({ ...prev, proofUrl: event.target.value }))}
                  placeholder="/uploads/transfer-proof.jpg"
                  className={`${inputClass} min-w-0 flex-1`}
                />
                <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  อัปโหลด
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="sr-only"
                    disabled={uploading}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void uploadProof(file);
                    }}
                  />
                </label>
              </div>
              {uploadError && <div className="mt-2 text-xs font-semibold text-red-600">{uploadError}</div>}
              {paidForm.proofUrl && (
                <a href={paidForm.proofUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900">
                  <FileText className="h-4 w-4" /> เปิดหลักฐาน
                </a>
              )}
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600">หมายเหตุ</span>
              <textarea
                value={paidForm.note}
                onChange={(event) => setPaidForm((prev) => ({ ...prev, note: event.target.value }))}
                rows={3}
                placeholder="เช่น โอนผ่านธนาคาร เวลา 14:32 น."
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
              />
            </label>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <Button variant="adminOutline" disabled={markPaid.isPending} onClick={() => setPaidTarget(null)}>
                ยกเลิก
              </Button>
              <Button
                variant="admin"
                disabled={markPaid.isPending || uploading || !paidForm.proofUrl.trim()}
                onClick={() =>
                  markPaid.mutate({
                    withdrawalId: paidTarget.id,
                    proofUrl: paidForm.proofUrl.trim(),
                    note: paidForm.note.trim() || undefined,
                  })
                }
              >
                {markPaid.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                ยืนยันว่าโอนแล้ว
              </Button>
            </div>
          </div>
        </AdminModal>
      )}

      {rejectTarget && (
        <AdminModal title="ปฏิเสธคำขอถอนเงิน" onClose={() => !reject.isPending && setRejectTarget(null)} maxWidth="max-w-lg">
          <div className="space-y-4">
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              คำขอถอน {formatBaht(rejectTarget.amount)} ของร้าน {rejectTarget.shop.name} จะถูกปฏิเสธ และยอดเงินจะคืนเข้ากระเป๋าร้าน
            </div>
            <label className="block">
              <span className="text-xs font-semibold text-slate-600">เหตุผล</span>
              <textarea
                value={rejectNote}
                onChange={(event) => setRejectNote(event.target.value)}
                rows={4}
                placeholder="ระบุเหตุผลเพื่อแจ้งร้านค้าและเก็บในประวัติ"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
              />
            </label>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <Button variant="adminOutline" disabled={reject.isPending} onClick={() => setRejectTarget(null)}>
                ยกเลิก
              </Button>
              <Button
                variant="adminDanger"
                disabled={reject.isPending || !rejectNote.trim()}
                onClick={() => reject.mutate({ withdrawalId: rejectTarget.id, note: rejectNote.trim() })}
              >
                {reject.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                ปฏิเสธคำขอ
              </Button>
            </div>
          </div>
        </AdminModal>
      )}
    </AdminPage>
  );
}

function WithdrawalRow({
  withdrawal,
  markPending,
  rejectPending,
  onOpenPaid,
  onOpenReject,
}: {
  withdrawal: WithdrawalItem;
  markPending: boolean;
  rejectPending: boolean;
  onOpenPaid: () => void;
  onOpenReject: () => void;
}) {
  const meta = STATUS_META[withdrawal.status];
  const actionable = withdrawal.status === "REQUESTED" || withdrawal.status === "APPROVED";

  return (
    <div className="grid gap-3 px-4 py-4 xl:grid-cols-[44px_minmax(0,1.2fr)_minmax(0,1.1fr)_150px_170px_190px] xl:items-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-slate-200">
        <Banknote className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="break-words font-semibold text-slate-950">{withdrawal.shop.name}</div>
          <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
        </div>
        <div className="mt-1 text-xs leading-5 text-slate-500">
          ขอถอน {formatDate(withdrawal.requestedAt)}
        </div>
      </div>
      <div className="min-w-0 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600 xl:bg-transparent xl:p-0">
        <div className="font-semibold text-slate-900">{withdrawal.bankName}</div>
        <div className="break-words">{withdrawal.bankAccount}</div>
        <div className="break-words">{withdrawal.bankAccName}</div>
      </div>
      <div className="text-base font-semibold text-slate-950 xl:text-right">
        {formatBaht(withdrawal.amount)}
      </div>
      <div className="text-xs leading-5 text-slate-500">
        <div>{withdrawal.processedAt ? `ดำเนินการ ${formatDate(withdrawal.processedAt)}` : "ยังไม่ดำเนินการ"}</div>
        {withdrawal.proofUrl && (
          <a href={withdrawal.proofUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-900">
            <FileText className="h-4 w-4" /> หลักฐาน
          </a>
        )}
        {withdrawal.note && <div className="line-clamp-2 text-slate-400">{withdrawal.note}</div>}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row xl:justify-end">
        {actionable ? (
          <>
            <Button size="sm" variant="admin" disabled={markPending} onClick={onOpenPaid}>
              <Check className="h-4 w-4" /> โอนแล้ว
            </Button>
            <Button size="sm" variant="adminDanger" disabled={rejectPending} onClick={onOpenReject}>
              <X className="h-4 w-4" /> ปฏิเสธ
            </Button>
          </>
        ) : (
          <span className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-500">
            ปิดรายการแล้ว
          </span>
        )}
      </div>
    </div>
  );
}

function nextDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return date;
}

function formatDate(value: Date) {
  return value.toLocaleDateString("th-TH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}
