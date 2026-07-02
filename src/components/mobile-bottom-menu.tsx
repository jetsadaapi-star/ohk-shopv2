"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Radio,
  Search,
  ShoppingBag,
  ShoppingCart,
  UserRound,
  Video,
} from "lucide-react";
import { cn } from "@/lib/utils";

const MENU_ITEMS = [
  { href: "/", label: "หน้าแรก", icon: Home, match: (path: string) => path === "/" },
  { href: "/products", label: "สินค้า", icon: ShoppingBag, match: (path: string) => path === "/products" || path.startsWith("/product/") },
  { href: "/clips", label: "คลิป", icon: Video, match: (path: string) => path.startsWith("/clips") },
  { href: "/live", label: "ไลฟ์", icon: Radio, match: (path: string) => path.startsWith("/live") },
  { href: "/cart", label: "ตะกร้า", icon: ShoppingCart, match: (path: string) => path.startsWith("/cart") || path.startsWith("/checkout") },
  { href: "/account", label: "บัญชี", icon: UserRound, match: (path: string) => path.startsWith("/account") || path.startsWith("/login") },
];

export function MobileBottomMenu() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-orange-100/80 bg-white/92 px-2 pb-[calc(env(safe-area-inset-bottom)+0.45rem)] pt-2 shadow-[0_-16px_40px_rgba(15,23,42,0.12)] backdrop-blur-xl md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-6 items-end gap-1 rounded-2xl border border-white/70 bg-white/80 p-1 shadow-sm">
        {MENU_ITEMS.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex min-h-14 flex-col items-center justify-center rounded-xl px-1 text-[10px] font-black transition",
                active
                  ? "bg-neutral-950 text-white shadow-md shadow-orange-900/10"
                  : "text-neutral-500 hover:bg-orange-50 hover:text-orange-700",
              )}
            >
              {active && (
                <span className="absolute -top-1 h-1 w-7 rounded-full bg-orange-400" />
              )}
              <span
                className={cn(
                  "mb-1 flex h-7 w-7 items-center justify-center rounded-full transition",
                  active ? "bg-orange-500 text-white" : "bg-neutral-100 text-neutral-500 group-hover:bg-orange-100 group-hover:text-orange-700",
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="max-w-full truncate leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
      <Link
        href="/products"
        className="absolute -top-5 left-1/2 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br from-orange-500 to-amber-400 text-white shadow-lg shadow-orange-600/30"
        aria-label="ค้นหาสินค้า"
      >
        <Search className="h-5 w-5" />
      </Link>
    </nav>
  );
}
