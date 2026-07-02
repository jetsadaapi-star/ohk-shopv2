"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, Pencil, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { trpc } from "@/trpc/react";

type ProductOption = { id: string; name: string };
type ClipStatus = "PROCESSING" | "PUBLISHED" | "REMOVED";
type LiveStatus = "SCHEDULED" | "LIVE" | "ENDED";

export function SellerClipActions({
  clip,
  products,
}: {
  clip: {
    id: string;
    caption: string | null;
    thumbnailUrl: string | null;
    status: ClipStatus;
    productIds: string[];
  };
  products: ProductOption[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    caption: clip.caption ?? "",
    thumbnailUrl: clip.thumbnailUrl ?? "",
    status: clip.status,
    productIds: clip.productIds,
  });

  const updateClip = trpc.seller.updateClip.useMutation({
    onSuccess: () => {
      setOpen(false);
      router.refresh();
    },
    onError: (error) => setNotice(error.message),
  });
  const deleteClip = trpc.seller.deleteClip.useMutation({
    onSuccess: () => router.refresh(),
    onError: (error) => setNotice(error.message),
  });

  async function uploadThumbnail(file: File) {
    setUploading(true);
    setNotice("");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "อัปโหลดรูปไม่สำเร็จ");
      setForm((prev) => ({ ...prev, thumbnailUrl: result.url! }));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "อัปโหลดรูปไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  }

  const pending = updateClip.isPending || deleteClip.isPending || uploading;

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => setOpen(true)}>
          <Pencil className="h-4 w-4" />
          แก้ไข
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() => {
            if (window.confirm("ลบคลิปนี้?")) deleteClip.mutate({ clipId: clip.id });
          }}
        >
          <Trash2 className="h-4 w-4" />
          ลบ
        </Button>
      </div>
      {notice && <p className="mt-2 text-xs font-semibold text-red-600">{notice}</p>}
      {open && (
        <Modal title="แก้ไขคลิป" onClose={() => !pending && setOpen(false)}>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void uploadThumbnail(file);
              event.currentTarget.value = "";
            }}
          />
          <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
            <button
              type="button"
              disabled={pending}
              onClick={() => inputRef.current?.click()}
              className="flex aspect-[9/12] items-center justify-center overflow-hidden rounded-lg border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400"
            >
              {form.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.thumbnailUrl} alt="" className="h-full w-full object-cover" />
              ) : uploading ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : (
                <div className="text-center">
                  <Camera className="mx-auto h-7 w-7" />
                  <div className="mt-2 text-xs font-bold">ภาพปก</div>
                </div>
              )}
            </button>
            <div className="space-y-3">
              <input
                value={form.caption}
                onChange={(event) => setForm({ ...form, caption: event.target.value })}
                placeholder="คำบรรยายคลิป"
                className={inputClass}
              />
              <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ClipStatus })} className={inputClass}>
                <option value="PROCESSING">กำลังประมวลผล</option>
                <option value="PUBLISHED">เผยแพร่</option>
                <option value="REMOVED">นำออก</option>
              </select>
              <ProductPicker products={products} value={form.productIds} max={3} onChange={(productIds) => setForm({ ...form, productIds })} />
            </div>
          </div>
          <ModalFooter
            pending={pending}
            onCancel={() => setOpen(false)}
            onSave={() => updateClip.mutate({ clipId: clip.id, ...form })}
          />
        </Modal>
      )}
    </>
  );
}

export function SellerLiveActions({
  live,
  products,
}: {
  live: {
    id: string;
    title: string;
    scheduledAt: Date | null;
    status: LiveStatus;
    productIds: string[];
  };
  products: ProductOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    title: live.title,
    scheduledAt: live.scheduledAt ? toDatetimeLocal(live.scheduledAt) : "",
    status: live.status,
    productIds: live.productIds,
  });

  const updateLive = trpc.seller.updateLive.useMutation({
    onSuccess: () => {
      setOpen(false);
      router.refresh();
    },
    onError: (error) => setNotice(error.message),
  });
  const deleteLive = trpc.seller.deleteLive.useMutation({
    onSuccess: () => router.refresh(),
    onError: (error) => setNotice(error.message),
  });
  const pending = updateLive.isPending || deleteLive.isPending;

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => setOpen(true)}>
          <Pencil className="h-4 w-4" />
          แก้ไข
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() => {
            if (window.confirm("ลบไลฟ์นี้?")) deleteLive.mutate({ liveId: live.id });
          }}
        >
          <Trash2 className="h-4 w-4" />
          ลบ
        </Button>
      </div>
      {notice && <p className="mt-2 text-xs font-semibold text-red-600">{notice}</p>}
      {open && (
        <Modal title="แก้ไขไลฟ์" onClose={() => !pending && setOpen(false)}>
          <div className="space-y-3">
            <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} />
            <input type="datetime-local" value={form.scheduledAt} onChange={(event) => setForm({ ...form, scheduledAt: event.target.value })} className={inputClass} />
            <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as LiveStatus })} className={inputClass}>
              <option value="SCHEDULED">รอเริ่ม</option>
              <option value="LIVE">กำลังไลฟ์</option>
              <option value="ENDED">จบแล้ว</option>
            </select>
            <ProductPicker products={products} value={form.productIds} max={4} onChange={(productIds) => setForm({ ...form, productIds })} />
          </div>
          <ModalFooter
            pending={pending}
            onCancel={() => setOpen(false)}
            onSave={() => updateLive.mutate({ liveId: live.id, ...form })}
          />
        </Modal>
      )}
    </>
  );
}

function ProductPicker({
  products,
  value,
  max,
  onChange,
}: {
  products: ProductOption[];
  value: string[];
  max: number;
  onChange: (value: string[]) => void;
}) {
  const selected = products.filter((product) => value.includes(product.id));
  return (
    <div className="space-y-2">
      <select
        value=""
        onChange={(event) => {
          const productId = event.target.value;
          if (!productId || value.includes(productId) || value.length >= max) return;
          onChange([...value, productId]);
        }}
        className={inputClass}
      >
        <option value="">{value.length > 0 ? `${value.length}/${max} สินค้า` : "เลือกสินค้า"}</option>
        {products.map((product) => (
          <option key={product.id} value={product.id} disabled={value.includes(product.id)}>
            {product.name}
          </option>
        ))}
      </select>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((product) => (
            <button
              key={product.id}
              type="button"
              className="inline-flex max-w-full items-center gap-1 rounded-lg bg-orange-50 px-2 py-1 text-xs font-bold text-orange-700"
              onClick={() => onChange(value.filter((productId) => productId !== product.id))}
            >
              <span className="truncate">{product.name}</span>
              <X className="h-3 w-3 shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40 p-3 sm:items-center sm:justify-center">
      <Card className="max-h-[92vh] w-full max-w-2xl overflow-y-auto">
        <div className="flex items-center justify-between gap-3 border-b border-neutral-100 p-4">
          <h2 className="font-black text-neutral-950">{title}</h2>
          <Button type="button" variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="p-4">{children}</div>
      </Card>
    </div>
  );
}

function ModalFooter({ pending, onCancel, onSave }: { pending: boolean; onCancel: () => void; onSave: () => void }) {
  return (
    <div className="mt-4 flex justify-end gap-2 border-t border-neutral-100 pt-4">
      <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
        ยกเลิก
      </Button>
      <Button type="button" disabled={pending} onClick={onSave}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        บันทึก
      </Button>
    </div>
  );
}

function toDatetimeLocal(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const inputClass =
  "h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-orange-300 focus:ring-2 focus:ring-orange-100";
