"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShoppingCart, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/trpc/react";

type VariantOption = {
  id: string;
  name: string;
  price: number;
  stock: number;
};

export function AddToCart({
  productId,
  stock,
  variants = [],
}: {
  productId: string;
  stock: number;
  variants?: VariantOption[];
}) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [variantId, setVariantId] = useState(
    variants.find((variant) => variant.stock > 0)?.id ?? variants[0]?.id ?? "",
  );
  const add = trpc.cart.add.useMutation({
    onSuccess: () => {
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    },
    onError: (e) => {
      if (e.data?.code === "UNAUTHORIZED") router.push("/login");
    },
  });
  const selectedVariant = variants.find((variant) => variant.id === variantId);
  const hasVariants = variants.length > 0;
  const availableStock = selectedVariant?.stock ?? stock;
  const disabled = add.isPending || availableStock <= 0 || (hasVariants && !variantId);
  const payload = {
    productId,
    quantity: 1,
    ...(hasVariants ? { variantId } : {}),
  };

  return (
    <div className="space-y-3">
      {hasVariants && (
        <select
          value={variantId}
          onChange={(event) => setVariantId(event.target.value)}
          className="h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm font-semibold text-neutral-900 outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
        >
          {variants.map((variant) => (
            <option key={variant.id} value={variant.id} disabled={variant.stock <= 0}>
              {variant.name} · ฿{(variant.price / 100).toLocaleString("th-TH")} · คงเหลือ {variant.stock}
            </option>
          ))}
        </select>
      )}
      {availableStock <= 0 && (
        <p className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-600">
          สินค้าหมดชั่วคราว
        </p>
      )}
      <div className="flex gap-3">
      <Button
        size="lg"
        className="flex-1"
        disabled={disabled}
        onClick={() => add.mutate(payload)}
      >
        {add.isPending ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : done ? (
          <Check className="h-5 w-5" />
        ) : (
          <ShoppingCart className="h-5 w-5" />
        )}
        {done ? "เพิ่มลงตะกร้าแล้ว" : "เพิ่มลงตะกร้า"}
      </Button>
      <Button
        size="lg"
        variant="outline"
        className="flex-1"
        disabled={disabled}
        onClick={() =>
          add.mutate(
            payload,
            { onSuccess: () => router.push("/cart") },
          )
        }
      >
        ซื้อทันที
      </Button>
      </div>
    </div>
  );
}
