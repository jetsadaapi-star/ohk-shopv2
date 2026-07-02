"use client";

import { useMemo, useRef, useState } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import {
  CheckCircle2,
  Edit3,
  ImagePlus,
  Loader2,
  MapPin,
  Plus,
  Search,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
import { Button } from "@/components/ui/button";
import {
  AdminPage,
  AdminPanel,
  EmptyState,
  Field,
  Loading,
  StatusBadge,
  inputClass,
} from "@/components/admin-ui";

type ZoneRow = inferRouterOutputs<AppRouter>["admin"]["zones"][number];

type ZoneForm = {
  id?: string;
  name: string;
  imageUrl: string;
};

type Notice = {
  id: number;
  tone: "success" | "error";
  title: string;
  message?: string;
};

const emptyForm: ZoneForm = { name: "", imageUrl: "" };

export default function AdminZonesPage() {
  const utils = trpc.useUtils();
  const fileRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [imageFilter, setImageFilter] = useState<"ALL" | "WITH" | "WITHOUT">("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ZoneForm>(emptyForm);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<ZoneRow | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data, isLoading } = trpc.admin.zones.useQuery(undefined, {
    staleTime: 30_000,
  });
  const zones = useMemo(() => data ?? [], [data]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return zones.filter((zone) => {
      const matchQuery =
        normalized.length === 0 ||
        zone.name.toLowerCase().includes(normalized) ||
        zone.slug.toLowerCase().includes(normalized);
      const matchImage =
        imageFilter === "ALL" ||
        (imageFilter === "WITH" && Boolean(zone.imageUrl)) ||
        (imageFilter === "WITHOUT" && !zone.imageUrl);
      return matchQuery && matchImage;
    });
  }, [imageFilter, query, zones]);

  const stats = useMemo(() => {
    const withLogo = zones.filter((zone) => zone.imageUrl).length;
    const shops = zones.reduce((sum, zone) => sum + zone._count.shops, 0);
    const addresses = zones.reduce((sum, zone) => sum + zone._count.addresses, 0);
    return { total: zones.length, withLogo, shops, addresses };
  }, [zones]);

  const refresh = () => utils.admin.zones.invalidate();
  const showNotice = (notice: Omit<Notice, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const createZone = trpc.admin.createZone.useMutation({
    onSuccess: () => {
      refresh();
      closeModal();
      showNotice({ tone: "success", title: "เพิ่มโซนแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "เพิ่มโซนไม่สำเร็จ", message: error.message }),
  });

  const updateZone = trpc.admin.updateZone.useMutation({
    onSuccess: () => {
      refresh();
      closeModal();
      showNotice({ tone: "success", title: "บันทึกโซนแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "บันทึกโซนไม่สำเร็จ", message: error.message }),
  });

  const deleteZone = trpc.admin.deleteZone.useMutation({
    onSuccess: () => {
      refresh();
      setConfirmDelete(null);
      showNotice({ tone: "success", title: "ลบโซนแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "ลบโซนไม่สำเร็จ", message: error.message }),
  });

  const pending = createZone.isPending || updateZone.isPending;
  const canSubmit = form.name.trim().length >= 2 && Boolean(form.imageUrl) && !pending && !uploading;

  function openCreate() {
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(zone: ZoneRow) {
    setForm({ id: zone.id, name: zone.name, imageUrl: zone.imageUrl ?? "" });
    setModalOpen(true);
  }

  function closeModal() {
    if (pending || uploading) return;
    setModalOpen(false);
    setForm(emptyForm);
    if (fileRef.current) fileRef.current.value = "";
  }

  function submit() {
    const payload = { name: form.name.trim(), imageUrl: form.imageUrl.trim() };
    if (form.id) {
      updateZone.mutate({ zoneId: form.id, ...payload });
    } else {
      createZone.mutate(payload);
    }
  }

  async function uploadLogo(file: File) {
    try {
      setUploading(true);
      await assertSquareImage(file);
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "อัปโหลดโลโก้ไม่สำเร็จ");
      setForm((prev) => ({ ...prev, imageUrl: result.url! }));
      showNotice({ tone: "success", title: "อัปโหลดโลโก้แล้ว", message: "รูปเป็นอัตราส่วน 1:1" });
    } catch (error) {
      showNotice({
        tone: "error",
        title: "อัปโหลดโลโก้ไม่สำเร็จ",
        message: error instanceof Error ? error.message : "กรุณาลองใหม่",
      });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <AdminPage
      title="โซน / อำเภอ"
      eyebrow="Zone Management"
      actions={
        <Button variant="admin" onClick={openCreate}>
          <Plus className="h-4 w-4" /> เพิ่มโซน
        </Button>
      }
    >
      <ToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <div className="grid gap-3 md:grid-cols-4">
        <StatCard icon={<MapPin />} label="โซนทั้งหมด" value={stats.total.toLocaleString()} tone="blue" />
        <StatCard icon={<ImagePlus />} label="มีโลโก้แล้ว" value={stats.withLogo.toLocaleString()} tone="emerald" />
        <StatCard icon={<Store />} label="ร้านค้า" value={stats.shops.toLocaleString()} tone="amber" />
        <StatCard icon={<CheckCircle2 />} label="ที่อยู่ใช้งาน" value={stats.addresses.toLocaleString()} tone="violet" />
      </div>

      <AdminPanel
        title="ตัวกรอง"
        meta={`${filtered.length.toLocaleString()} จาก ${zones.length.toLocaleString()} โซน`}
      >
        <div className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_220px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาชื่ออำเภอหรือ slug"
              className={`${inputClass} w-full pl-9`}
            />
          </label>
          <select
            value={imageFilter}
            onChange={(event) => setImageFilter(event.target.value as typeof imageFilter)}
            className={`${inputClass} w-full`}
          >
            <option value="ALL">โลโก้ทั้งหมด</option>
            <option value="WITH">มีโลโก้</option>
            <option value="WITHOUT">ยังไม่มีโลโก้</option>
          </select>
        </div>
      </AdminPanel>

      <AdminPanel title="รายการโซน" meta="ดู เพิ่ม แก้ไข และลบโซน">
        {isLoading ? (
          <div className="p-4">
            <Loading />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState text="ไม่พบโซนตามเงื่อนไข" />
          </div>
        ) : (
          <div className="grid gap-3 p-4 lg:hidden">
            {filtered.map((zone) => (
              <ZoneCard key={zone.id} zone={zone} onEdit={openEdit} onDelete={setConfirmDelete} />
            ))}
          </div>
        )}

        {!isLoading && filtered.length > 0 && (
          <div className="hidden lg:block">
            <table className="w-full table-fixed text-xs">
              <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                <tr className="border-b border-slate-100">
                  <th className="w-[42%] px-3 py-2 font-semibold">โซน</th>
                  <th className="px-3 py-2 font-semibold">Slug</th>
                  <th className="px-3 py-2 font-semibold">ร้านค้า</th>
                  <th className="px-3 py-2 font-semibold">ที่อยู่</th>
                  <th className="w-[120px] px-3 py-2 text-right font-semibold">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((zone) => (
                  <tr key={zone.id} className="align-middle hover:bg-slate-50/70">
                    <td className="px-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <ZoneLogo zone={zone} />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-950">{zone.name}</div>
                          <div className="mt-0.5 text-[11px] text-slate-500">ลำดับ {zone.sortOrder + 1}</div>
                        </div>
                      </div>
                    </td>
                    <td className="break-words px-3 py-3 text-slate-600">{zone.slug}</td>
                    <td className="px-3 py-3">
                      <StatusBadge tone={zone._count.shops > 0 ? "green" : "slate"}>
                        {zone._count.shops} ร้าน
                      </StatusBadge>
                    </td>
                    <td className="px-3 py-3 text-slate-600">{zone._count.addresses} รายการ</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEdit(zone)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                          title="แก้ไข"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(zone)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                          title="ลบ"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminPanel>

      {modalOpen && (
        <Modal title={form.id ? "แก้ไขโซน" : "เพิ่มโซนใหม่"} onClose={closeModal}>
          <div className="grid gap-4 md:grid-cols-[180px_1fr]">
            <div>
              <div className="aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                {form.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.imageUrl} alt={form.name || "Zone logo"} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center text-slate-400">
                    <ImagePlus className="h-8 w-8" />
                    <span className="mt-2 text-xs font-semibold">1:1 logo</span>
                  </div>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) uploadLogo(file);
                }}
              />
              <Button
                type="button"
                variant="adminOutline"
                className="mt-3 w-full"
                disabled={uploading || pending}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                อัปโหลดโลโก้
              </Button>
            </div>

            <div className="space-y-4">
              <Field label="ชื่อโซน / อำเภอ">
                <input
                  value={form.name}
                  onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                  className={`${inputClass} w-full`}
                  placeholder="เช่น เมืองกาฬสินธุ์"
                />
              </Field>
              <Field label="URL โลโก้">
                <input
                  value={form.imageUrl}
                  onChange={(event) => setForm((prev) => ({ ...prev, imageUrl: event.target.value }))}
                  className={`${inputClass} w-full`}
                  placeholder="/uploads/zone-logo.jpg"
                />
              </Field>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                โลโก้โซนต้องเป็นรูปจัตุรัสอัตราส่วน 1:1 ระบบจะตรวจขนาดก่อนอัปโหลด
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="adminOutline" disabled={pending || uploading} onClick={closeModal}>
                  ยกเลิก
                </Button>
                <Button type="button" variant="admin" disabled={!canSubmit} onClick={submit}>
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {form.id ? "บันทึก" : "เพิ่มโซน"}
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {confirmDelete && (
        <ConfirmDialog
          zone={confirmDelete}
          pending={deleteZone.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteZone.mutate({ zoneId: confirmDelete.id })}
        />
      )}
    </AdminPage>
  );
}

function ZoneLogo({ zone }: { zone: Pick<ZoneRow, "name" | "imageUrl"> }) {
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-blue-50 to-emerald-50 text-blue-700 ring-1 ring-slate-200">
      {zone.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={zone.imageUrl} alt={zone.name} className="h-full w-full object-cover" />
      ) : (
        <MapPin className="h-5 w-5" />
      )}
    </div>
  );
}

function ZoneCard({
  zone,
  onEdit,
  onDelete,
}: {
  zone: ZoneRow;
  onEdit: (zone: ZoneRow) => void;
  onDelete: (zone: ZoneRow) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-start gap-3">
        <ZoneLogo zone={zone} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-slate-950">{zone.name}</div>
          <div className="mt-0.5 break-words text-xs text-slate-500">{zone.slug}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusBadge tone={zone._count.shops > 0 ? "green" : "slate"}>{zone._count.shops} ร้าน</StatusBadge>
            <StatusBadge tone="blue">{zone._count.addresses} ที่อยู่</StatusBadge>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => onEdit(zone)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
            title="แก้ไข"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            onClick={() => onDelete(zone)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600"
            title="ลบ"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "blue" | "emerald" | "amber" | "violet";
}) {
  const tones = {
    blue: "bg-blue-50 text-blue-700",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
  };
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-slate-500">{label}</div>
          <div className="mt-1 text-xl font-semibold text-slate-950">{value}</div>
        </div>
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${tones[tone]} [&_svg]:h-4 [&_svg]:w-4`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function ToastStack({
  notices,
  onClose,
}: {
  notices: Notice[];
  onClose: (id: number) => void;
}) {
  if (notices.length === 0) return null;
  return (
    <div className="fixed right-4 top-4 z-[80] w-[min(360px,calc(100vw-2rem))] space-y-2">
      {notices.map((notice) => (
        <div
          key={notice.id}
          className={`rounded-lg border bg-white p-3 shadow-lg ${
            notice.tone === "success" ? "border-emerald-200" : "border-red-200"
          }`}
        >
          <div className="flex gap-3">
            <div
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                notice.tone === "success" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
              }`}
            >
              {notice.tone === "success" ? <CheckCircle2 className="h-4 w-4" /> : <X className="h-4 w-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-950">{notice.title}</div>
              {notice.message && <div className="mt-0.5 text-xs leading-5 text-slate-500">{notice.message}</div>}
            </div>
            <button className="text-slate-400 hover:text-slate-600" onClick={() => onClose(notice.id)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div className="text-base font-semibold text-slate-950">{title}</div>
          <button className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-700" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

function ConfirmDialog({
  zone,
  pending,
  onCancel,
  onConfirm,
}: {
  zone: ZoneRow;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-700">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-semibold text-slate-950">ยืนยันการลบโซน</div>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              ต้องการลบ <span className="font-semibold text-slate-950">{zone.name}</span> ใช่ไหม?
              ระบบจะไม่อนุญาตหากมีร้านค้าหรือที่อยู่ผูกอยู่
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="adminOutline" disabled={pending} onClick={onCancel}>
            ยกเลิก
          </Button>
          <Button variant="adminDanger" disabled={pending} onClick={onConfirm}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            ลบโซน
          </Button>
        </div>
      </div>
    </div>
  );
}

function assertSquareImage(file: File) {
  if (!file.type.startsWith("image/")) {
    return Promise.reject(new Error("กรุณาเลือกไฟล์รูปภาพ"));
  }
  return new Promise<void>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (image.naturalWidth !== image.naturalHeight) {
        reject(new Error(`รูปต้องเป็น 1:1 แต่ไฟล์นี้คือ ${image.naturalWidth}x${image.naturalHeight}px`));
        return;
      }
      resolve();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("อ่านขนาดรูปไม่ได้"));
    };
    image.src = url;
  });
}
