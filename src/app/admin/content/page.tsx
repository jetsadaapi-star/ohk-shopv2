"use client";

import type { inferRouterOutputs } from "@trpc/server";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  MessageSquare,
  Package,
  Play,
  Radio,
  RotateCcw,
  Search,
  ThumbsUp,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
import { cn } from "@/lib/utils";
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

type ClipItem = inferRouterOutputs<AppRouter>["admin"]["contentList"]["clips"][number];
type LiveItem = inferRouterOutputs<AppRouter>["admin"]["contentList"]["lives"][number];
type ContentItem =
  | { kind: "CLIP"; item: ClipItem }
  | { kind: "LIVE"; item: LiveItem };
type TypeFilter = "ALL" | "CLIP" | "LIVE";
type StatusFilter =
  | "ALL"
  | "PROCESSING"
  | "PUBLISHED"
  | "REMOVED"
  | "SCHEDULED"
  | "LIVE"
  | "ENDED";
type ConfirmAction =
  | { kind: "REMOVE_CLIP"; id: string; title: string }
  | { kind: "END_LIVE"; id: string; title: string };

const CLIP_STATUS: Record<string, { label: string; tone: "slate" | "blue" | "green" | "amber" | "red" | "violet" }> = {
  PROCESSING: { label: "รอตรวจ", tone: "amber" },
  PUBLISHED: { label: "เผยแพร่", tone: "green" },
  REMOVED: { label: "ซ่อนแล้ว", tone: "red" },
};

const LIVE_STATUS: Record<string, { label: string; tone: "slate" | "blue" | "green" | "amber" | "red" | "violet" }> = {
  SCHEDULED: { label: "ตั้งเวลา", tone: "blue" },
  LIVE: { label: "กำลังไลฟ์", tone: "green" },
  ENDED: { label: "จบแล้ว", tone: "slate" },
};

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string; types?: TypeFilter[] }> = [
  { value: "ALL", label: "ทุกสถานะ" },
  { value: "PROCESSING", label: "คลิปรอตรวจ", types: ["ALL", "CLIP"] },
  { value: "PUBLISHED", label: "คลิปเผยแพร่", types: ["ALL", "CLIP"] },
  { value: "REMOVED", label: "คลิปซ่อนแล้ว", types: ["ALL", "CLIP"] },
  { value: "SCHEDULED", label: "ไลฟ์ตั้งเวลา", types: ["ALL", "LIVE"] },
  { value: "LIVE", label: "กำลังไลฟ์", types: ["ALL", "LIVE"] },
  { value: "ENDED", label: "ไลฟ์จบแล้ว", types: ["ALL", "LIVE"] },
];

export default function AdminContentPage() {
  const utils = trpc.useUtils();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [selected, setSelected] = useState<ContentItem | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [notices, setNotices] = useState<AdminToast[]>([]);
  const { data, isLoading } = trpc.admin.contentList.useQuery(undefined, {
    staleTime: 30_000,
  });

  const clips = useMemo(() => data?.clips ?? [], [data]);
  const lives = useMemo(() => data?.lives ?? [], [data]);
  const allItems = useMemo<ContentItem[]>(
    () => [
      ...clips.map((item) => ({ kind: "CLIP" as const, item })),
      ...lives.map((item) => ({ kind: "LIVE" as const, item })),
    ],
    [clips, lives],
  );
  const normalized = query.trim().toLowerCase();
  const filteredItems = useMemo(() => {
    return allItems.filter((entry) => {
      if (typeFilter !== "ALL" && entry.kind !== typeFilter) return false;
      const status = getItemStatus(entry);
      if (statusFilter !== "ALL" && status !== statusFilter) return false;
      if (!normalized) return true;
      return getSearchText(entry).includes(normalized);
    });
  }, [allItems, normalized, statusFilter, typeFilter]);
  const visibleStatusOptions = STATUS_OPTIONS.filter((option) => !option.types || option.types.includes(typeFilter));
  const reviewCount = clips.filter((clip) => clip.status === "PROCESSING").length;
  const liveNowCount = lives.filter((live) => live.status === "LIVE").length;
  const publishedCount = clips.filter((clip) => clip.status === "PUBLISHED").length;
  const removedCount = clips.filter((clip) => clip.status === "REMOVED").length;

  const showNotice = (notice: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const refresh = () => utils.admin.contentList.invalidate();
  const updateClipStatus = trpc.admin.updateClipStatus.useMutation({
    onSuccess: (_, vars) => {
      refresh();
      setConfirmAction(null);
      setSelected(null);
      showNotice({ tone: "success", title: `อัปเดตคลิปเป็น ${CLIP_STATUS[vars.status].label} แล้ว` });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "อัปเดตคลิปไม่สำเร็จ", message: error.message }),
  });
  const updateLiveStatus = trpc.admin.updateLiveStatus.useMutation({
    onSuccess: (_, vars) => {
      refresh();
      setConfirmAction(null);
      setSelected(null);
      showNotice({ tone: "success", title: `อัปเดตไลฟ์เป็น ${LIVE_STATUS[vars.status].label} แล้ว` });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "อัปเดตไลฟ์ไม่สำเร็จ", message: error.message }),
  });
  const pending = updateClipStatus.isPending || updateLiveStatus.isPending;

  function clearFilters() {
    setQuery("");
    setTypeFilter("ALL");
    setStatusFilter("ALL");
  }

  function handleTypeFilter(next: TypeFilter) {
    setTypeFilter(next);
    if (next === "CLIP" && ["SCHEDULED", "LIVE", "ENDED"].includes(statusFilter)) setStatusFilter("ALL");
    if (next === "LIVE" && ["PROCESSING", "PUBLISHED", "REMOVED"].includes(statusFilter)) setStatusFilter("ALL");
  }

  function confirmDangerAction() {
    if (!confirmAction) return;
    if (confirmAction.kind === "REMOVE_CLIP") {
      updateClipStatus.mutate({ id: confirmAction.id, status: "REMOVED" });
      return;
    }
    updateLiveStatus.mutate({ id: confirmAction.id, status: "ENDED" });
  }

  if (isLoading) return <Loading />;

  return (
    <AdminPage title="คอนเทนต์" eyebrow="Moderation">
      <AdminToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard icon={<Video />} label="คลิปทั้งหมด" value={clips.length.toLocaleString()} tone="blue" active={typeFilter === "CLIP"} onClick={() => handleTypeFilter("CLIP")} />
        <AdminStatCard icon={<Radio />} label="ไลฟ์ทั้งหมด" value={lives.length.toLocaleString()} tone="violet" active={typeFilter === "LIVE"} onClick={() => handleTypeFilter("LIVE")} />
        <AdminStatCard icon={<AlertTriangle />} label="รอตรวจ" value={reviewCount.toLocaleString()} tone="amber" active={statusFilter === "PROCESSING"} onClick={() => { handleTypeFilter("CLIP"); setStatusFilter("PROCESSING"); }} />
        <AdminStatCard icon={<Play />} label="กำลังไลฟ์" value={liveNowCount.toLocaleString()} tone="green" active={statusFilter === "LIVE"} onClick={() => { handleTypeFilter("LIVE"); setStatusFilter("LIVE"); }} />
      </div>

      <AdminPanel
        title="ตัวกรอง"
        meta={`${filteredItems.length.toLocaleString()} จาก ${(clips.length + lives.length).toLocaleString()} รายการ`}
        actions={<Button size="sm" variant="adminOutline" onClick={clearFilters}>ล้างตัวกรอง</Button>}
      >
        <div className="grid gap-3 p-4 lg:grid-cols-[1fr_180px_200px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหาหัวข้อ คำบรรยาย ผู้สร้าง หรือสถานะ" className={`${inputClass} w-full pl-9`} />
          </label>
          <select value={typeFilter} onChange={(event) => handleTypeFilter(event.target.value as TypeFilter)} className={`${inputClass} w-full`}>
            <option value="ALL">ทุกประเภท</option>
            <option value="CLIP">คลิปสินค้า</option>
            <option value="LIVE">ไลฟ์สด</option>
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)} className={`${inputClass} w-full`}>
            {visibleStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      </AdminPanel>

      <div className="grid gap-3 lg:grid-cols-3">
        <MiniQueueCard
          icon={<AlertTriangle />}
          title="คลิปรอตรวจ"
          value={reviewCount}
          tone="amber"
          onClick={() => { handleTypeFilter("CLIP"); setStatusFilter("PROCESSING"); }}
        />
        <MiniQueueCard
          icon={<CheckCircle2 />}
          title="เผยแพร่แล้ว"
          value={publishedCount}
          tone="green"
          onClick={() => { handleTypeFilter("CLIP"); setStatusFilter("PUBLISHED"); }}
        />
        <MiniQueueCard
          icon={<Trash2 />}
          title="คลิปซ่อนแล้ว"
          value={removedCount}
          tone="red"
          onClick={() => { handleTypeFilter("CLIP"); setStatusFilter("REMOVED"); }}
        />
      </div>

      <AdminPanel
        title="รายการคอนเทนต์"
        meta="จัดการสถานะคลิปสินค้าและไลฟ์สดจากผู้ขาย"
      >
        {filteredItems.length === 0 ? (
          <div className="p-4"><EmptyState text="ไม่พบคอนเทนต์ตามเงื่อนไข" /></div>
        ) : (
          <>
            <div className="grid gap-3 p-4 xl:hidden">
              {filteredItems.map((entry) => (
                <ContentCard
                  key={`${entry.kind}-${entry.item.id}`}
                  entry={entry}
                  pending={pending}
                  onView={() => setSelected(entry)}
                  onPublishClip={(id) => updateClipStatus.mutate({ id, status: "PUBLISHED" })}
                  onRestoreClip={(id) => updateClipStatus.mutate({ id, status: "PROCESSING" })}
                  onRemoveClip={(id, title) => setConfirmAction({ kind: "REMOVE_CLIP", id, title })}
                  onStartLive={(id) => updateLiveStatus.mutate({ id, status: "LIVE" })}
                  onEndLive={(id, title) => setConfirmAction({ kind: "END_LIVE", id, title })}
                />
              ))}
            </div>

            <div className="hidden xl:block">
              <table className="w-full table-fixed text-xs">
                <colgroup>
                  <col className="w-[38%]" />
                  <col className="w-[18%]" />
                  <col className="w-[18%]" />
                  <col className="w-[12%]" />
                  <col className="w-[14%]" />
                </colgroup>
                <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                  <tr className="border-b border-slate-100">
                    <th className="px-4 py-3 font-semibold">คอนเทนต์</th>
                    <th className="px-4 py-3 font-semibold">ผู้สร้าง</th>
                    <th className="px-4 py-3 font-semibold">ตัวชี้วัด</th>
                    <th className="px-4 py-3 font-semibold">สถานะ</th>
                    <th className="px-4 py-3 text-right font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((entry) => (
                    <ContentRow
                      key={`${entry.kind}-${entry.item.id}`}
                      entry={entry}
                      pending={pending}
                      onView={() => setSelected(entry)}
                      onPublishClip={(id) => updateClipStatus.mutate({ id, status: "PUBLISHED" })}
                      onRestoreClip={(id) => updateClipStatus.mutate({ id, status: "PROCESSING" })}
                      onRemoveClip={(id, title) => setConfirmAction({ kind: "REMOVE_CLIP", id, title })}
                      onStartLive={(id) => updateLiveStatus.mutate({ id, status: "LIVE" })}
                      onEndLive={(id, title) => setConfirmAction({ kind: "END_LIVE", id, title })}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </AdminPanel>

      {selected && (
        <AdminModal title={selected.kind === "CLIP" ? "รายละเอียดคลิป" : "รายละเอียดไลฟ์"} onClose={() => !pending && setSelected(null)} maxWidth="max-w-2xl">
          <ContentDetail
            entry={selected}
            pending={pending}
            onPublishClip={(id) => updateClipStatus.mutate({ id, status: "PUBLISHED" })}
            onRestoreClip={(id) => updateClipStatus.mutate({ id, status: "PROCESSING" })}
            onRemoveClip={(id, title) => setConfirmAction({ kind: "REMOVE_CLIP", id, title })}
            onStartLive={(id) => updateLiveStatus.mutate({ id, status: "LIVE" })}
            onEndLive={(id, title) => setConfirmAction({ kind: "END_LIVE", id, title })}
          />
        </AdminModal>
      )}

      {confirmAction && (
        <AdminConfirmDialog
          icon={confirmAction.kind === "REMOVE_CLIP" ? <Trash2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
          title={confirmAction.kind === "REMOVE_CLIP" ? "ซ่อนคลิปนี้?" : "จบไลฟ์นี้?"}
          description={
            <span>
              {confirmAction.kind === "REMOVE_CLIP" ? "คลิป" : "ไลฟ์"} <span className="font-semibold text-slate-950">{confirmAction.title}</span> จะถูกเปลี่ยนสถานะทันที
            </span>
          }
          confirmLabel={pending ? "กำลังดำเนินการ..." : confirmAction.kind === "REMOVE_CLIP" ? "ซ่อนคลิป" : "จบไลฟ์"}
          pending={pending}
          onCancel={() => setConfirmAction(null)}
          onConfirm={confirmDangerAction}
        />
      )}
    </AdminPage>
  );
}

function getItemStatus(entry: ContentItem) {
  return entry.kind === "CLIP" ? entry.item.status : entry.item.status;
}

function getItemTitle(entry: ContentItem) {
  return entry.kind === "CLIP" ? entry.item.caption || "(ไม่มีคำบรรยาย)" : entry.item.title;
}

function getItemOwner(entry: ContentItem) {
  return entry.kind === "CLIP" ? entry.item.authorName : entry.item.hostName;
}

function getStatusMeta(entry: ContentItem) {
  return entry.kind === "CLIP" ? CLIP_STATUS[entry.item.status] : LIVE_STATUS[entry.item.status];
}

function getSearchText(entry: ContentItem) {
  const status = getStatusMeta(entry).label;
  const base = [getItemTitle(entry), getItemOwner(entry), status, entry.kind === "CLIP" ? "คลิป" : "ไลฟ์"];
  return base.join(" ").toLowerCase();
}

function formatDate(value: Date | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short" }).format(value);
}

function formatCompactDate(value: Date | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(value);
}

function MiniQueueCard({
  icon,
  title,
  value,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  value: number;
  tone: "amber" | "green" | "red";
  onClick: () => void;
}) {
  const toneClass = {
    amber: "bg-amber-50 text-amber-700",
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-700",
  }[tone];
  return (
    <button type="button" onClick={onClick} className="rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-300 hover:shadow-md">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-slate-500">{title}</div>
          <div className="mt-1 text-lg font-semibold text-slate-950">{value.toLocaleString()} รายการ</div>
        </div>
        <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg [&_svg]:h-4 [&_svg]:w-4", toneClass)}>
          {icon}
        </span>
      </div>
    </button>
  );
}

function ContentIdentity({ entry }: { entry: ContentItem }) {
  const title = getItemTitle(entry);
  const createdAt = entry.kind === "CLIP" ? entry.item.createdAt : entry.item.createdAt;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className={cn(
        "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border",
        entry.kind === "CLIP" ? "border-blue-100 bg-blue-50 text-blue-700" : "border-violet-100 bg-violet-50 text-violet-700",
      )}>
        {entry.kind === "CLIP" ? <Video className="h-5 w-5" /> : <Radio className="h-5 w-5" />}
      </div>
      <div className="min-w-0">
        <div className="truncate font-semibold text-slate-950">{title}</div>
        <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-slate-400">
          <span>{entry.kind === "CLIP" ? "คลิปสินค้า" : "ไลฟ์สด"}</span>
          <span>·</span>
          <span>{formatCompactDate(createdAt)}</span>
        </div>
      </div>
    </div>
  );
}

function ContentMetrics({ entry }: { entry: ContentItem }) {
  if (entry.kind === "CLIP") {
    return (
      <div className="grid gap-1 text-xs text-slate-600">
        <MetricLine icon={<Eye />} label="วิว" value={entry.item.viewCount} />
        <MetricLine icon={<ThumbsUp />} label="ถูกใจ" value={entry.item.likeCount} />
        <MetricLine icon={<Package />} label="สินค้า" value={entry.item.productCount} />
      </div>
    );
  }
  return (
    <div className="grid gap-1 text-xs text-slate-600">
      <MetricLine icon={<Eye />} label="ผู้ชม" value={entry.item.viewerCount} />
      <MetricLine icon={<MessageSquare />} label="แชท" value={entry.item.chatCount} />
      <MetricLine icon={<Package />} label="สินค้า" value={entry.item.productCount} />
    </div>
  );
}

function MetricLine({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-slate-400 [&_svg]:h-3.5 [&_svg]:w-3.5">{icon}</span>
      <span className="text-slate-400">{label}</span>
      <span className="font-semibold text-slate-800">{value.toLocaleString()}</span>
    </div>
  );
}

function ContentActions({
  entry,
  pending,
  onView,
  onPublishClip,
  onRestoreClip,
  onRemoveClip,
  onStartLive,
  onEndLive,
}: ContentActionProps & { entry: ContentItem; onView: () => void }) {
  const title = getItemTitle(entry);
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button size="sm" variant="adminOutline" onClick={onView} title="ดูรายละเอียด">
        <Eye className="h-4 w-4" />
      </Button>
      {entry.kind === "CLIP" ? (
        <>
          {entry.item.status !== "PUBLISHED" && (
            <Button size="sm" variant="adminOutline" disabled={pending} onClick={() => onPublishClip(entry.item.id)}>
              <CheckCircle2 className="h-4 w-4" /> เผยแพร่
            </Button>
          )}
          {entry.item.status === "REMOVED" ? (
            <Button size="sm" variant="adminOutline" disabled={pending} onClick={() => onRestoreClip(entry.item.id)}>
              <RotateCcw className="h-4 w-4" /> กู้คืน
            </Button>
          ) : (
            <Button size="sm" variant="adminDanger" disabled={pending} onClick={() => onRemoveClip(entry.item.id, title)}>
              <Trash2 className="h-4 w-4" /> ซ่อน
            </Button>
          )}
        </>
      ) : (
        <>
          {entry.item.status !== "LIVE" && entry.item.status !== "ENDED" && (
            <Button size="sm" variant="adminOutline" disabled={pending} onClick={() => onStartLive(entry.item.id)}>
              <Play className="h-4 w-4" /> เริ่ม
            </Button>
          )}
          {entry.item.status !== "ENDED" && (
            <Button size="sm" variant="adminOutline" disabled={pending} onClick={() => onEndLive(entry.item.id, title)}>
              <XCircle className="h-4 w-4" /> จบ
            </Button>
          )}
        </>
      )}
    </div>
  );
}

type ContentActionProps = {
  pending: boolean;
  onPublishClip: (id: string) => void;
  onRestoreClip: (id: string) => void;
  onRemoveClip: (id: string, title: string) => void;
  onStartLive: (id: string) => void;
  onEndLive: (id: string, title: string) => void;
};

function ContentRow({ entry, pending, onView, onPublishClip, onRestoreClip, onRemoveClip, onStartLive, onEndLive }: ContentActionProps & { entry: ContentItem; onView: () => void }) {
  const status = getStatusMeta(entry);
  return (
    <tr className="transition hover:bg-slate-50/70">
      <td className="px-4 py-4 align-middle"><ContentIdentity entry={entry} /></td>
      <td className="px-4 py-4 align-middle">
        <div className="truncate font-medium text-slate-800">{getItemOwner(entry)}</div>
      </td>
      <td className="px-4 py-4 align-middle"><ContentMetrics entry={entry} /></td>
      <td className="px-4 py-4 align-middle"><StatusBadge tone={status.tone}>{status.label}</StatusBadge></td>
      <td className="px-4 py-4 align-middle">
        <ContentActions
          entry={entry}
          pending={pending}
          onView={onView}
          onPublishClip={onPublishClip}
          onRestoreClip={onRestoreClip}
          onRemoveClip={onRemoveClip}
          onStartLive={onStartLive}
          onEndLive={onEndLive}
        />
      </td>
    </tr>
  );
}

function ContentCard({ entry, pending, onView, onPublishClip, onRestoreClip, onRemoveClip, onStartLive, onEndLive }: ContentActionProps & { entry: ContentItem; onView: () => void }) {
  const status = getStatusMeta(entry);
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <ContentIdentity entry={entry} />
        <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
      </div>
      <div className="mt-3 rounded-lg bg-slate-50 p-3">
        <div className="text-xs font-medium text-slate-500">ผู้สร้าง</div>
        <div className="mt-1 font-semibold text-slate-950">{getItemOwner(entry)}</div>
        <div className="mt-3">
          <ContentMetrics entry={entry} />
        </div>
      </div>
      <div className="mt-4">
        <ContentActions
          entry={entry}
          pending={pending}
          onView={onView}
          onPublishClip={onPublishClip}
          onRestoreClip={onRestoreClip}
          onRemoveClip={onRemoveClip}
          onStartLive={onStartLive}
          onEndLive={onEndLive}
        />
      </div>
    </article>
  );
}

function ContentDetail({ entry, pending, onPublishClip, onRestoreClip, onRemoveClip, onStartLive, onEndLive }: ContentActionProps & { entry: ContentItem }) {
  const status = getStatusMeta(entry);
  const title = getItemTitle(entry);
  const createdAt = entry.kind === "CLIP" ? entry.item.createdAt : entry.item.createdAt;
  const detailRows =
    entry.kind === "CLIP"
      ? [
          ["ประเภท", "คลิปสินค้า"],
          ["ผู้สร้าง", entry.item.authorName],
          ["สร้างเมื่อ", formatDate(entry.item.createdAt)],
          ["ยอดวิว", entry.item.viewCount.toLocaleString()],
          ["ถูกใจ", entry.item.likeCount.toLocaleString()],
          ["สินค้าที่ปัก", entry.item.productCount.toLocaleString()],
        ]
      : [
          ["ประเภท", "ไลฟ์สด"],
          ["ผู้ไลฟ์", entry.item.hostName],
          ["สร้างเมื่อ", formatDate(entry.item.createdAt)],
          ["ตั้งเวลา", formatDate(entry.item.scheduledAt)],
          ["เริ่มเมื่อ", formatDate(entry.item.startedAt)],
          ["จบเมื่อ", formatDate(entry.item.endedAt)],
          ["ผู้ชม", entry.item.viewerCount.toLocaleString()],
          ["แชท", entry.item.chatCount.toLocaleString()],
          ["สินค้าที่ปัก", entry.item.productCount.toLocaleString()],
        ];

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">{formatCompactDate(createdAt)}</div>
            <h3 className="mt-1 text-base font-semibold text-slate-950">{title}</h3>
          </div>
          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
        </div>
      </div>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        {detailRows.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</div>
            <div className="mt-1 break-words font-semibold text-slate-950">{value}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
        {entry.kind === "CLIP" ? (
          <>
            {entry.item.status !== "PUBLISHED" && (
              <Button size="sm" variant="adminOutline" disabled={pending} onClick={() => onPublishClip(entry.item.id)}>
                <CheckCircle2 className="h-4 w-4" /> เผยแพร่
              </Button>
            )}
            {entry.item.status === "REMOVED" ? (
              <Button size="sm" variant="adminOutline" disabled={pending} onClick={() => onRestoreClip(entry.item.id)}>
                <RotateCcw className="h-4 w-4" /> กู้คืน
              </Button>
            ) : (
              <Button size="sm" variant="adminDanger" disabled={pending} onClick={() => onRemoveClip(entry.item.id, title)}>
                <Trash2 className="h-4 w-4" /> ซ่อน
              </Button>
            )}
          </>
        ) : (
          <>
            {entry.item.status !== "LIVE" && entry.item.status !== "ENDED" && (
              <Button size="sm" variant="adminOutline" disabled={pending} onClick={() => onStartLive(entry.item.id)}>
                <Play className="h-4 w-4" /> เริ่ม
              </Button>
            )}
            {entry.item.status !== "ENDED" && (
              <Button size="sm" variant="adminOutline" disabled={pending} onClick={() => onEndLive(entry.item.id, title)}>
                <XCircle className="h-4 w-4" /> จบ
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
