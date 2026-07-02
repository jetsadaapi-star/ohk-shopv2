"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgePercent,
  Coins,
  Loader2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { trpc } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatBaht } from "@/lib/utils";

const SHIPPING_PER_SHOP = 4000;
const MANUAL_ADDRESS = "__manual";

export default function CheckoutPage() {
  const router = useRouter();
  const { data: cart, isLoading: cartLoading } = trpc.cart.get.useQuery();
  const { data: options } = trpc.order.checkoutOptions.useQuery();
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [form, setForm] = useState({ recipient: "", phone: "", address: "" });
  const [couponCode, setCouponCode] = useState("");
  const [pointUse, setPointUse] = useState("");

  const pointUseNumber = useMemo(() => {
    const parsed = Number(pointUse);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.floor(parsed);
  }, [pointUse]);
  const hasItems = (cart?.shops.length ?? 0) > 0;
  const summaryInput = useMemo(
    () => ({
      couponCode: couponCode.trim() || undefined,
      pointUse: pointUseNumber,
    }),
    [couponCode, pointUseNumber],
  );
  const {
    data: summary,
    error: summaryError,
    isFetching: summaryFetching,
  } = trpc.order.checkoutSummary.useQuery(summaryInput, {
    enabled: hasItems,
    retry: false,
  });

  const itemsTotal =
    cart?.shops.reduce(
      (s, shop) =>
        s +
        shop.items.reduce(
          (t, it) =>
            t + (it.variant?.price ?? it.product.basePrice) * it.quantity,
          0,
        ),
      0,
    ) ?? 0;
  const shipping = (cart?.shops.length ?? 0) * SHIPPING_PER_SHOP;
  const payable = summary?.grandTotal ?? itemsTotal + shipping;
  const discount = summary?.discount ?? 0;
  const activeAddressId =
    selectedAddressId === MANUAL_ADDRESS
      ? ""
      : selectedAddressId || options?.addresses[0]?.id || "";
  const canUseManualAddress = !activeAddressId;
  const canSubmit =
    hasItems &&
    !summaryError &&
    !summaryFetching &&
    (activeAddressId ||
      (form.recipient.trim().length > 0 &&
        form.phone.trim().length >= 9 &&
        form.address.trim().length >= 5));

  const createOrder = trpc.order.create.useMutation({
    onSuccess: ({ orderId }) => router.push(`/order/${orderId}`),
  });

  if (cartLoading) {
    return (
      <div className="rounded-lg border border-neutral-200 bg-white px-5 py-16 text-center text-sm text-neutral-500 shadow-sm">
        กำลังโหลดตะกร้า...
      </div>
    );
  }

  if (!hasItems) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-neutral-300" />
        <h1 className="mt-4 text-xl font-black text-neutral-950">ตะกร้ายังว่าง</h1>
        <p className="mt-2 text-sm text-neutral-500">เลือกสินค้าก่อนเข้าสู่ขั้นตอนชำระเงิน</p>
        <Link
          href="/products"
          className="mt-5 inline-flex h-10 items-center rounded-lg bg-orange-600 px-4 text-sm font-bold text-white"
        >
          เลือกซื้อสินค้า
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-xl bg-neutral-950 text-white shadow-sm">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
              Checkout
            </p>
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">ยืนยันคำสั่งซื้อ</h1>
            <p className="mt-2 text-sm text-white/70">
              เลือกที่อยู่ ใช้คูปองหรือแต้มสะสม แล้วไปหน้าชำระเงิน PromptPay
            </p>
          </div>
          <div className="rounded-xl bg-white/10 px-4 py-3 text-right ring-1 ring-white/10">
            <div className="text-xs font-semibold text-white/60">ยอดที่ต้องชำระ</div>
            <div className="mt-1 text-2xl font-black text-amber-300">{formatBaht(payable)}</div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          <Card className="space-y-4 p-5">
            <SectionTitle icon={<MapPin />} title="ที่อยู่จัดส่ง" desc="เลือกที่อยู่เดิมหรือกรอกที่อยู่ใหม่" />

            {options?.addresses.length ? (
              <div className="grid gap-3">
                {options.addresses.map((address) => (
                  <label
                    key={address.id}
                    className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${
                      activeAddressId === address.id
                        ? "border-orange-300 bg-orange-50 ring-2 ring-orange-500/10"
                        : "border-neutral-200 bg-white hover:border-orange-200"
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={activeAddressId === address.id}
                      onChange={() => setSelectedAddressId(address.id)}
                      className="mt-1 accent-orange-600"
                    />
                    <span className="min-w-0">
                      <span className="block font-black text-neutral-950">
                        {address.label} · {address.recipient}
                      </span>
                      <span className="mt-1 block text-sm leading-6 text-neutral-600">
                        {address.line1} {address.subdistrict ?? ""} {address.zone?.name ?? ""} {address.postcode}
                      </span>
                      <span className="mt-1 block text-xs font-semibold text-neutral-500">{address.phone}</span>
                    </span>
                  </label>
                ))}
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3 text-sm font-bold text-neutral-700 transition hover:border-orange-200">
                  <input
                    type="radio"
                    name="address"
                    checked={!activeAddressId}
                    onChange={() => setSelectedAddressId(MANUAL_ADDRESS)}
                    className="accent-orange-600"
                  />
                  กรอกที่อยู่ใหม่สำหรับคำสั่งซื้อนี้
                </label>
              </div>
            ) : null}

            {canUseManualAddress && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="ชื่อผู้รับ"
                  value={form.recipient}
                  onChange={(v) => setForm({ ...form, recipient: v })}
                />
                <Input
                  label="เบอร์โทรศัพท์"
                  value={form.phone}
                  onChange={(v) => setForm({ ...form, phone: v })}
                />
                <div className="sm:col-span-2">
                  <label className="text-sm font-semibold text-neutral-700">ที่อยู่</label>
                  <textarea
                    rows={5}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-neutral-300 p-3 text-sm outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
                  />
                </div>
              </div>
            )}
          </Card>

          <Card className="space-y-4 p-5">
            <SectionTitle icon={<BadgePercent />} title="ส่วนลด" desc="คูปองและแต้มจะถูกตรวจสอบซ้ำโดยระบบตอนสร้างคำสั่งซื้อ" />
            <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
              <Input
                label="รหัสคูปอง"
                value={couponCode}
                onChange={(v) => setCouponCode(v.toUpperCase())}
                placeholder="OHK10"
              />
              <Input
                label={`ใช้แต้ม (${(options?.pointBalance ?? 0).toLocaleString()} แต้ม)`}
                value={pointUse}
                onChange={setPointUse}
                placeholder="0"
                type="number"
              />
            </div>
            {summary?.coupon && (
              <div className="rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
                ใช้คูปอง {summary.coupon.code} แล้ว ลด {formatBaht(summary.couponDiscount)}
              </div>
            )}
            {summaryError && (
              <div className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-600">
                {summaryError.message}
              </div>
            )}
          </Card>
        </div>

        <Card className="h-fit p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-2 text-base font-black text-neutral-950">
            <PackageCheck className="h-5 w-5 text-teal-600" />
            สรุปยอดชำระ
          </div>
          <div className="mt-4 space-y-2">
            <Row label="ราคาสินค้า" value={formatBaht(summary?.subtotal ?? itemsTotal)} />
            <Row label="ค่าจัดส่ง" value={formatBaht(summary?.shippingFee ?? shipping)} />
            {summary?.couponDiscount ? <Row label="ส่วนลดคูปอง" value={`-${formatBaht(summary.couponDiscount)}`} tone="green" /> : null}
            {summary?.pointDiscount ? <Row label={`ใช้แต้ม ${summary.pointUse.toLocaleString()} แต้ม`} value={`-${formatBaht(summary.pointDiscount)}`} tone="green" /> : null}
            {discount > 0 && <Row label="ส่วนลดรวม" value={`-${formatBaht(discount)}`} tone="green" />}
          </div>
          <div className="mt-4 flex justify-between border-t border-neutral-100 pt-4">
            <span className="font-black text-neutral-950">ยอดชำระ</span>
            <span className="text-2xl font-black text-orange-600">
              {formatBaht(payable)}
            </span>
          </div>
          <div className="mt-4 grid gap-2">
            <div className="flex items-start gap-2 rounded-lg bg-teal-50 p-3 text-xs leading-5 text-teal-800">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              ชำระผ่านบัญชีกลาง ระบบจะให้ร้านดำเนินการหลังตรวจสอบการชำระเงิน
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              <Coins className="mt-0.5 h-4 w-4 shrink-0" />
              หลังแอดมินยืนยันชำระเงิน ระบบจะเพิ่มแต้มสะสมจากยอดซื้อให้อัตโนมัติ
            </div>
          </div>

          {createOrder.error && (
            <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {createOrder.error.message}
            </p>
          )}

          <Button
            size="lg"
            className="mt-4 w-full"
            disabled={!canSubmit || createOrder.isPending}
            onClick={() =>
              createOrder.mutate({
                addressId: activeAddressId || undefined,
                recipient: activeAddressId ? undefined : form.recipient,
                phone: activeAddressId ? undefined : form.phone,
                address: activeAddressId ? undefined : form.address,
                couponCode: couponCode.trim() || undefined,
                pointUse: pointUseNumber,
              })
            }
          >
            {createOrder.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            สั่งซื้อและไปชำระเงิน
          </Button>
        </Card>
      </div>
    </div>
  );
}

function SectionTitle({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
        {icon}
      </div>
      <div>
        <h2 className="font-black text-neutral-950">{title}</h2>
        <p className="text-xs text-neutral-500">{desc}</p>
      </div>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="text-sm font-semibold text-neutral-700">{label}</label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
      />
    </div>
  );
}

function Row({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "green";
}) {
  return (
    <div className="flex justify-between gap-3 text-sm text-neutral-600">
      <span>{label}</span>
      <span className={tone === "green" ? "font-semibold text-emerald-700" : "font-semibold text-neutral-900"}>
        {value}
      </span>
    </div>
  );
}
