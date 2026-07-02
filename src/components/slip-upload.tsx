"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/trpc/react";

/** อัปโหลดสลิปโอนเงิน แล้วส่งเข้าคิวให้แอดมินตรวจสอบ */
export function SlipUpload({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");

  const submit = trpc.payment.submitSlip.useMutation({
    onSuccess: () => router.refresh(),
    onError: (e) => setErr(e.message),
  });

  async function onSubmit() {
    if (!file) return;
    setErr("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "อัปโหลดไม่สำเร็จ");
      submit.mutate({ paymentId, imageUrl: json.url });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <input
        type="file"
        accept="image/*"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        className="block w-full text-sm text-neutral-600 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-50 file:px-3 file:py-2 file:text-orange-700"
      />
      {err && <p className="text-sm text-red-600">{err}</p>}
      <Button
        className="w-full"
        disabled={!file || uploading || submit.isPending}
        onClick={onSubmit}
      >
        {uploading || submit.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Upload className="h-4 w-4" />
        )}
        ส่งสลิปยืนยันการชำระเงิน
      </Button>
    </div>
  );
}
