"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  Banknote,
  FolderTree,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Percent,
  ReceiptText,
  Search,
  Settings,
  ShieldCheck,
  ShieldCheckIcon,
  ShoppingBag,
  Store,
  Tag,
  Users,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon; group: string };

const NAV: NavItem[] = [
  { href: "/admin", label: "แดชบอร์ด", icon: LayoutDashboard, group: "ภาพรวม" },
  { href: "/admin/reports", label: "รายงาน", icon: BarChart3, group: "ภาพรวม" },
  { href: "/admin/slips", label: "ตรวจสลิป", icon: ReceiptText, group: "คิวงาน" },
  { href: "/admin/shops", label: "ร้านค้ารออนุมัติ", icon: Store, group: "คิวงาน" },
  { href: "/admin/withdrawals", label: "ถอนเงิน", icon: Banknote, group: "คิวงาน" },
  { href: "/admin/orders", label: "คำสั่งซื้อ", icon: ShoppingBag, group: "จัดการ" },
  { href: "/admin/products", label: "สินค้า", icon: Package, group: "จัดการ" },
  { href: "/admin/users", label: "ผู้ใช้งาน", icon: Users, group: "จัดการ" },
  { href: "/admin/content", label: "คอนเทนต์", icon: Video, group: "จัดการ" },
  { href: "/admin/audit", label: "Audit Log", icon: ShieldCheckIcon, group: "จัดการ" },
  { href: "/admin/commission", label: "ค่าคอมมิชชั่น", icon: Percent, group: "ตั้งค่า" },
  { href: "/admin/promotions", label: "คูปอง", icon: Tag, group: "ตั้งค่า" },
  { href: "/admin/zones", label: "โซน", icon: MapPin, group: "ตั้งค่า" },
  { href: "/admin/categories", label: "หมวดหมู่", icon: FolderTree, group: "ตั้งค่า" },
  { href: "/admin/settings", label: "ระบบ", icon: Settings, group: "ตั้งค่า" },
];

const GROUPS = ["ภาพรวม", "คิวงาน", "จัดการ", "ตั้งค่า"];

export function AdminShell({
  userName,
  children,
}: {
  userName: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="admin-shell-root min-h-screen bg-[#f4f6fb] text-slate-900">
      {open && (
        <button
          className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="ปิดเมนู"
        />
      )}

      <aside
        className={cn(
          "admin-shell-sidebar fixed inset-y-0 left-0 z-50 flex w-64 flex-col overflow-hidden border-r border-slate-800/80 bg-slate-950 text-slate-100 transition-transform duration-300 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.18),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(245,158,11,0.14),transparent_26%),linear-gradient(180deg,#020617_0%,#0f172a_100%)]" />

        <div className="relative flex h-16 items-center justify-between border-b border-white/10 px-4">
          <Link href="/admin" className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-400/12 text-emerald-300 ring-1 ring-emerald-300/15">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-base font-semibold text-white">
                OHK Admin
              </div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400">
                Admin Console
              </div>
            </div>
          </Link>
          <button
            className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="ปิดเมนู"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative px-4 pt-4">
          <div className="rounded-lg border border-white/10 bg-white/5 p-3 shadow-2xl shadow-slate-950/30 backdrop-blur">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 text-xs font-semibold text-white shadow-lg">
                {userName.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400">
                  Administrator
                </p>
                <p className="truncate pt-1 text-xs font-semibold text-white">{userName}</p>
                <p className="truncate text-xs text-slate-400">OHK Operations</p>
              </div>
            </div>
          </div>
        </div>

        <nav className="relative min-h-0 flex-1 overflow-y-auto px-3 py-5">
          {GROUPS.map((group) => (
            <div key={group} className="mb-5">
              <div className="px-3 pb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">
                {group}
              </div>
              <div className="space-y-1.5">
                {NAV.filter((item) => item.group === group).map((item) => {
                  const active =
                    pathname === item.href ||
                    (item.href !== "/admin" && pathname.startsWith(item.href));
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs transition",
                        active
                          ? "bg-white text-slate-950 shadow-lg shadow-slate-900/20"
                          : "text-slate-300 hover:bg-white/10 hover:text-white",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-lg transition",
                          active
                            ? "bg-slate-950 text-emerald-300"
                            : "bg-white/8 text-slate-300 group-hover:bg-white/12",
                        )}
                      >
                         <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      <div className="admin-shell-content lg:pl-64">
        <header className="admin-shell-topbar sticky top-0 z-30 px-4 pt-4 lg:px-5 lg:pt-5">
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-[0_18px_36px_-28px_rgba(15,23,42,0.35)] sm:px-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <button
                  className="mt-0.5 rounded-lg border border-slate-200 bg-white/80 p-2.5 text-slate-600 transition hover:bg-white lg:hidden"
                  onClick={() => setOpen(true)}
                  aria-label="เปิดเมนู"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-600">
                    Admin Workspace
                  </p>
                  <h1 className="truncate pt-1 text-lg font-semibold tracking-tight text-slate-950 sm:text-xl">
                    ระบบจัดการหลังบ้าน
                  </h1>
                  <p className="pt-1 text-xs text-slate-500">
                    จัดการคำสั่งซื้อ ร้านค้า การเงิน และการตั้งค่าระบบ
                  </p>
                </div>
              </div>

              <div className="hidden items-center justify-end gap-2 sm:flex">
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white/70 px-3 py-2 text-xs text-slate-600">
                  <Search className="h-4 w-4 text-slate-400" />
                  <span>ใช้เมนูด้านซ้ายเพื่อเข้าถึง workflow หลัก</span>
                </div>
                <Link
                  href="/"
                    className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white/80 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  หน้าร้าน
                </Link>
                <button
                  className="rounded-lg border border-slate-200 bg-white/80 p-3 text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  aria-label="ออกจากระบบ"
                  title="ออกจากระบบ"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="admin-shell-main px-4 pb-6 pt-4 lg:px-5 lg:pb-8">
          <div className="admin-shell-inner mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
