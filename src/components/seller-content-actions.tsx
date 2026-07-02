"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Loader2, Plus, ShoppingBag, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { trpc } from "@/trpc/react";

type ProductOption = {
  id: string;
  name: string;
};

export function SellerContentActions({ products }: { products: ProductOption[] }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [clip, setClip] = useState({
    caption: "",
    thumbnailUrl: "",
    productIds: [] as string[],
  });
  const [live, setLive] = useState({
    title: "",
    scheduledAt: "",
    productIds: [] as string[],
  });

  const createClip = trpc.seller.createClip.useMutation({
    onSuccess: () => {
      setClip({ caption: "", thumbnailUrl: "", productIds: [] });
      setMessage("สร้างคลิปแล้ว");
      router.refresh();
      window.setTimeout(() => setMessage(null), 3000);
    },
  });
  const createLive = trpc.seller.createLive.useMutation({
    onSuccess: () => {
      setLive({ title: "", scheduledAt: "", productIds: [] });
      setMessage("ตั้งเวลาไลฟ์แล้ว");
      router.refresh();
      window.setTimeout(() => setMessage(null), 3000);
    },
  });

  return (
    <div className="space-y-3">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4">
          <div className="flex gap-3">
            <IconBox icon={<Plus />} />
            <div className="min-w-0 flex-1">
              <h2 className="font-black text-neutral-950">สร้างคลิปสินค้า</h2>
              <div className="mt-3 space-y-3">
                <Field
                  value={clip.caption}
                  onChange={(value) => setClip((prev) => ({ ...prev, caption: value }))}
                  placeholder="คำบรรยายคลิป"
                />
                <Field
                  value={clip.thumbnailUrl}
                  onChange={(value) => setClip((prev) => ({ ...prev, thumbnailUrl: value }))}
                  placeholder="ลิงก์ภาพปก"
                />
                <ProductPicker
                  products={products}
                  value={clip.productIds}
                  max={3}
                  onChange={(productIds) => setClip((prev) => ({ ...prev, productIds }))}
                />
                <SubmitButton
                  label="สร้างคลิป"
                  pending={createClip.isPending}
                  disabled={clip.caption.trim().length < 2 || createClip.isPending}
                  onClick={() => createClip.mutate(clip)}
                />
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex gap-3">
            <IconBox icon={<CalendarClock />} />
            <div className="min-w-0 flex-1">
              <h2 className="font-black text-neutral-950">ตั้งเวลาไลฟ์</h2>
              <div className="mt-3 space-y-3">
                <Field
                  value={live.title}
                  onChange={(value) => setLive((prev) => ({ ...prev, title: value }))}
                  placeholder="ชื่อไลฟ์"
                />
                <input
                  type="datetime-local"
                  value={live.scheduledAt}
                  onChange={(event) =>
                    setLive((prev) => ({ ...prev, scheduledAt: event.target.value }))
                  }
                  className={inputClass}
                />
                <ProductPicker
                  products={products}
                  value={live.productIds}
                  max={4}
                  onChange={(productIds) => setLive((prev) => ({ ...prev, productIds }))}
                />
                <SubmitButton
                  label="ตั้งเวลา"
                  pending={createLive.isPending}
                  disabled={live.title.trim().length < 2 || createLive.isPending}
                  onClick={() => createLive.mutate(live)}
                />
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex gap-3">
            <IconBox icon={<ShoppingBag />} />
            <div className="min-w-0">
              <h2 className="font-black text-neutral-950">สินค้าพร้อมผูก</h2>
              <p className="mt-1 text-sm leading-6 text-neutral-500">
                เลือกสินค้าได้สูงสุด 3 รายการสำหรับคลิป และ 4 รายการสำหรับไลฟ์
              </p>
              <div className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm font-bold text-neutral-700">
                {products.length.toLocaleString()} รายการในร้าน
              </div>
            </div>
          </div>
        </Card>
      </div>

      {(createClip.error || createLive.error || message) && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm font-semibold ${
            createClip.error || createLive.error
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {createClip.error?.message ?? createLive.error?.message ?? message}
        </div>
      )}
    </div>
  );
}

const inputClass =
  "h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-orange-300 focus:ring-2 focus:ring-orange-100";

function IconBox({ icon }: { icon: React.ReactNode }) {
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-neutral-950 text-white [&_svg]:h-5 [&_svg]:w-5">
      {icon}
    </div>
  );
}

function Field({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className={inputClass}
    />
  );
}

function ProductPicker({
  products,
  value,
  max,
  onChange,
}: {
  products: ProductOption[];
  value: string[];
  max: number;
  onChange: (productIds: string[]) => void;
}) {
  const selectedProducts = products.filter((product) => value.includes(product.id));

  return (
    <div className="space-y-2">
      <select
        value=""
        onChange={(event) => {
          const productId = event.target.value;
          if (!productId || value.includes(productId) || value.length >= max) return;
          onChange([...value, productId]);
        }}
        className={inputClass}
      >
        <option value="">
          {value.length > 0 ? `${value.length}/${max} สินค้า` : "เลือกสินค้า"}
        </option>
        {products.map((product) => (
          <option key={product.id} value={product.id} disabled={value.includes(product.id)}>
            {product.name}
          </option>
        ))}
      </select>
      {selectedProducts.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedProducts.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => onChange(value.filter((productId) => productId !== product.id))}
              className="inline-flex max-w-full items-center gap-1 rounded-lg bg-orange-50 px-2 py-1 text-xs font-bold text-orange-700"
            >
              <span className="truncate">{product.name}</span>
              <X className="h-3 w-3 shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SubmitButton({
  label,
  pending,
  disabled,
  onClick,
}: {
  label: string;
  pending: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-bold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-neutral-300"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
      {label}
    </button>
  );
}
