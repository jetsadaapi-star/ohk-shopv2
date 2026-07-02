import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  BadgePercent,
  BadgeCheck,
  Crown,
  Flame,
  Gift,
  MapPin,
  PackageCheck,
  Radio,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Video,
  WalletCards,
  Zap,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatBaht } from "@/lib/utils";
import { CategoryIcon } from "@/components/category-icon";
import { ProductCard, type ProductCardData } from "@/components/product-card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [
    categories,
    zones,
    newProducts,
    bestSellers,
    rankedProducts,
    topShops,
    activeFlashSale,
    productCount,
    shopCount,
  ] = await Promise.all([
    prisma.category.findMany({
      where: { parentId: null },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.zone.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.product.findMany({
      where: { status: "ACTIVE", approvalStatus: "APPROVED", shop: { status: "APPROVED" } },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: {
        images: { take: 1, orderBy: { sortOrder: "asc" } },
        shop: { select: { name: true, isOtopCertified: true, zone: true } },
      },
    }),
    prisma.product.findMany({
      where: { status: "ACTIVE", approvalStatus: "APPROVED", shop: { status: "APPROVED" } },
      orderBy: { soldCount: "desc" },
      take: 6,
      include: {
        images: { take: 1, orderBy: { sortOrder: "asc" } },
        shop: { select: { name: true, isOtopCertified: true, zone: true } },
      },
    }),
    prisma.product.findMany({
      where: { status: "ACTIVE", approvalStatus: "APPROVED", shop: { status: "APPROVED" } },
      orderBy: [{ ratingAvg: "desc" }, { soldCount: "desc" }],
      take: 5,
      include: {
        images: { take: 1, orderBy: { sortOrder: "asc" } },
        shop: { select: { name: true, isOtopCertified: true, zone: true } },
      },
    }),
    prisma.shop.findMany({
      where: { status: "APPROVED" },
      orderBy: [{ ratingAvg: "desc" }, { ratingCount: "desc" }, { createdAt: "desc" }],
      take: 6,
      include: {
        zone: true,
        products: {
          where: { status: "ACTIVE", approvalStatus: "APPROVED" },
          orderBy: { soldCount: "desc" },
          take: 3,
          include: { images: { take: 1, orderBy: { sortOrder: "asc" } } },
        },
        _count: { select: { products: true } },
      },
    }),
    prisma.flashSale.findFirst({
      where: {
        isActive: true,
        startsAt: { lte: new Date() },
        endsAt: { gte: new Date() },
      },
      orderBy: { endsAt: "asc" },
      include: {
        items: {
          orderBy: { soldCount: "desc" },
          take: 6,
        },
      },
    }),
    prisma.product.count({ where: { status: "ACTIVE" } }),
    prisma.shop.count({ where: { status: "APPROVED" } }),
  ]);

  const featuredProduct = bestSellers[0] ?? newProducts[0];
  const flashSaleProductIds = activeFlashSale?.items.map((item) => item.productId) ?? [];
  const flashSaleProducts =
    flashSaleProductIds.length > 0
      ? await prisma.product.findMany({
          where: {
            id: { in: flashSaleProductIds },
            status: "ACTIVE",
            approvalStatus: "APPROVED",
            shop: { status: "APPROVED" },
          },
          include: {
            images: { take: 1, orderBy: { sortOrder: "asc" } },
            shop: { select: { name: true, isOtopCertified: true, zone: true } },
          },
        })
      : [];
  const flashSaleItems =
    activeFlashSale?.items
      .map((item) => {
        const product = flashSaleProducts.find((p) => p.id === item.productId);

        return product ? { ...item, product } : null;
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item)) ?? [];

  return (
    <div className="space-y-8 pb-10">
      <section className="relative overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <Image
          src="/hero-otop-marketplace.png"
          alt="สินค้า OTOP และงานคราฟต์สำหรับ OHK SHOP"
          fill
          priority
          sizes="(min-width: 1280px) 1152px, 100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/92 via-neutral-950/58 to-neutral-950/12" />
        <div className="relative grid min-h-[460px] min-w-0 gap-6 px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-[1.05fr_0.95fr] lg:px-10">
          <div
            className="flex min-w-0 max-w-2xl flex-col justify-center"
            style={{ width: "min(100%, calc(100vw - 4.5rem))" }}
          >
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/20">
                <Flame className="h-3.5 w-3.5 text-amber-300" />
                OTOP Marketplace
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/18 px-3 py-1 text-xs font-semibold text-emerald-50 ring-1 ring-emerald-200/25">
                <ShieldCheck className="h-3.5 w-3.5" />
                ชำระผ่านบัญชีกลาง
              </span>
            </div>

            <h1 className="mt-4 max-w-2xl break-words text-2xl font-black leading-tight tracking-normal text-white sm:text-3xl lg:text-4xl">
              ช้อปสินค้าชุมชน
              <span className="block text-amber-200">สดใหม่ จากกาฬสินธุ์</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/86 sm:text-base">
              คัดสรรสินค้า OTOP จากร้านท้องถิ่น ดูคลิป ดูไลฟ์ ปักตะกร้า
              และจ่ายเงินอย่างมั่นใจในที่เดียว
            </p>

            <form
              action="/products"
              className="mt-6 flex w-full max-w-xl items-center gap-2 rounded-lg bg-white p-2 shadow-lg shadow-neutral-950/20"
              style={{ width: "min(100%, calc(100vw - 4.5rem))" }}
            >
              <Search className="ml-2 h-5 w-5 shrink-0 text-neutral-400" />
              <input
                name="search"
                placeholder="ค้นหาข้าวเหนียว ผ้าไหม น้ำพริก งานคราฟต์..."
                className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-400"
              />
              <button className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-orange-600 px-3 text-sm font-bold text-white transition hover:bg-orange-700 sm:gap-2 sm:px-4">
                <span className="hidden sm:inline">ค้นหา</span>
                <span className="sm:hidden">ค้น</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div
              className="mt-6 grid max-w-xl grid-cols-[repeat(3,minmax(0,1fr))] gap-2"
              style={{ width: "min(100%, calc(100vw - 4.5rem))" }}
            >
              <HeroStat value={`${productCount}+`} label="สินค้า" />
              <HeroStat value={`${shopCount}+`} label="ร้านชุมชน" />
              <HeroStat value="18" label="อำเภอ" />
            </div>
          </div>

          <div className="flex min-w-0 items-end lg:justify-end">
            <div
              className="grid max-w-full gap-3 sm:grid-cols-2 lg:max-w-sm lg:grid-cols-1"
              style={{ width: "min(100%, calc(100vw - 4.5rem))" }}
            >
              {featuredProduct ? (
                <Link
                  href={`/product/${featuredProduct.slug}`}
                  className="group overflow-hidden rounded-lg bg-white/92 text-neutral-900 shadow-xl shadow-neutral-950/20 ring-1 ring-white/50 backdrop-blur transition hover:-translate-y-0.5 hover:bg-white"
                >
                  <div className="grid grid-cols-[112px_1fr] gap-3 p-3">
                    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-orange-50">
                      {featuredProduct.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={featuredProduct.images[0].url}
                          alt={featuredProduct.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <ShoppingBag className="h-10 w-10 text-orange-500" />
                      )}
                    </div>
                    <div className="min-w-0 py-1">
                      <div className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        <Zap className="h-3 w-3 fill-amber-500 text-amber-500" />
                        ดีลแนะนำ
                      </div>
                      <h2 className="mt-2 line-clamp-2 text-sm font-bold leading-5 text-neutral-900">
                        {featuredProduct.name}
                      </h2>
                      <p className="mt-1 text-lg font-black text-orange-600">
                        {formatBaht(featuredProduct.basePrice)}
                      </p>
                      <div className="mt-1 flex items-center gap-1 text-xs text-neutral-500">
                        <MapPin className="h-3.5 w-3.5 text-teal-600" />
                        <span className="truncate">
                          {featuredProduct.shop.zone.name}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              ) : (
                <div className="rounded-lg bg-white/92 p-4 text-neutral-900 shadow-xl shadow-neutral-950/20 ring-1 ring-white/50">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-100">
                      <ShoppingBag className="h-6 w-6 text-orange-600" />
                    </div>
                    <div>
                      <div className="text-sm font-bold">
                        พร้อมเปิดหน้าร้านแรก
                      </div>
                      <div className="text-xs text-neutral-500">
                        เพิ่มสินค้าแล้วจะโชว์ดีลเด่นตรงนี้
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <QuickLink
                  href="/clips"
                  icon={<Video />}
                  title="คลิปสินค้า"
                  desc="ดูแล้วช้อป"
                  tone="teal"
                />
                <QuickLink
                  href="/live"
                  icon={<Radio />}
                  title="ไลฟ์สด"
                  desc="ปักตะกร้า"
                  tone="rose"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Feature
          icon={<ShieldCheck />}
          title="จ่ายเงินปลอดภัย"
          desc="ผ่านบัญชีกลางของระบบ"
          tone="orange"
        />
        <Feature
          icon={<Truck />}
          title="ส่งถึงบ้าน"
          desc="รองรับการจัดส่งจากร้านท้องถิ่น"
          tone="teal"
        />
        <Feature
          icon={<BadgeCheck />}
          title="ร้านผ่านการรับรอง"
          desc="เลือกซื้อจากผู้ขายที่ตรวจสอบได้"
          tone="emerald"
        />
        <Feature
          icon={<Gift />}
          title="สะสมแต้ม"
          desc="ซื้อซ้ำคุ้มกว่าเดิม"
          tone="violet"
        />
      </section>

      <section className="overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[290px_1fr] lg:p-6">
          <div className="flex flex-col justify-between rounded-lg bg-gradient-to-br from-orange-500 via-rose-500 to-fuchsia-600 p-5">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 text-xs font-bold ring-1 ring-white/25">
                <Zap className="h-3.5 w-3.5 fill-amber-200 text-amber-200" />
                Flash Sale
              </div>
              <h2 className="mt-4 text-xl font-black leading-tight">
                แฟลชเซล
                <span className="block text-amber-100">ราคาพิเศษ</span>
              </h2>
              <p className="mt-3 text-sm leading-6 text-white/82">
                {activeFlashSale
                  ? `${activeFlashSale.name} สิ้นสุด ${formatSaleDate(
                      activeFlashSale.endsAt,
                    )}`
                  : "ยังไม่มีแคมเปญที่เปิดอยู่ แสดงดีลขายดีแทนชั่วคราว"}
              </p>
            </div>
            <Link
              href="/products"
              className="mt-5 inline-flex items-center gap-1 text-sm font-black text-white"
            >
              ดูดีลทั้งหมด
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {flashSaleItems.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              {flashSaleItems.map((item) => (
                <FlashSaleCard
                  key={item.id}
                  product={item.product}
                  salePrice={item.salePrice}
                  stockLimit={item.stockLimit}
                  soldCount={item.soldCount}
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              {bestSellers.slice(0, 6).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  className="border-white/10 bg-white text-neutral-900"
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader
          eyebrow="เลือกเร็ว"
          title="หมวดหมู่ยอดนิยม"
          desc="เข้าโซนสินค้าที่ต้องการได้ทันที"
          href="/products"
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {categories.map((category, index) => (
            <Link
              key={category.id}
              href={`/products?category=${category.slug}`}
              className="group rounded-lg border border-neutral-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md"
            >
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-lg ${categoryTone(
                  index,
                )}`}
              >
                <CategoryIcon name={category.iconName} className="h-5 w-5" />
              </span>
              <span className="mt-3 block min-h-9 text-sm font-semibold leading-snug text-neutral-800">
                {category.name}
              </span>
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-orange-600">
                เลือกซื้อ
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm sm:p-5">
          <SectionHeader
            eyebrow="Top Shops"
            title="ร้านค้าอันดับ"
            desc="ร้านที่คะแนนดีและมีสินค้าให้เลือกซื้อ"
          />
          {topShops.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {topShops.map((shop, index) => (
                <ShopRankCard key={shop.id} shop={shop} rank={index + 1} />
              ))}
            </div>
          ) : (
            <EmptyHint />
          )}
        </div>

        <div className="space-y-4 rounded-lg bg-gradient-to-br from-teal-50 via-white to-orange-50 p-4 ring-1 ring-teal-100 sm:p-5">
          <SectionHeader
            eyebrow="Product Ranking"
            title="อันดับสินค้า"
            desc="จัดอันดับจากคะแนนและยอดขาย"
            href="/products"
          />
          {rankedProducts.length > 0 ? (
            <div className="space-y-2">
              {rankedProducts.map((product, index) => (
                <RankedProductRow
                  key={product.id}
                  product={product}
                  rank={index + 1}
                />
              ))}
            </div>
          ) : (
            <EmptyHint />
          )}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="rounded-lg bg-gradient-to-br from-orange-50 via-amber-50 to-white p-4 ring-1 ring-orange-100 sm:p-5">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">
                Best Sellers
              </p>
              <h2 className="mt-1 flex items-center gap-2 text-xl font-black text-neutral-900">
                <Flame className="h-6 w-6 fill-orange-500 text-orange-500" />
                สินค้าขายดี
              </h2>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-sm font-bold text-orange-700 hover:text-orange-800"
            >
              ดูสินค้าทั้งหมด
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {bestSellers.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {bestSellers.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <EmptyHint />
          )}
        </div>

        <aside className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <PromoPanel
            icon={<BadgePercent />}
            title="ดีลชุมชนประจำสัปดาห์"
            desc="รวมสินค้าแนะนำ ราคาเข้าถึงง่าย จากร้าน OTOP ที่เปิดขายแล้ว"
            href="/products"
            cta="ไปดูดีล"
            tone="yellow"
          />
          <PromoPanel
            icon={<WalletCards />}
            title="เปิดร้านขายสินค้า"
            desc="ให้ร้านท้องถิ่นเริ่มขายออนไลน์ รับออเดอร์ และติดตามยอดขายได้"
            href="/seller/register"
            cta="สมัครร้านค้า"
            tone="green"
          />
        </aside>
      </section>

      <section className="space-y-4">
        <SectionHeader
          eyebrow="Local Zones"
          title="เลือกซื้อตามอำเภอ"
          desc="ค้นหาร้านใกล้บ้าน หรือเลือกของดีจากพื้นที่ที่ชอบ"
        />
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar md:grid md:grid-cols-4 md:overflow-visible lg:grid-cols-6 xl:grid-cols-9">
          {zones.map((zone) => (
            <Link
              key={zone.id}
              href={`/products?zone=${zone.slug}`}
              className="inline-flex h-11 min-w-36 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-700 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 md:min-w-0"
            >
              <MapPin className="h-4 w-4 shrink-0 text-teal-600" />
              <span className="truncate">{zone.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader
          eyebrow="New Arrivals"
          title="สินค้ามาใหม่"
          desc="สินค้าใหม่จากร้านค้าชุมชน อัปเดตล่าสุดบน OHK SHOP"
          href="/products"
        />
        {newProducts.length === 0 ? (
          <EmptyHint />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {newProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-lg bg-white/12 px-3 py-3 ring-1 ring-white/18 backdrop-blur">
      <div className="text-lg font-black text-white sm:text-xl">{value}</div>
      <div className="mt-0.5 text-xs font-medium text-white/72">{label}</div>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  title,
  desc,
  tone,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  desc: string;
  tone: "teal" | "rose";
}) {
  const toneClass =
    tone === "teal"
      ? "bg-teal-500 text-white hover:bg-teal-600"
      : "bg-rose-500 text-white hover:bg-rose-600";

  return (
    <Link
      href={href}
      className={`rounded-lg p-4 shadow-lg shadow-neutral-950/15 transition hover:-translate-y-0.5 ${toneClass}`}
    >
      <span className="[&_svg]:h-6 [&_svg]:w-6">{icon}</span>
      <span className="mt-3 block text-sm font-black">{title}</span>
      <span className="mt-0.5 block text-xs text-white/80">{desc}</span>
    </Link>
  );
}

function Feature({
  icon,
  title,
  desc,
  tone,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  tone: "orange" | "teal" | "emerald" | "violet";
}) {
  const tones = {
    orange: "bg-orange-100 text-orange-700",
    teal: "bg-teal-100 text-teal-700",
    emerald: "bg-emerald-100 text-emerald-700",
    violet: "bg-violet-100 text-violet-700",
  };

  return (
    <div className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${tones[tone]} [&_svg]:h-5 [&_svg]:w-5`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <div className="truncate text-sm font-black text-neutral-900">
          {title}
        </div>
        <div className="mt-0.5 truncate text-xs text-neutral-500">{desc}</div>
      </div>
    </div>
  );
}

function SectionHeader({
  eyebrow,
  title,
  desc,
  href,
}: {
  eyebrow: string;
  title: string;
  desc: string;
  href?: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-700">
          {eyebrow}
        </p>
        <h2 className="mt-1 text-xl font-black text-neutral-900">{title}</h2>
        <p className="mt-1 text-sm text-neutral-500">{desc}</p>
      </div>
      {href && (
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-sm font-bold text-orange-700 hover:text-orange-800"
        >
          ดูทั้งหมด
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

function PromoPanel({
  icon,
  title,
  desc,
  href,
  cta,
  tone,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  href: string;
  cta: string;
  tone: "yellow" | "green";
}) {
  const toneClass =
    tone === "yellow"
      ? "from-yellow-300 via-amber-200 to-orange-200 text-neutral-950"
      : "from-emerald-300 via-teal-200 to-cyan-200 text-neutral-950";

  return (
    <Link
      href={href}
      className={`group flex min-h-44 flex-col justify-between rounded-lg bg-gradient-to-br p-5 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-md ${toneClass}`}
    >
      <div>
        <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/65 text-neutral-900 shadow-sm [&_svg]:h-5 [&_svg]:w-5">
          {icon}
        </span>
        <h3 className="mt-4 text-lg font-black leading-tight">{title}</h3>
        <p className="mt-2 text-sm leading-6 text-neutral-700">{desc}</p>
      </div>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-black">
        {cta}
        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

function FlashSaleCard({
  product,
  salePrice,
  stockLimit,
  soldCount,
}: {
  product: ProductCardData;
  salePrice: number;
  stockLimit: number;
  soldCount: number;
}) {
  const progress =
    stockLimit > 0 ? Math.min(100, Math.round((soldCount / stockLimit) * 100)) : 0;

  return (
    <Link
      href={`/product/${product.slug}`}
      className="group flex min-h-full flex-col overflow-hidden rounded-lg bg-white text-neutral-900 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-gradient-to-br from-orange-50 to-rose-50">
        <span className="absolute left-2 top-2 z-10 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white">
          FLASH
        </span>
        {product.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.images[0].url}
            alt={product.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <ShoppingBag className="h-10 w-10 text-orange-500" />
        )}
      </div>
      <div className="flex flex-1 flex-col p-3">
        <h3 className="line-clamp-2 min-h-10 text-sm font-bold leading-5">
          {product.name}
        </h3>
        <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
          <span className="text-lg font-black text-rose-600">
            {formatBaht(salePrice)}
          </span>
          <span className="text-[11px] text-neutral-400 line-through">
            {formatBaht(product.basePrice)}
          </span>
        </div>
        <div className="mt-auto pt-3">
          <div className="h-2 overflow-hidden rounded-full bg-rose-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-500 to-rose-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-1 text-[11px] font-semibold text-neutral-500">
            ขายแล้ว {soldCount}/{stockLimit}
          </div>
        </div>
      </div>
    </Link>
  );
}

function ShopRankCard({
  shop,
  rank,
}: {
  rank: number;
  shop: {
    name: string;
    slug: string;
    description: string | null;
    logoUrl: string | null;
    isOtopCertified: boolean;
    ratingAvg: number;
    ratingCount: number;
    zone: { name: string; slug: string };
    products: { name: string; slug: string; images: { url: string }[] }[];
    _count: { products: number };
  };
}) {
  return (
    <Link
      href={`/products?zone=${shop.zone.slug}`}
      className="group rounded-lg border border-neutral-200 bg-neutral-50 p-3 transition hover:-translate-y-0.5 hover:border-orange-200 hover:bg-white hover:shadow-md"
    >
      <div className="flex items-start gap-3">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-orange-100 to-teal-100">
          {shop.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shop.logoUrl} alt={shop.name} className="h-full w-full object-cover" />
          ) : (
            <StoreIconFallback />
          )}
          <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-neutral-950 text-[11px] font-black text-white">
            {rank}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <h3 className="truncate text-sm font-black text-neutral-900">
              {shop.name}
            </h3>
            {shop.isOtopCertified && (
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-orange-500" />
            )}
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-neutral-500">
            <span className="flex items-center gap-0.5">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {shop.ratingAvg.toFixed(1)}
            </span>
            <span>{shop.ratingCount} รีวิว</span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-neutral-500">
            <MapPin className="h-3 w-3 text-teal-600" />
            <span className="truncate">{shop.zone.name}</span>
          </div>
        </div>
      </div>
      <p className="mt-3 line-clamp-2 min-h-10 text-xs leading-5 text-neutral-500">
        {shop.description ?? "ร้านค้าชุมชนบน OHK SHOP พร้อมสินค้า OTOP ให้เลือกซื้อ"}
      </p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex -space-x-2">
          {shop.products.slice(0, 3).map((product) => (
            <span
              key={product.slug}
              className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-orange-50"
              title={product.name}
            >
              {product.images[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={product.images[0].url}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ShoppingBag className="h-4 w-4 text-orange-500" />
              )}
            </span>
          ))}
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-700">
          {shop._count.products} สินค้า
          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

function RankedProductRow({
  product,
  rank,
}: {
  product: ProductCardData;
  rank: number;
}) {
  const rankClass =
    rank === 1
      ? "bg-amber-400 text-neutral-950"
      : rank === 2
        ? "bg-neutral-300 text-neutral-950"
        : rank === 3
          ? "bg-orange-300 text-neutral-950"
          : "bg-neutral-900 text-white";

  return (
    <Link
      href={`/product/${product.slug}`}
      className="group grid grid-cols-[auto_64px_1fr] items-center gap-3 rounded-lg border border-neutral-200 bg-white p-2.5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"
    >
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-black ${rankClass}`}
      >
        {rank}
      </span>
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-orange-50">
        {product.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.images[0].url}
            alt={product.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <ShoppingBag className="h-7 w-7 text-orange-500" />
        )}
      </div>
      <div className="min-w-0">
        <h3 className="truncate text-sm font-black text-neutral-900">
          {product.name}
        </h3>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-neutral-500">
          <span className="flex items-center gap-0.5">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {product.ratingAvg.toFixed(1)}
          </span>
          <span>ขายแล้ว {product.soldCount}</span>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="font-black text-orange-600">
            {formatBaht(product.basePrice)}
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-teal-600 transition group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
}

function StoreIconFallback() {
  return (
    <span className="flex h-full w-full items-center justify-center text-orange-600">
      <Crown className="h-6 w-6" />
    </span>
  );
}

function EmptyHint() {
  return (
    <div className="rounded-lg border border-dashed border-neutral-300 bg-white p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
        <PackageCheck className="h-6 w-6" />
      </div>
      <p className="mt-3 text-sm font-semibold text-neutral-700">
        ยังไม่มีสินค้าในระบบ
      </p>
      <p className="mt-1 text-xs text-neutral-500">
        รัน{" "}
        <code className="rounded bg-neutral-100 px-1.5 py-0.5">
          npm run db:seed
        </code>{" "}
        เพื่อเพิ่มข้อมูลตัวอย่าง
      </p>
    </div>
  );
}

function categoryTone(index: number) {
  const tones = [
    "bg-orange-100 text-orange-700",
    "bg-teal-100 text-teal-700",
    "bg-amber-100 text-amber-700",
    "bg-emerald-100 text-emerald-700",
    "bg-rose-100 text-rose-700",
    "bg-violet-100 text-violet-700",
    "bg-cyan-100 text-cyan-700",
    "bg-lime-100 text-lime-700",
  ];

  return tones[index % tones.length];
}

function formatSaleDate(date: Date) {
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
