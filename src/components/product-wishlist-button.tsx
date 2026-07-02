"use client";

import { useState } from "react";
import { Heart, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/react";

export function ProductWishlistButton({
  productId,
  initialActive,
}: {
  productId: string;
  initialActive: boolean;
}) {
  const router = useRouter();
  const [active, setActive] = useState(initialActive);

  const toggle = trpc.product.toggleWishlist.useMutation({
    onSuccess: (result) => {
      setActive(result.active);
      router.refresh();
    },
    onError: (error) => {
      if (error.data?.code === "UNAUTHORIZED") router.push("/login");
    },
  });

  return (
    <Button
      type="button"
      size="lg"
      variant="outline"
      className={cn(
        "w-full",
        active && "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800",
      )}
      disabled={toggle.isPending}
      onClick={() => toggle.mutate({ productId })}
    >
      {toggle.isPending ? (
        <Loader2 className="h-5 w-5 animate-spin" />
      ) : (
        <Heart className={cn("h-5 w-5", active && "fill-current")} />
      )}
      {active ? "บันทึกไว้แล้ว" : "บันทึกสินค้า"}
    </Button>
  );
}
