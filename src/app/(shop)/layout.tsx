import Link from "next/link";
import { MobileBottomMenu } from "@/components/mobile-bottom-menu";
import { SiteHeader } from "@/components/site-header";

export default function ShopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-5 sm:py-7 md:pb-7">
        {children}
      </main>
      <footer className="border-t border-orange-100 bg-white pb-24 md:pb-0">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 text-sm text-neutral-500 md:grid-cols-[1fr_auto]">
          <div>
            <div className="font-black text-neutral-900">
              OHK SHOP — O-TOP ฮักกาฬสินธุ์
            </div>
            <p className="mt-2 max-w-2xl leading-6">
              ตลาดออนไลน์สินค้าชุมชนจังหวัดกาฬสินธุ์ ซื้อขายปลอดภัยผ่านบัญชีกลาง
              พร้อมช่องทางคลิป ไลฟ์ และหน้าร้านสำหรับผู้ขายท้องถิ่น
            </p>
          </div>
          <div className="flex flex-wrap gap-4 md:justify-end">
            <Link href="/seller" className="hover:text-orange-600">
              เปิดร้านค้า
            </Link>
            <Link href="/about" className="hover:text-orange-600">
              เกี่ยวกับเรา
            </Link>
            <Link href="/help" className="hover:text-orange-600">
              ช่วยเหลือ
            </Link>
          </div>
        </div>
      </footer>
      <MobileBottomMenu />
    </>
  );
}
