"use client";

import Link from "next/link";
import {
  ArrowRight,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Store,
  Trash2,
} from "lucide-react";
import { trpc } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatBaht } from "@/lib/utils";

const SHIPPING_PER_SHOP = 4000;

export default function CartPage() {
  const utils = trpc.useUtils();
  const { data, isLoading, error } = trpc.cart.get.useQuery();
  const updateQty = trpc.cart.updateQty.useMutation({
    onSuccess: () => utils.cart.get.invalidate(),
  });
  const remove = trpc.cart.remove.useMutation({
    onSuccess: () => utils.cart.get.invalidate(),
  });

  if (error?.data?.code === "UNAUTHORIZED") {
    return (
      <Empty
        text="กรุณาเข้าสู่ระบบเพื่อดูตะกร้าสินค้า"
        action={<Link href="/login"><Button>เข้าสู่ระบบ</Button></Link>}
      />
    );
  }
  if (isLoading) return <p className="text-sm text-neutral-400">กำลังโหลด...</p>;
  if (!data || data.shops.length === 0) {
    return (
      <Empty
        text="ตะกร้าของคุณว่างเปล่า"
        action={<Link href="/products"><Button>เลือกซื้อสินค้า</Button></Link>}
      />
    );
  }

  const itemsTotal = data.shops.reduce(
    (s, shop) =>
      s +
      shop.items.reduce(
        (t, it) =>
          t + (it.variant?.price ?? it.product.basePrice) * it.quantity,
        0,
      ),
    0,
  );
  const shipping = data.shops.length * SHIPPING_PER_SHOP;

  return (
    <div className="space-y-6">
      <section className="rounded-lg bg-neutral-950 p-5 text-white shadow-sm">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
          Shopping Cart
        </p>
        <h1 className="mt-2 text-3xl font-black">ตะกร้าสินค้า</h1>
        <p className="mt-2 text-sm text-white/70">
          ตรวจสอบสินค้า แยกตามร้านค้า ก่อนดำเนินการชำระเงิน
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {data.shops.map((shop) => (
            <Card key={shop.shopId} className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-neutral-100 bg-orange-50 px-4 py-3 text-sm font-black text-neutral-900">
                <Store className="h-4 w-4 text-orange-600" />
                {shop.shopName}
              </div>
              <ul className="divide-y divide-neutral-100">
                {shop.items.map((it) => {
                  const unit = it.variant?.price ?? it.product.basePrice;
                  return (
                    <li key={it.id} className="grid gap-3 p-4 sm:grid-cols-[72px_1fr_auto_auto] sm:items-center">
                      <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-orange-50 to-teal-50 sm:h-20 sm:w-20">
                        {it.product.images[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={it.product.images[0].url}
                            alt={it.product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ShoppingCart className="h-7 w-7 text-orange-500" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="line-clamp-2 text-sm font-black text-neutral-900">
                          {it.product.name}
                        </div>
                        {it.variant && (
                          <div className="mt-1 text-xs text-neutral-500">
                            {it.variant.name}
                          </div>
                        )}
                        <div className="mt-1 text-sm font-black text-orange-600">
                          {formatBaht(unit)}
                        </div>
                      </div>
                      <div className="flex w-fit items-center gap-1 rounded-lg border border-neutral-200 bg-white p-1">
                        <QtyBtn
                          onClick={() =>
                            it.quantity > 1 &&
                            updateQty.mutate({
                              itemId: it.id,
                              quantity: it.quantity - 1,
                            })
                          }
                        >
                          <Minus className="h-3 w-3" />
                        </QtyBtn>
                        <span className="w-8 text-center text-sm font-bold">
                          {it.quantity}
                        </span>
                        <QtyBtn
                          onClick={() =>
                            updateQty.mutate({
                              itemId: it.id,
                              quantity: it.quantity + 1,
                            })
                          }
                        >
                          <Plus className="h-3 w-3" />
                        </QtyBtn>
                      </div>
                      <button
                        onClick={() => remove.mutate({ itemId: it.id })}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600"
                        aria-label="ลบสินค้า"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>

        <Card className="h-fit p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-2 text-base font-black text-neutral-900">
            <ShieldCheck className="h-5 w-5 text-teal-600" />
            สรุปคำสั่งซื้อ
          </div>
          <div className="mt-4 space-y-2">
            <Row label="ราคาสินค้า" value={formatBaht(itemsTotal)} />
            <Row
              label={`ค่าจัดส่ง (${data.shops.length} ร้าน)`}
              value={formatBaht(shipping)}
            />
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-4">
            <span className="font-black text-neutral-900">ยอดชำระทั้งสิ้น</span>
            <span className="text-2xl font-black text-orange-600">
              {formatBaht(itemsTotal + shipping)}
            </span>
          </div>
          <Button asChild className="mt-4 w-full" size="lg">
            <Link href="/checkout">
              ดำเนินการสั่งซื้อ <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </Card>
      </div>
    </div>
  );
}

function QtyBtn({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-neutral-100"
    >
      {children}
    </button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm text-neutral-600">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function Empty({
  text,
  action,
}: {
  text: string;
  action: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-dashed border-neutral-300 bg-white p-10 text-center shadow-sm">
      <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
        <ShoppingCart className="h-7 w-7" />
      </div>
      <p className="mt-3 text-sm font-semibold text-neutral-700">{text}</p>
      <div className="mt-4">{action}</div>
    </div>
  );
}
