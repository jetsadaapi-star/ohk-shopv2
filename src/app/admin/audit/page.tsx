"use client";

import type { inferRouterOutputs } from "@trpc/server";
import { Download, Eye, FileText, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
import { Button } from "@/components/ui/button";
import {
  AdminModal,
  AdminPage,
  AdminPanel,
  AdminStatCard,
  EmptyState,
  inputClass,
  Loading,
  StatusBadge,
} from "@/components/admin-ui";

type AuditData = inferRouterOutputs<AppRouter>["admin"]["auditLogs"];
type AuditItem = AuditData["items"][number];

const LIMIT_OPTIONS = [100, 300, 500, 1000];

export default function AdminAuditPage() {
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [actorId, setActorId] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [limit, setLimit] = useState(300);
  const [selected, setSelected] = useState<AuditItem | null>(null);

  const input = useMemo(
    () => ({
      search: search.trim() || undefined,
      action: action.trim() || undefined,
      entity: entity.trim() || undefined,
      actorId: actorId.trim() || undefined,
      createdFrom: createdFrom || undefined,
      createdTo: createdTo ? nextDate(createdTo) : undefined,
      limit,
    }),
    [action, actorId, createdFrom, createdTo, entity, limit, search],
  );

  const { data, isLoading } = trpc.admin.auditLogs.useQuery(input, {
    staleTime: 30_000,
  });
  const items = data?.items ?? [];

  function clearFilters() {
    setSearch("");
    setAction("");
    setEntity("");
    setActorId("");
    setCreatedFrom("");
    setCreatedTo("");
    setLimit(300);
  }

  function exportCsv() {
    const rows = [
      ["id", "created_at", "actor_id", "action", "entity", "entity_id", "detail"],
      ...items.map((item) => [
        item.id,
        item.createdAt.toISOString(),
        item.actorId ?? "",
        item.action,
        item.entity,
        item.entityId ?? "",
        stringifyDetail(item.detail),
      ]),
    ];
    downloadCsv(`audit-log-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  }

  return (
    <AdminPage
      title="Audit Log"
      eyebrow="System Trace"
      actions={
        <Button variant="adminOutline" onClick={exportCsv} disabled={items.length === 0}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      }
    >
      <div className="grid gap-3 md:grid-cols-3">
        <AdminStatCard icon={<ShieldCheck />} label="รายการตามตัวกรอง" value={(data?.totalItems ?? 0).toLocaleString()} tone="blue" />
        <AdminStatCard icon={<FileText />} label="แสดงอยู่" value={items.length.toLocaleString()} tone="green" />
        <AdminStatCard icon={<Search />} label="Entity ยอดนิยม" value={data?.topEntities[0]?.entity ?? "-"} tone="amber" />
      </div>

      <AdminPanel
        title="ตัวกรอง"
        meta={`แสดง ${items.length.toLocaleString()} จาก ${data?.totalItems?.toLocaleString() ?? "0"} รายการ`}
        actions={
          <Button size="sm" variant="adminOutline" onClick={clearFilters}>
            <RotateCcw className="h-4 w-4" />
            ล้างตัวกรอง
          </Button>
        }
      >
        <div className="grid gap-3 p-4 lg:grid-cols-[minmax(220px,1.5fr)_180px_160px_190px_150px_150px_130px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ค้นหา action, entity, id หรือ actor"
              className={`${inputClass} w-full pl-9`}
            />
          </label>
          <input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Action" className={`${inputClass} w-full`} />
          <input value={entity} onChange={(event) => setEntity(event.target.value)} placeholder="Entity" className={`${inputClass} w-full`} />
          <input value={actorId} onChange={(event) => setActorId(event.target.value)} placeholder="Actor ID" className={`${inputClass} w-full`} />
          <input type="date" value={createdFrom} onChange={(event) => setCreatedFrom(event.target.value)} className={`${inputClass} w-full`} />
          <input type="date" value={createdTo} onChange={(event) => setCreatedTo(event.target.value)} className={`${inputClass} w-full`} />
          <select value={limit} onChange={(event) => setLimit(Number(event.target.value))} className={`${inputClass} w-full`}>
            {LIMIT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} รายการ
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-500 md:grid-cols-2">
          <div>Top entity: {(data?.topEntities ?? []).map((row) => `${row.entity} ${row.count}`).join(", ") || "-"}</div>
          <div>Top action: {(data?.topActions ?? []).map((row) => `${row.action} ${row.count}`).join(", ") || "-"}</div>
        </div>
      </AdminPanel>

      <AdminPanel title="รายการ Audit" meta="ตรวจสอบการเปลี่ยนแปลงและ action สำคัญย้อนหลัง">
        {isLoading ? (
          <div className="p-4"><Loading /></div>
        ) : items.length === 0 ? (
          <div className="p-4"><EmptyState text="ไม่พบ audit log ตามเงื่อนไข" /></div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <AuditRow key={item.id} item={item} onView={() => setSelected(item)} />
            ))}
          </div>
        )}
      </AdminPanel>

      {selected && (
        <AdminModal title="Audit Detail" onClose={() => setSelected(null)} maxWidth="max-w-3xl">
          <div className="space-y-4">
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <Info label="เวลา" value={formatDateTime(selected.createdAt)} />
              <Info label="Actor" value={selected.actorId ?? "-"} />
              <Info label="Action" value={selected.action} />
              <Info label="Entity" value={`${selected.entity}${selected.entityId ? ` / ${selected.entityId}` : ""}`} />
            </div>
            <pre className="max-h-[55vh] overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-4 text-xs leading-6 text-slate-100">
              {stringifyDetail(selected.detail)}
            </pre>
          </div>
        </AdminModal>
      )}
    </AdminPage>
  );
}

function AuditRow({ item, onView }: { item: AuditItem; onView: () => void }) {
  return (
    <div className="grid gap-3 px-4 py-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_190px_110px] lg:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="blue">{item.entity}</StatusBadge>
          <div className="break-words text-sm font-semibold text-slate-950">{item.action}</div>
        </div>
        <div className="mt-1 break-words text-xs text-slate-500">{item.entityId ?? item.id}</div>
      </div>
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-600">Actor</div>
        <div className="mt-1 break-words text-xs text-slate-500">{item.actorId ?? "ระบบ"}</div>
      </div>
      <div className="text-xs leading-5 text-slate-500">{formatDateTime(item.createdAt)}</div>
      <Button size="sm" variant="adminOutline" onClick={onView}>
        <Eye className="h-4 w-4" />
        ดู
      </Button>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="font-semibold text-slate-500">{label}</div>
      <div className="mt-1 break-words text-slate-950">{value}</div>
    </div>
  );
}

function nextDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return date;
}

function formatDateTime(value: Date) {
  return value.toLocaleString("th-TH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function stringifyDetail(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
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
