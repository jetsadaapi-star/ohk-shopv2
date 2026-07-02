"use client";

import { useRef, useState } from "react";
import { Camera, Check, Loader2, Pencil, Phone, User, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { trpc } from "@/trpc/react";

type Profile = {
  name: string;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  role: string;
};

export function AccountProfileEditor({ profile }: { profile: Profile }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    name: profile.name,
    phone: profile.phone ?? "",
    email: profile.email ?? "",
    avatarUrl: profile.avatarUrl ?? "",
  });

  const updateProfile = trpc.account.updateProfile.useMutation({
    onSuccess: () => {
      setEditing(false);
      setNotice("บันทึกโปรไฟล์แล้ว");
      router.refresh();
      window.setTimeout(() => setNotice(""), 3000);
    },
    onError: (error) => setNotice(error.message),
  });

  async function uploadAvatar(file: File) {
    setUploading(true);
    setNotice("");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) {
        throw new Error(result.error ?? "อัปโหลดรูปไม่สำเร็จ");
      }
      setForm((prev) => ({ ...prev, avatarUrl: result.url! }));
      setEditing(true);
      setNotice("อัปโหลดรูปแล้ว กดบันทึกเพื่อใช้รูปนี้");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "อัปโหลดรูปไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void uploadAvatar(file);
          event.currentTarget.value = "";
        }}
      />
      <button
        type="button"
        disabled={uploading || updateProfile.isPending}
        onClick={() => fileInputRef.current?.click()}
        className="group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white text-orange-600 ring-1 ring-white/20 disabled:opacity-60"
        aria-label="อัปโหลดรูปโปรไฟล์"
      >
        {form.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={form.avatarUrl} alt={form.name} className="h-full w-full object-cover" />
        ) : (
          <User className="h-8 w-8" />
        )}
        <span className="absolute inset-x-0 bottom-0 flex h-6 items-center justify-center bg-black/55 text-white opacity-0 transition group-hover:opacity-100">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">My Account</p>
        {editing ? (
          <div className="mt-2 grid max-w-xl gap-2">
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className={inputClass}
              placeholder="ชื่อ"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                className={inputClass}
                placeholder="เบอร์โทร"
              />
              <input
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                className={inputClass}
                placeholder="อีเมล"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={uploading || updateProfile.isPending || form.name.trim().length < 2}
                onClick={() => updateProfile.mutate(form)}
              >
                {updateProfile.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                บันทึก
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={uploading || updateProfile.isPending}
                onClick={() => {
                  setEditing(false);
                  setForm({
                    name: profile.name,
                    phone: profile.phone ?? "",
                    email: profile.email ?? "",
                    avatarUrl: profile.avatarUrl ?? "",
                  });
                  setNotice("");
                }}
              >
                <X className="h-4 w-4" />
                ยกเลิก
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="truncate text-3xl font-black">{profile.name}</h1>
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
                <Pencil className="h-4 w-4" />
                แก้ไข
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-sm text-white/70">
              <span className="inline-flex items-center gap-1">
                <Phone className="h-4 w-4" />
                {profile.phone ?? "ยังไม่มีเบอร์โทร"}
              </span>
              {profile.email && <span>{profile.email}</span>}
              <span className="rounded-full bg-white/12 px-2 py-0.5 text-xs font-bold text-white">{profile.role}</span>
            </div>
          </>
        )}
        {notice && <p className="mt-2 text-xs font-semibold text-amber-200">{notice}</p>}
      </div>
    </div>
  );
}

const inputClass =
  "h-10 rounded-lg border border-white/20 bg-white px-3 text-sm font-semibold text-neutral-950 outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-200";
