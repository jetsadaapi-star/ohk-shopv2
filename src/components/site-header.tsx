import Link from "next/link";
import {
  BadgePercent,
  Radio,
  Search,
  ShoppingCart,
  Store,
  User,
  Video,
} from "lucide-react";
import { auth } from "@/server/auth";

export async function SiteHeader() {
  const session = await auth();

  return (
    <header className="sticky top-0 z-40 border-b border-orange-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
        <div className="flex items-center justify-between gap-3 lg:contents">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 to-amber-400 text-white shadow-sm">
              <Store className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <div className="text-base font-black text-neutral-950">
                OHK SHOP
              </div>
              <div className="text-[10px] font-semibold text-orange-600">
                O-TOP ฮักกาฬสินธุ์
              </div>
            </div>
          </Link>

          <Link
            href="/products"
            className="hidden items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 md:inline-flex"
          >
            <BadgePercent className="h-3.5 w-3.5" />
            ดีลวันนี้
          </Link>
        </div>

        <form action="/products" className="relative order-3 flex-1 lg:order-none">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            name="search"
            placeholder="ค้นหาสินค้า OTOP, ร้านค้า, อำเภอ..."
            className="h-11 w-full rounded-lg border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-3 text-sm text-neutral-800 outline-none transition focus:border-orange-300 focus:bg-white focus:ring-2 focus:ring-orange-100"
          />
        </form>

        <nav className="ml-auto hidden shrink-0 items-center gap-0.5 md:flex sm:gap-1">
          <HeaderLink
            href="/clips"
            icon={<Video className="h-5 w-5" />}
            label="คลิป"
          />
          <HeaderLink
            href="/live"
            icon={<Radio className="h-5 w-5" />}
            label="ไลฟ์"
          />
          <HeaderLink
            href="/cart"
            icon={<ShoppingCart className="h-5 w-5" />}
            label="ตะกร้า"
          />
          <HeaderLink
            href={session ? "/account" : "/login"}
            icon={<User className="h-5 w-5" />}
            label={
              session
                ? session.user.name?.split(" ")[0] ?? "บัญชี"
                : "เข้าสู่ระบบ"
            }
          />
        </nav>
      </div>
    </header>
  );
}

function HeaderLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex h-10 min-w-10 flex-col items-center justify-center rounded-lg px-1.5 text-[10px] font-semibold text-neutral-600 transition hover:bg-orange-50 hover:text-orange-700 sm:h-11 sm:min-w-11 sm:px-2"
    >
      {icon}
      <span className="mt-0.5 hidden sm:block">{label}</span>
    </Link>
  );
}
