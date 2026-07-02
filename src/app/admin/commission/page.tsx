"use client";

import type { inferRouterOutputs } from "@trpc/server";
import { CheckCircle2, Edit3, Percent, Plus, Search, ShieldCheck, ToggleLeft, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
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
  Field,
  inputClass,
  Loading,
  StatusBadge,
} from "@/components/admin-ui";

type CommissionRuleRow = inferRouterOutputs<AppRouter>["admin"]["commissionRules"][number];

const SCOPE_LABEL: Record<string, string> = {
  GLOBAL: "ทั้งระบบ",
  CATEGORY: "ตามหมวดหมู่",
  SHOP: "ตามร้านค้า",
};

export default function AdminCommissionPage() {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.admin.commissionRules.useQuery(undefined, {
    staleTime: 30_000,
  });
  const rules = useMemo(() => data ?? [], [data]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<{
    id?: string;
    name: string;
    rate: string;
    isActive: boolean;
  }>({ name: "", rate: "", isActive: true });
  const [confirmDelete, setConfirmDelete] = useState<CommissionRuleRow | null>(null);
  const [notices, setNotices] = useState<AdminToast[]>([]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return rules.filter((rule) => {
      const matchesQuery =
        !normalized ||
        rule.name.toLowerCase().includes(normalized) ||
        SCOPE_LABEL[rule.scope].toLowerCase().includes(normalized);
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && rule.isActive) ||
        (statusFilter === "INACTIVE" && !rule.isActive);
      return matchesQuery && matchesStatus;
    });
  }, [query, rules, statusFilter]);

  const stats = useMemo(() => {
    const active = rules.filter((rule) => rule.isActive).length;
    const avgRate =
      rules.length === 0
        ? 0
        : rules.reduce((sum, rule) => sum + rule.ratePct, 0) / rules.length;
    return { total: rules.length, active, inactive: rules.length - active, avgRate };
  }, [rules]);

  const showNotice = (notice: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const refresh = () => utils.admin.commissionRules.invalidate();
  const create = trpc.admin.createCommissionRule.useMutation({
    onSuccess: () => {
      refresh();
      setForm({ name: "", rate: "", isActive: true });
      setModalOpen(false);
      showNotice({ tone: "success", title: "เพิ่มกฎค่าคอมมิชชั่นแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "เพิ่มกฎไม่สำเร็จ", message: error.message }),
  });
  const update = trpc.admin.updateCommissionRule.useMutation({
    onSuccess: () => {
      refresh();
      setForm({ name: "", rate: "", isActive: true });
      setModalOpen(false);
      showNotice({ tone: "success", title: "บันทึกกฎค่าคอมมิชชั่นแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "บันทึกกฎไม่สำเร็จ", message: error.message }),
  });
  const deleteRule = trpc.admin.deleteCommissionRule.useMutation({
    onSuccess: () => {
      refresh();
      setConfirmDelete(null);
      showNotice({ tone: "success", title: "ลบกฎค่าคอมมิชชั่นแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "ลบกฎไม่สำเร็จ", message: error.message }),
  });
  const toggle = trpc.admin.toggleCommissionRule.useMutation({
    onSuccess: () => {
      refresh();
      showNotice({ tone: "success", title: "อัปเดตสถานะกฎแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "อัปเดตสถานะไม่สำเร็จ", message: error.message }),
  });

  const rate = Number(form.rate);
  const canCreate =
    form.name.trim().length >= 2 &&
    Number.isFinite(rate) &&
    rate >= 0 &&
    rate <= 100 &&
    !create.isPending &&
    !update.isPending;

  function openCreate() {
    setForm({ name: "", rate: "", isActive: true });
    setModalOpen(true);
  }

  function openEdit(rule: CommissionRuleRow) {
    setForm({
      id: rule.id,
      name: rule.name,
      rate: String(rule.ratePct),
      isActive: rule.isActive,
    });
    setModalOpen(true);
  }

  function submit() {
    const payload = {
      name: form.name.trim(),
      scope: "GLOBAL" as const,
      ratePct: rate,
      isActive: form.isActive,
    };
    if (form.id) {
      update.mutate({ id: form.id, ...payload });
    } else {
      create.mutate({
        name: payload.name,
        scope: payload.scope,
        ratePct: payload.ratePct,
      });
    }
  }

  return (
    <AdminPage
      title="ค่าคอมมิชชั่น"
      eyebrow="Commission"
      actions={
        <Button variant="admin" onClick={openCreate}>
          <Plus className="h-4 w-4" /> เพิ่มกฎ
        </Button>
      }
    >
      <AdminToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <div className="grid gap-3 md:grid-cols-4">
        <AdminStatCard icon={<Percent />} label="กฎทั้งหมด" value={stats.total.toLocaleString()} tone="blue" />
        <AdminStatCard icon={<ShieldCheck />} label="ใช้งาน" value={stats.active.toLocaleString()} tone="green" active={statusFilter === "ACTIVE"} onClick={() => setStatusFilter("ACTIVE")} />
        <AdminStatCard icon={<ToggleLeft />} label="ปิดใช้งาน" value={stats.inactive.toLocaleString()} tone="slate" active={statusFilter === "INACTIVE"} onClick={() => setStatusFilter("INACTIVE")} />
        <AdminStatCard icon={<Percent />} label="อัตราเฉลี่ย" value={`${stats.avgRate.toFixed(2)}%`} tone="amber" />
      </div>

      <AdminPanel
        title="ตัวกรอง"
        meta={`${filtered.length.toLocaleString()} จาก ${rules.length.toLocaleString()} กฎ`}
        actions={<Button size="sm" variant="adminOutline" onClick={() => { setQuery(""); setStatusFilter("ALL"); }}>ล้างตัวกรอง</Button>}
      >
        <div className="grid gap-3 p-4 md:grid-cols-[1fr_220px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหาชื่อกฎหรือขอบเขต" className={`${inputClass} w-full pl-9`} />
          </label>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className={`${inputClass} w-full`}>
            <option value="ALL">ทุกสถานะ</option>
            <option value="ACTIVE">ใช้งาน</option>
            <option value="INACTIVE">ปิดใช้งาน</option>
          </select>
        </div>
      </AdminPanel>

      <AdminPanel title="รายการกฎค่าคอมมิชชั่น" meta="สร้างและเปิด/ปิดกฎค่าคอมมิชชั่น">
        {isLoading ? (
          <div className="p-4"><Loading /></div>
        ) : filtered.length === 0 ? (
          <div className="p-4"><EmptyState text="ไม่พบกฎตามเงื่อนไข" /></div>
        ) : (
          <>
            <div className="grid gap-3 p-4 lg:hidden">
              {filtered.map((rule) => (
                <div key={rule.id} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-950">{rule.name}</div>
                      <div className="mt-1 text-xs text-slate-500">{SCOPE_LABEL[rule.scope]} · {rule.ratePct}%</div>
                      <div className="mt-2">
                        <StatusBadge tone={rule.isActive ? "green" : "slate"}>{rule.isActive ? "ใช้งาน" : "ปิด"}</StatusBadge>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button type="button" onClick={() => openEdit(rule)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600" title="แก้ไข">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => setConfirmDelete(rule)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600" title="ลบ">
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
                    <th className="w-[38%] px-3 py-2 font-semibold">ชื่อกฎ</th>
                    <th className="px-3 py-2 font-semibold">ขอบเขต</th>
                    <th className="px-3 py-2 font-semibold">อัตรา</th>
                    <th className="px-3 py-2 font-semibold">สถานะ</th>
                    <th className="w-[180px] px-3 py-2 text-right font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((rule) => (
                    <tr key={rule.id} className="hover:bg-slate-50/70">
                      <td className="break-words px-3 py-3 font-semibold text-slate-950">{rule.name}</td>
                      <td className="px-3 py-3 text-slate-600">{SCOPE_LABEL[rule.scope]}</td>
                      <td className="px-3 py-3 font-semibold text-slate-950">{rule.ratePct}%</td>
                      <td className="px-3 py-3">
                        <StatusBadge tone={rule.isActive ? "green" : "slate"}>{rule.isActive ? "ใช้งาน" : "ปิด"}</StatusBadge>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="adminOutline" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: rule.id, isActive: !rule.isActive })}>
                            {rule.isActive ? "ปิด" : "เปิด"}
                          </Button>
                          <button type="button" onClick={() => openEdit(rule)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700" title="แก้ไข">
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => setConfirmDelete(rule)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700" title="ลบ">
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
        <AdminModal title={form.id ? "แก้ไขกฎค่าคอมมิชชั่น" : "เพิ่มกฎค่าคอมมิชชั่น"} onClose={() => !create.isPending && !update.isPending && setModalOpen(false)}>
          <div className="space-y-4">
            <Field label="ชื่อกฎ">
              <input value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} className={`${inputClass} w-full`} placeholder="เช่น ค่าคอมมิชชั่นกลาง" />
            </Field>
            <Field label="อัตรา (%)">
              <input type="number" min="0" max="100" value={form.rate} onChange={(event) => setForm((prev) => ({ ...prev, rate: event.target.value }))} className={`${inputClass} w-full`} placeholder="เช่น 10" />
            </Field>
            <Field label="สถานะ">
              <select value={form.isActive ? "ACTIVE" : "INACTIVE"} onChange={(event) => setForm((prev) => ({ ...prev, isActive: event.target.value === "ACTIVE" }))} className={`${inputClass} w-full`}>
                <option value="ACTIVE">ใช้งาน</option>
                <option value="INACTIVE">ปิดใช้งาน</option>
              </select>
            </Field>
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-800">
              ตอนนี้ระบบสร้างกฎแบบทั้งระบบก่อน หากต้องการกฎรายร้านหรือรายหมวดหมู่ให้เพิ่ม API scope เฉพาะภายหลัง
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="adminOutline" disabled={create.isPending || update.isPending} onClick={() => setModalOpen(false)}>ยกเลิก</Button>
              <Button variant="admin" disabled={!canCreate} onClick={submit}>
                <CheckCircle2 className="h-4 w-4" /> {form.id ? "บันทึก" : "เพิ่มกฎ"}
              </Button>
            </div>
          </div>
        </AdminModal>
      )}

      {confirmDelete && (
        <AdminConfirmDialog
          icon={<Trash2 className="h-5 w-5" />}
          title="ยืนยันการลบกฎ"
          description={
            <>
              ต้องการลบ <span className="font-semibold text-slate-950">{confirmDelete.name}</span> ใช่ไหม?
            </>
          }
          pending={deleteRule.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteRule.mutate({ id: confirmDelete.id })}
          confirmLabel={<><Trash2 className="h-4 w-4" /> ลบกฎ</>}
        />
      )}
    </AdminPage>
  );
}
