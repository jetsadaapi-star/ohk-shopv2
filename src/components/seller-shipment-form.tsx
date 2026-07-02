"use client";

import { useState } from "react";
import { Loader2, Save, Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { trpc } from "@/trpc/react";

const STATUS_OPTIONS = [
  { value: "PREPARING", label: "เตรียมพัสดุ" },
  { value: "PICKED_UP", label: "ขนส่งรับพัสดุแล้ว" },
  { value: "IN_TRANSIT", label: "ระหว่างจัดส่ง" },
] as const;

type ShipmentStatus = (typeof STATUS_OPTIONS)[number]["value"];

export function SellerShipmentForm({
  subOrderId,
  current,
  disabled,
}: {
  subOrderId: string;
  current: {
    carrier: string | null;
    trackingNo: string | null;
    status: ShipmentStatus | "DELIVERED" | "FAILED" | null;
  };
  disabled: boolean;
}) {
  const router = useRouter();
  const editableStatus = STATUS_OPTIONS.some((option) => option.value === current.status)
    ? (current.status as ShipmentStatus)
    : "PREPARING";
  const [carrier, setCarrier] = useState(current.carrier ?? "");
  const [trackingNo, setTrackingNo] = useState(current.trackingNo ?? "");
  const [status, setStatus] = useState<ShipmentStatus>(editableStatus);
  const [notice, setNotice] = useState("");

  const updateShipment = trpc.seller.updateShipment.useMutation({
    onSuccess: () => {
      setNotice("บันทึกข้อมูลจัดส่งแล้ว");
      router.refresh();
      window.setTimeout(() => setNotice(""), 3000);
    },
    onError: (error) => setNotice(error.message),
  });

  const locked = disabled || current.status === "DELIVERED";

  return (
    <div className="rounded-lg border border-neutral-100 bg-white p-3">
      <div className="flex items-center gap-2 text-sm font-black text-neutral-950">
        <Truck className="h-4 w-4 text-orange-600" />
        จัดการจัดส่ง
      </div>
      <div className="mt-3 grid gap-2">
        <select
          value={status}
          disabled={locked || updateShipment.isPending}
          onChange={(event) => setStatus(event.target.value as ShipmentStatus)}
          className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-800 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 disabled:bg-neutral-50 disabled:text-neutral-400"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <input
          value={carrier}
          disabled={locked || updateShipment.isPending}
          onChange={(event) => setCarrier(event.target.value)}
          placeholder="ขนส่ง เช่น Flash / J&T / ไปรษณีย์ไทย"
          className="h-10 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 disabled:bg-neutral-50 disabled:text-neutral-400"
        />
        <input
          value={trackingNo}
          disabled={locked || updateShipment.isPending}
          onChange={(event) => setTrackingNo(event.target.value)}
          placeholder="เลขพัสดุ"
          className="h-10 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 disabled:bg-neutral-50 disabled:text-neutral-400"
        />
        <Button
          type="button"
          disabled={locked || updateShipment.isPending}
          onClick={() => updateShipment.mutate({ subOrderId, carrier, trackingNo, status })}
        >
          {updateShipment.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          บันทึกจัดส่ง
        </Button>
      </div>
      {locked && (
        <p className="mt-2 text-xs leading-5 text-neutral-500">
          แก้ไขได้เฉพาะออเดอร์ที่ชำระเงินแล้วและยังไม่ปิดงานจัดส่ง
        </p>
      )}
      {notice && (
        <p className="mt-2 rounded-lg bg-neutral-50 px-3 py-2 text-xs font-semibold text-neutral-700">
          {notice}
        </p>
      )}
    </div>
  );
}
