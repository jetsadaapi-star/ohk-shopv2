"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Store,
  Video,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/seller", label: "แดชบอร์ดร้าน", icon: LayoutDashboard },
  { href: "/seller/products", label: "สินค้าของฉัน", icon: Package },
  { href: "/seller/orders", label: "คำสั่งซื้อ", icon: ShoppingBag },
  { href: "/seller/content", label: "คลิป / ไลฟ์", icon: Video },
  { href: "/seller/wallet", label: "กระเป๋าเงิน", icon: Wallet },
  { href: "/seller/settings", label: "ตั้งค่าร้าน", icon: Settings },
];

export function SellerShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-teal-50 text-neutral-950">
      {open && (
        <button
          className="fixed inset-0 z-30 bg-neutral-950/35 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="ปิดเมนู"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-orange-100 bg-white shadow-2xl shadow-neutral-950/10 transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between border-b border-orange-100 px-5 py-5">
          <Link href="/seller" className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 to-amber-400 text-white shadow-sm">
              <Store className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-base font-black text-neutral-950">
                ร้านค้าของฉัน
              </span>
              <span className="block text-[11px] font-semibold text-orange-600">
                Seller Center
              </span>
            </span>
          </Link>
          <button
            className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="ปิดเมนู"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 py-4">
          <div className="rounded-lg bg-gradient-to-br from-neutral-950 to-neutral-800 p-4 text-white">
            <div className="text-sm font-black">OHK SHOP</div>
            <p className="mt-1 text-xs leading-5 text-white/68">
              จัดการสินค้า ออเดอร์ คอนเทนต์ และยอดเงินร้านค้า
            </p>
          </div>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href ||
              (href !== "/seller" && pathname.startsWith(href));

            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={cn(
                  "group mb-1 flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold transition",
                  active
                    ? "bg-orange-600 text-white shadow-sm"
                    : "text-neutral-600 hover:bg-orange-50 hover:text-orange-700",
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg transition",
                    active
                      ? "bg-white/18 text-white"
                      : "bg-neutral-100 text-neutral-500 group-hover:bg-orange-100 group-hover:text-orange-700",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="truncate">{label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-orange-100 bg-white/90 px-4 py-3 backdrop-blur lg:px-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setOpen(true)}
                className="rounded-lg border border-neutral-200 bg-white p-2 text-neutral-700 lg:hidden"
                aria-label="เปิดเมนู"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-teal-700">
                  Seller Workspace
                </p>
                <h1 className="text-lg font-black text-neutral-950">
                  ศูนย์จัดการร้านค้า
                </h1>
              </div>
            </div>
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-lg border border-neutral-200 bg-white px-3 text-sm font-bold text-neutral-700 hover:bg-neutral-50"
            >
              ไปหน้าร้าน
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-5 lg:px-6 lg:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
