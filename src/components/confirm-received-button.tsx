"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, PackageCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { trpc } from "@/trpc/react";

export function ConfirmReceivedButton({ subOrderId }: { subOrderId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");

  const confirmReceived = trpc.order.confirmReceived.useMutation({
    onSuccess: () => {
      setMessage("");
      setConfirming(false);
      router.refresh();
    },
    onError: (error) => setMessage(error.message),
  });

  if (confirming) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
        <div className="flex items-start gap-2">
          <PackageCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="font-bold">ยืนยันว่าได้รับสินค้าแล้ว?</div>
            <p className="mt-1 text-xs leading-5">
              หลังยืนยัน ระบบจะปิดงานจัดส่งและปล่อยยอดขายให้ร้านค้า
            </p>
          </div>
        </div>
        {message && <p className="mt-2 text-xs font-semibold">{message}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={confirmReceived.isPending}
            onClick={() => confirmReceived.mutate({ subOrderId })}
          >
            {confirmReceived.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            ยืนยันรับสินค้า
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={confirmReceived.isPending}
            onClick={() => {
              setConfirming(false);
              setMessage("");
            }}
          >
            กลับ
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Button type="button" className="w-full" onClick={() => setConfirming(true)}>
      <PackageCheck className="h-4 w-4" />
      ได้รับสินค้าแล้ว
    </Button>
  );
}
