"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Eye, EyeOff, Lock, Loader2, Phone, ShieldCheck, Store } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await signIn("credentials", {
      phone,
      password,
      redirect: false,
    });
    setLoading(false);
    if (res?.error) {
      setError("เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง");
    } else {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-lg border border-orange-100 bg-white shadow-xl shadow-neutral-950/10 lg:grid-cols-[1fr_420px]">
        <div className="hidden bg-neutral-950 p-8 text-white lg:flex lg:flex-col lg:justify-between">
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-600">
              <Store className="h-6 w-6" />
            </div>
            <h1 className="mt-6 text-4xl font-black leading-tight">
              OHK SHOP
              <span className="block text-amber-200">O-TOP ฮักกาฬสินธุ์</span>
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-6 text-white/70">
              เข้าสู่ระบบเพื่อซื้อสินค้า จัดการร้านค้า และติดตามคำสั่งซื้อในที่เดียว
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-white/10 p-4 ring-1 ring-white/15">
              <ShieldCheck className="h-5 w-5 text-teal-300" />
              <div className="mt-3 text-sm font-black">บัญชีกลาง</div>
              <div className="mt-1 text-xs text-white/60">ซื้อขายมั่นใจ</div>
            </div>
            <div className="rounded-lg bg-white/10 p-4 ring-1 ring-white/15">
              <Store className="h-5 w-5 text-amber-300" />
              <div className="mt-3 text-sm font-black">ร้านชุมชน</div>
              <div className="mt-1 text-xs text-white/60">สินค้า OTOP</div>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="mb-7">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 to-amber-400 text-white lg:hidden">
              <Store className="h-6 w-6" />
            </div>
            <p className="mt-5 text-xs font-black uppercase tracking-[0.18em] text-teal-700">
              Welcome back
            </p>
            <h2 className="mt-2 text-2xl font-black text-neutral-950">
              เข้าสู่ระบบ OHK SHOP
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              ใช้เบอร์โทรศัพท์และรหัสผ่านเพื่อเข้าสู่ระบบ
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-3">
            <Field
              icon={<Phone className="h-4 w-4" />}
              type="tel"
              placeholder="เบอร์โทรศัพท์"
              value={phone}
              onChange={setPhone}
            />
            <Field
              icon={<Lock className="h-4 w-4" />}
              type={showPassword ? "text" : "password"}
              placeholder="รหัสผ่าน"
              value={password}
              onChange={setPassword}
              action={
                <button
                  type="button"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-800"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            {error && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              เข้าสู่ระบบ
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-neutral-400">
            ยังไม่มีบัญชี?{" "}
            <Link href="/seller/register" className="font-bold text-orange-600">
              เปิดร้านค้า
            </Link>
          </p>
          <p className="mt-4 rounded-lg bg-neutral-50 p-3 text-center text-[11px] leading-5 text-neutral-500">
            ทดลองแอดมิน: 0800000000 / admin1234
          </p>
        </div>
      </div>
    </div>
  );
}

function Field({
  icon,
  type,
  placeholder,
  value,
  onChange,
  action,
}: {
  icon: React.ReactNode;
  type: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  action?: React.ReactNode;
}) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
        {icon}
      </span>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        className="w-full rounded-lg border border-neutral-300 py-3 pl-9 pr-11 text-sm outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
      />
      {action && (
        <span className="absolute right-2 top-1/2 -translate-y-1/2">{action}</span>
      )}
    </div>
  );
}
