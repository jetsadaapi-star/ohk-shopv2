"use client";

import { useState } from "react";
import { Loader2, Send, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/react";

export function ProductReviewForm({
  productId,
  canReview,
  initialReview,
  isLoggedIn,
}: {
  productId: string;
  canReview: boolean;
  initialReview: { rating: number; comment: string | null } | null;
  isLoggedIn: boolean;
}) {
  const router = useRouter();
  const [rating, setRating] = useState(initialReview?.rating ?? 5);
  const [comment, setComment] = useState(initialReview?.comment ?? "");
  const [notice, setNotice] = useState("");

  const saveReview = trpc.product.upsertReview.useMutation({
    onSuccess: () => {
      setNotice("บันทึกรีวิวแล้ว");
      router.refresh();
      window.setTimeout(() => setNotice(""), 3000);
    },
    onError: (error) => {
      if (error.data?.code === "UNAUTHORIZED") router.push("/login");
      setNotice(error.message);
    },
  });

  if (!isLoggedIn) {
    return (
      <div className="mt-4 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-4 text-center">
        <p className="text-sm font-semibold text-neutral-600">เข้าสู่ระบบเพื่อบันทึกสินค้าหรือเขียนรีวิว</p>
        <Button className="mt-3" size="sm" onClick={() => router.push("/login")}>
          เข้าสู่ระบบ
        </Button>
      </div>
    );
  }

  if (!canReview) {
    return (
      <div className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-sm leading-6 text-neutral-500">
        รีวิวได้หลังจากซื้อสินค้าและยืนยันรับสินค้าแล้ว
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-lg border border-neutral-200 bg-white p-4">
      <div className="text-sm font-black text-neutral-950">
        {initialReview ? "แก้ไขรีวิวของคุณ" : "เขียนรีวิวสินค้า"}
      </div>
      <div className="mt-3 flex gap-1">
        {Array.from({ length: 5 }).map((_, index) => {
          const value = index + 1;
          return (
            <button
              key={value}
              type="button"
              className="rounded-md p-1 text-amber-400 transition hover:bg-amber-50"
              onClick={() => setRating(value)}
              aria-label={`${value} ดาว`}
            >
              <Star className={cn("h-6 w-6", value <= rating && "fill-current")} />
            </button>
          );
        })}
      </div>
      <textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        rows={4}
        maxLength={1000}
        placeholder="เล่าประสบการณ์หลังใช้งานสินค้า"
        className="mt-3 w-full resize-none rounded-lg border border-neutral-200 p-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
      />
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs text-neutral-400">{comment.length.toLocaleString()} / 1000</span>
        <Button
          disabled={saveReview.isPending}
          onClick={() => saveReview.mutate({ productId, rating, comment })}
        >
          {saveReview.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          บันทึกรีวิว
        </Button>
      </div>
      {notice && (
        <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-xs font-semibold text-neutral-700">
          {notice}
        </p>
      )}
    </div>
  );
}
