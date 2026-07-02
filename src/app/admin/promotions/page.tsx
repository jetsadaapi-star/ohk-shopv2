"use client";

import type { inferRouterOutputs } from "@trpc/server";
import { CheckCircle2, Edit3, Gift, Plus, Search, Tag, TicketPercent, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
import { Button } from "@/components/ui/button";
import { formatBaht } from "@/lib/utils";
import {
  AdminConfirmDialog,
  AdminModal,
  AdminPage,
  AdminPanel,
  AdminStatCard,
  AdminToastStack,
  type AdminToast,
  EmptyState,
  Field,
  inputClass,
  Loading,
  StatusBadge,
} from "@/components/admin-ui";

type CouponRow = inferRouterOutputs<AppRouter>["admin"]["coupons"][number];

const TYPE_LABEL: Record<string, string> = {
  PERCENT: "ส่วนลด %",
  FIXED: "ส่วนลดบาท",
  FREE_SHIPPING: "ส่งฟรี",
};

const today = new Date().toISOString().slice(0, 10);

export default function AdminPromotionsPage() {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.admin.coupons.useQuery(undefined, {
    staleTime: 30_000,
  });
  const coupons = useMemo(() => data ?? [], [data]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<CouponRow | null>(null);
  const [notices, setNotices] = useState<AdminToast[]>([]);
  const [form, setForm] = useState<{
    id?: string;
    code: string;
    type: "PERCENT" | "FIXED" | "FREE_SHIPPING";
    value: string;
    minSpend: string;
    endsAt: string;
    isActive: boolean;
  }>({
    code: "",
    type: "PERCENT" as "PERCENT" | "FIXED" | "FREE_SHIPPING",
    value: "",
    minSpend: "",
    endsAt: today,
    isActive: true,
  });

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return coupons.filter((coupon) => {
      const matchesQuery =
        !normalized ||
        coupon.code.toLowerCase().includes(normalized) ||
        TYPE_LABEL[coupon.type].toLowerCase().includes(normalized);
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && coupon.isActive) ||
        (statusFilter === "INACTIVE" && !coupon.isActive);
      return matchesQuery && matchesStatus;
    });
  }, [coupons, query, statusFilter]);

  const stats = useMemo(() => {
    const active = coupons.filter((coupon) => coupon.isActive).length;
    const used = coupons.reduce((sum, coupon) => sum + coupon.usedCount, 0);
    const freeShipping = coupons.filter((coupon) => coupon.type === "FREE_SHIPPING").length;
    return { total: coupons.length, active, used, freeShipping };
  }, [coupons]);

  const showNotice = (notice: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const refresh = () => utils.admin.coupons.invalidate();
  const create = trpc.admin.createCoupon.useMutation({
    onSuccess: () => {
      refresh();
      setForm((prev) => ({ ...prev, id: undefined, code: "", value: "", minSpend: "", isActive: true }));
      setModalOpen(false);
      showNotice({ tone: "success", title: "สร้างคูปองแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "สร้างคูปองไม่สำเร็จ", message: error.message }),
  });
  const update = trpc.admin.updateCoupon.useMutation({
    onSuccess: () => {
      refresh();
      setForm((prev) => ({ ...prev, id: undefined, code: "", value: "", minSpend: "", isActive: true }));
      setModalOpen(false);
      showNotice({ tone: "success", title: "บันทึกคูปองแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "บันทึกคูปองไม่สำเร็จ", message: error.message }),
  });
  const deleteCoupon = trpc.admin.deleteCoupon.useMutation({
    onSuccess: () => {
      refresh();
      setConfirmDelete(null);
      showNotice({ tone: "success", title: "ลบคูปองแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "ลบคูปองไม่สำเร็จ", message: error.message }),
  });
  const toggle = trpc.admin.toggleCoupon.useMutation({
    onSuccess: () => {
      refresh();
      showNotice({ tone: "success", title: "อัปเดตสถานะคูปองแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "อัปเดตสถานะไม่สำเร็จ", message: error.message }),
  });

  const value = Number(form.value);
  const minSpend = Number(form.minSpend || 0);
  const canCreate =
    form.code.trim().length >= 3 &&
    Number.isFinite(value) &&
    value > 0 &&
    Number.isFinite(minSpend) &&
    minSpend >= 0 &&
    Boolean(form.endsAt) &&
    !create.isPending &&
    !update.isPending;

  function resetForm() {
    setForm({
      code: "",
      type: "PERCENT",
      value: "",
      minSpend: "",
      endsAt: today,
      isActive: true,
    });
  }

  function openCreate() {
    resetForm();
    setModalOpen(true);
  }

  function openEdit(coupon: CouponRow) {
    setForm({
      id: coupon.id,
      code: coupon.code,
      type: coupon.type,
      value: coupon.type === "FIXED" ? String(coupon.value / 100) : String(coupon.value),
      minSpend: coupon.minSpend ? String(coupon.minSpend / 100) : "",
      endsAt: toDateInput(coupon.endsAt),
      isActive: coupon.isActive,
    });
    setModalOpen(true);
  }

  function submit() {
    const payload = {
      code: form.code.trim().toUpperCase(),
      type: form.type,
      value: form.type === "FIXED" ? Math.round(value * 100) : value,
      minSpend: Math.round(minSpend * 100),
      endsAt: new Date(form.endsAt),
      isActive: form.isActive,
    };
    if (form.id) {
      update.mutate({ id: form.id, ...payload });
    } else {
      create.mutate({
        code: payload.code,
        type: payload.type,
        value: payload.value,
        minSpend: payload.minSpend,
        startsAt: new Date(),
        endsAt: payload.endsAt,
      });
    }
  }

  function couponValue(coupon: { type: string; value: number }) {
    if (coupon.type === "FIXED") return formatBaht(coupon.value);
    if (coupon.type === "PERCENT") return `${coupon.value}%`;
    return "-";
  }

  return (
    <AdminPage
      title="คูปองและโปรโมชั่น"
      eyebrow="Promotions"
      actions={
        <Button variant="admin" onClick={openCreate}>
          <Plus className="h-4 w-4" /> สร้างคูปอง
        </Button>
      }
    >
      <AdminToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <div className="grid gap-3 md:grid-cols-4">
        <AdminStatCard icon={<TicketPercent />} label="คูปองทั้งหมด" value={stats.total.toLocaleString()} tone="blue" />
        <AdminStatCard icon={<Tag />} label="ใช้งาน" value={stats.active.toLocaleString()} tone="green" active={statusFilter === "ACTIVE"} onClick={() => setStatusFilter("ACTIVE")} />
        <AdminStatCard icon={<Gift />} label="ส่งฟรี" value={stats.freeShipping.toLocaleString()} tone="violet" />
        <AdminStatCard icon={<CheckCircle2 />} label="ถูกใช้งาน" value={stats.used.toLocaleString()} tone="amber" />
      </div>

      <AdminPanel
        title="ตัวกรอง"
        meta={`${filtered.length.toLocaleString()} จาก ${coupons.length.toLocaleString()} คูปอง`}
        actions={<Button size="sm" variant="adminOutline" onClick={() => { setQuery(""); setStatusFilter("ALL"); }}>ล้างตัวกรอง</Button>}
      >
        <div className="grid gap-3 p-4 md:grid-cols-[1fr_220px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหารหัสคูปองหรือประเภท" className={`${inputClass} w-full pl-9 uppercase`} />
          </label>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className={`${inputClass} w-full`}>
            <option value="ALL">ทุกสถานะ</option>
            <option value="ACTIVE">ใช้งาน</option>
            <option value="INACTIVE">ปิดใช้งาน</option>
          </select>
        </div>
      </AdminPanel>

      <AdminPanel title="รายการคูปอง" meta="สร้างและเปิด/ปิดโปรโมชั่น">
        {isLoading ? (
          <div className="p-4"><Loading /></div>
        ) : filtered.length === 0 ? (
          <div className="p-4"><EmptyState text="ไม่พบคูปองตามเงื่อนไข" /></div>
        ) : (
          <>
            <div className="grid gap-3 p-4 lg:hidden">
              {filtered.map((coupon) => (
                <div key={coupon.id} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-950">{coupon.code}</div>
                      <div className="mt-1 text-xs text-slate-500">{TYPE_LABEL[coupon.type]} · {couponValue(coupon)}</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <StatusBadge tone={coupon.isActive ? "green" : "slate"}>{coupon.isActive ? "ใช้งาน" : "ปิด"}</StatusBadge>
                        <StatusBadge tone="blue">ใช้แล้ว {coupon.usedCount.toLocaleString()}</StatusBadge>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button type="button" onClick={() => openEdit(coupon)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600" title="แก้ไข">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => setConfirmDelete(coupon)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600" title="ลบ">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden lg:block">
              <table className="w-full table-fixed text-xs">
                <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                  <tr className="border-b border-slate-100">
                    <th className="px-3 py-2 font-semibold">รหัส</th>
                    <th className="px-3 py-2 font-semibold">ประเภท</th>
                    <th className="px-3 py-2 font-semibold">มูลค่า</th>
                    <th className="px-3 py-2 font-semibold">ใช้ไป</th>
                    <th className="px-3 py-2 font-semibold">สถานะ</th>
                    <th className="w-[180px] px-3 py-2 text-right font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((coupon) => (
                    <tr key={coupon.id} className="hover:bg-slate-50/70">
                      <td className="break-words px-3 py-3 font-semibold text-slate-950">{coupon.code}</td>
                      <td className="px-3 py-3 text-slate-600">{TYPE_LABEL[coupon.type]}</td>
                      <td className="px-3 py-3 font-semibold text-slate-950">{couponValue(coupon)}</td>
                      <td className="px-3 py-3 text-slate-600">
                        {coupon.usedCount.toLocaleString()}{coupon.quota ? ` / ${coupon.quota.toLocaleString()}` : ""}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge tone={coupon.isActive ? "green" : "slate"}>{coupon.isActive ? "ใช้งาน" : "ปิด"}</StatusBadge>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="adminOutline" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: coupon.id, isActive: !coupon.isActive })}>
                            {coupon.isActive ? "ปิด" : "เปิด"}
                          </Button>
                          <button type="button" onClick={() => openEdit(coupon)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700" title="แก้ไข">
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => setConfirmDelete(coupon)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700" title="ลบ">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </AdminPanel>

      {modalOpen && (
        <AdminModal title={form.id ? "แก้ไขคูปอง" : "สร้างคูปองใหม่"} onClose={() => !create.isPending && !update.isPending && setModalOpen(false)}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="รหัสคูปอง">
              <input value={form.code} onChange={(event) => setForm((prev) => ({ ...prev, code: event.target.value.toUpperCase() }))} className={`${inputClass} w-full uppercase`} placeholder="OHK10" />
            </Field>
            <Field label="ประเภท">
              <select value={form.type} onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value as typeof form.type }))} className={`${inputClass} w-full`}>
                <option value="PERCENT">ส่วนลด %</option>
                <option value="FIXED">ส่วนลดบาท</option>
                <option value="FREE_SHIPPING">ส่งฟรี</option>
              </select>
            </Field>
            <Field label="มูลค่า">
              <input type="number" min="0" value={form.value} onChange={(event) => setForm((prev) => ({ ...prev, value: event.target.value }))} className={`${inputClass} w-full`} />
            </Field>
            <Field label="ยอดขั้นต่ำ">
              <input type="number" min="0" value={form.minSpend} onChange={(event) => setForm((prev) => ({ ...prev, minSpend: event.target.value }))} className={`${inputClass} w-full`} placeholder="0" />
            </Field>
            <Field label="หมดอายุ" className="sm:col-span-2">
              <input type="date" value={form.endsAt} onChange={(event) => setForm((prev) => ({ ...prev, endsAt: event.target.value }))} className={`${inputClass} w-full`} />
            </Field>
            <Field label="สถานะ" className="sm:col-span-2">
              <select value={form.isActive ? "ACTIVE" : "INACTIVE"} onChange={(event) => setForm((prev) => ({ ...prev, isActive: event.target.value === "ACTIVE" }))} className={`${inputClass} w-full`}>
                <option value="ACTIVE">ใช้งาน</option>
                <option value="INACTIVE">ปิดใช้งาน</option>
              </select>
            </Field>
            <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
              <Button variant="adminOutline" disabled={create.isPending || update.isPending} onClick={() => setModalOpen(false)}>ยกเลิก</Button>
              <Button
                variant="admin"
                disabled={!canCreate}
                onClick={submit}
              >
                <CheckCircle2 className="h-4 w-4" /> {form.id ? "บันทึก" : "สร้างคูปอง"}
              </Button>
            </div>
          </div>
        </AdminModal>
      )}

      {confirmDelete && (
        <AdminConfirmDialog
          icon={<Trash2 className="h-5 w-5" />}
          title="ยืนยันการลบคูปอง"
          description={
            <>
              ต้องการลบ <span className="font-semibold text-slate-950">{confirmDelete.code}</span> ใช่ไหม?
              หากคูปองเคยถูกใช้แล้ว ระบบจะให้ปิดใช้งานแทน
            </>
          }
          pending={deleteCoupon.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteCoupon.mutate({ id: confirmDelete.id })}
          confirmLabel={<><Trash2 className="h-4 w-4" /> ลบคูปอง</>}
        />
      )}
    </AdminPage>
  );
}

function toDateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}
