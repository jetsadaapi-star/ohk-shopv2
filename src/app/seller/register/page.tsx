"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Store, Loader2 } from "lucide-react";
import { trpc } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function SellerRegisterPage() {
  const router = useRouter();
  const { data: zones } = trpc.zone.list.useQuery();
  const [form, setForm] = useState({ name: "", description: "", zoneId: "" });

  const register = trpc.seller.registerShop.useMutation({
    onSuccess: () => {
      router.push("/seller");
      router.refresh();
    },
  });

  return (
    <div className="mx-auto max-w-4xl">
      <Card className="overflow-hidden">
        <div className="bg-neutral-950 p-6 text-white">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-600">
            <Store className="h-6 w-6" />
          </div>
          <p className="mt-5 text-xs font-black uppercase tracking-[0.18em] text-amber-300">
            Seller Onboarding
          </p>
          <h1 className="mt-2 text-3xl font-black">เปิดร้านค้าใหม่</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">
            กรอกข้อมูลร้านเพื่อส่งให้ผู้ดูแลระบบตรวจสอบ หลังอนุมัติแล้วจะเริ่มขายสินค้าได้
          </p>
        </div>

        <div className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-semibold text-neutral-700">ชื่อร้าน</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
              />
            </div>

            <div>
              <label className="text-sm font-semibold text-neutral-700">อำเภอที่ตั้งร้าน</label>
              <select
                value={form.zoneId}
                onChange={(e) => setForm({ ...form, zoneId: e.target.value })}
                className="mt-1 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
              >
                <option value="">— เลือกอำเภอ —</option>
                {zones?.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold text-neutral-700">รายละเอียดร้าน</label>
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-lg border border-neutral-300 p-3 text-sm outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {register.error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {register.error.message}
            </p>
          )}

          <div className="flex flex-col gap-3 border-t border-neutral-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-neutral-500">
              ร้านค้าจะอยู่สถานะ &quot;รออนุมัติ&quot; จนกว่าผู้ดูแลระบบจะตรวจสอบ
            </p>
            <Button
              disabled={register.isPending || !form.name || !form.zoneId}
              onClick={() => register.mutate(form)}
            >
              {register.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              เปิดร้านค้า
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
