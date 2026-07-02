"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { trpc } from "@/trpc/react";

export function CancelUnpaidOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");

  const cancelOrder = trpc.order.cancelUnpaid.useMutation({
    onSuccess: () => {
      setMessage("");
      setConfirming(false);
      router.refresh();
    },
    onError: (error) => setMessage(error.message),
  });

  if (confirming) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="font-bold">ยืนยันยกเลิกคำสั่งซื้อ?</div>
            <p className="mt-1 text-xs leading-5 text-red-700">
              ระบบจะคืนสต็อกสินค้า แต้ม และสิทธิ์คูปองที่ใช้กับออเดอร์นี้
            </p>
          </div>
        </div>
        {message && <p className="mt-2 text-xs font-semibold">{message}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="destructive"
            size="sm"
            disabled={cancelOrder.isPending}
            onClick={() => cancelOrder.mutate({ id: orderId })}
          >
            {cancelOrder.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
            ยืนยันยกเลิก
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={cancelOrder.isPending}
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
    <Button
      type="button"
      variant="outline"
      className="w-full border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
      onClick={() => setConfirming(true)}
    >
      <XCircle className="h-4 w-4" />
      ยกเลิกคำสั่งซื้อ
    </Button>
  );
}
