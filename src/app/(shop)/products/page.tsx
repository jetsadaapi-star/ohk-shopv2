import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  ArrowDownUp,
  BadgeCheck,
  BadgePercent,
  Filter,
  MapPin,
  PackageSearch,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { CategoryIcon } from "@/components/category-icon";
import { prisma } from "@/lib/prisma";
import { cn, formatBaht } from "@/lib/utils";

export const dynamic = "force-dynamic";

type ProductSort = "newest" | "popular" | "priceAsc" | "priceDesc" | "rating";

const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: "newest", label: "ใหม่ล่าสุด" },
  { value: "popular", label: "ขายดี" },
  { value: "priceAsc", label: "ราคาต่ำไปสูง" },
  { value: "priceDesc", label: "ราคาสูงไปต่ำ" },
  { value: "rating", label: "คะแนนสูงสุด" },
];

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    zone?: string;
    category?: string;
    search?: string;
    sort?: string;
    minPrice?: string;
    maxPrice?: string;
    otop?: string;
    inStock?: string;
    deal?: string;
  }>;
}) {
  const params = await searchParams;
  const {
    zone,
    category,
    search,
    minPrice,
    maxPrice,
  } = params;
  const sort = isProductSort(params.sort) ? params.sort : "newest";
  const minPriceSatang = parsePriceToSatang(minPrice);
  const maxPriceSatang = parsePriceToSatang(maxPrice);
  const onlyOtop = params.otop === "1";
  const onlyInStock = params.inStock === "1";
  const onlyDeals = params.deal === "1";
  const andFilters: Prisma.ProductWhereInput[] = [];
  if (search) {
    andFilters.push(productSearchWhere(search));
  }
  if (onlyDeals) {
    andFilters.push({
      OR: [
        { discountValue: { gt: 0 } },
        { listPrice: { not: null } },
      ],
    });
  }

  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    approvalStatus: "APPROVED",
    shop: {
      status: "APPROVED",
      ...(zone ? { zone: { slug: zone } } : {}),
      ...(onlyOtop ? { isOtopCertified: true } : {}),
    },
    ...(category && { category: { slug: category } }),
    ...(andFilters.length ? { AND: andFilters } : {}),
    ...(minPriceSatang || maxPriceSatang
      ? {
          basePrice: {
            ...(minPriceSatang ? { gte: minPriceSatang } : {}),
            ...(maxPriceSatang ? { lte: maxPriceSatang } : {}),
          },
        }
      : {}),
    ...(onlyInStock ? { stock: { gt: 0 } } : {}),
  };

  const [products, totalProducts, categories, zones, activeCategory, activeZone, priceRange] =
    await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: orderByForSort(sort),
        take: 48,
        include: {
          images: { take: 1, orderBy: { sortOrder: "asc" } },
          shop: { select: { name: true, isOtopCertified: true, zone: true } },
        },
      }),
      prisma.product.count({ where }),
      prisma.category.findMany({
        where: { parentId: null },
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { products: true } } },
      }),
      prisma.zone.findMany({ orderBy: { sortOrder: "asc" } }),
      category
        ? prisma.category.findUnique({ where: { slug: category } })
        : Promise.resolve(null),
      zone ? prisma.zone.findUnique({ where: { slug: zone } }) : Promise.resolve(null),
      prisma.product.aggregate({
        where: {
          status: "ACTIVE",
          approvalStatus: "APPROVED",
          shop: { status: "APPROVED" },
        },
        _min: { basePrice: true },
        _max: { basePrice: true },
      }),
    ]);

  const title = search
    ? `ผลการค้นหา "${search}"`
    : activeCategory
      ? activeCategory.name
      : activeZone
        ? `สินค้าใน${activeZone.name}`
        : "สินค้าทั้งหมด";
  const subtitleParts = [
    activeCategory?.name,
    activeZone ? `อ.${activeZone.name}` : null,
    onlyOtop ? "ร้าน OTOP รับรอง" : null,
    onlyInStock ? "พร้อมขาย" : null,
    onlyDeals ? "มีโปรโมชัน" : null,
  ].filter(Boolean);
  const activeFilterCount = [
    search,
    category,
    zone,
    minPriceSatang,
    maxPriceSatang,
    onlyOtop,
    onlyInStock,
    onlyDeals,
    sort !== "newest",
  ].filter(Boolean).length;
  const createHref = createProductsHrefFactory(params);
  const minRange = priceRange._min.basePrice ? Math.floor(priceRange._min.basePrice / 100) : 0;
  const maxRange = priceRange._max.basePrice ? Math.ceil(priceRange._max.basePrice / 100) : 0;

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-xl border border-orange-100 bg-white shadow-sm">
        <div className="grid gap-0 lg:grid-cols-[1fr_380px]">
          <div className="bg-[linear-gradient(135deg,#fff7ed_0%,#ffffff_48%,#ecfeff_100%)] p-5 sm:p-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-orange-700">
              <Sparkles className="h-3.5 w-3.5" />
              Product Catalog
            </div>
            <h1 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
              {title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">
              เลือกสินค้า OTOP จากร้านชุมชน คัดกรองตามพื้นที่ ราคา โปรโมชัน และสถานะพร้อมขายได้ในหน้าเดียว
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <SummaryPill label="สินค้า" value={`${totalProducts.toLocaleString()} รายการ`} />
              <SummaryPill label="ช่วงราคา" value={maxRange > 0 ? `${minRange.toLocaleString()}-${maxRange.toLocaleString()} บาท` : "-"} />
              <SummaryPill label="ตัวกรอง" value={`${activeFilterCount.toLocaleString()} รายการ`} />
            </div>
          </div>
          <form
            action="/products"
            className="flex flex-col justify-center gap-3 border-t border-orange-100 bg-neutral-950 p-5 text-white lg:border-l lg:border-t-0"
          >
            <div className="text-sm font-black">ค้นหาเร็ว</div>
            <div className="flex h-11 items-center gap-2 rounded-lg bg-white px-3 text-neutral-900">
              <Search className="h-4 w-4 shrink-0 text-neutral-400" />
              <input
                name="search"
                defaultValue={search}
                placeholder="ชื่อสินค้า ร้านค้า หมวดหมู่..."
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </div>
            {category && <input type="hidden" name="category" value={category} />}
            {zone && <input type="hidden" name="zone" value={zone} />}
            {sort !== "newest" && <input type="hidden" name="sort" value={sort} />}
            {minPrice && <input type="hidden" name="minPrice" value={minPrice} />}
            {maxPrice && <input type="hidden" name="maxPrice" value={maxPrice} />}
            {onlyOtop && <input type="hidden" name="otop" value="1" />}
            {onlyInStock && <input type="hidden" name="inStock" value="1" />}
            {onlyDeals && <input type="hidden" name="deal" value="1" />}
            <button className="inline-flex h-10 items-center justify-center rounded-lg bg-orange-500 px-4 text-sm font-black text-white transition hover:bg-orange-600">
              ค้นหาสินค้า
            </button>
          </form>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[300px_1fr]">
        <aside className="space-y-4">
          <form action="/products" className="rounded-xl border border-neutral-200 bg-white shadow-sm">
            <div className="border-b border-neutral-100 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-black text-neutral-950">
                  <SlidersHorizontal className="h-4 w-4 text-orange-600" />
                  ตัวกรองสินค้า
                </div>
                {activeFilterCount > 0 && (
                  <Link
                    href="/products"
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-bold text-neutral-600 transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    ล้าง
                  </Link>
                )}
              </div>
              <div className="mt-3 flex h-10 items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3">
                <Search className="h-4 w-4 text-neutral-400" />
                <input
                  name="search"
                  defaultValue={search}
                  placeholder="ค้นหา..."
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
              </div>
            </div>

            <div className="space-y-4 p-4">
              <SelectField label="หมวดหมู่" name="category" defaultValue={category ?? ""}>
                <option value="">ทุกหมวดหมู่</option>
                {categories.map((item) => (
                  <option key={item.id} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </SelectField>

              <SelectField label="อำเภอ" name="zone" defaultValue={zone ?? ""}>
                <option value="">ทุกอำเภอ</option>
                {zones.map((item) => (
                  <option key={item.id} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </SelectField>

              <SelectField label="เรียงลำดับ" name="sort" defaultValue={sort}>
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SelectField>

              <div>
                <div className="text-xs font-black uppercase tracking-[0.12em] text-neutral-400">ช่วงราคา</div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input
                    name="minPrice"
                    defaultValue={minPrice}
                    inputMode="numeric"
                    placeholder="ต่ำสุด"
                    className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
                  />
                  <input
                    name="maxPrice"
                    defaultValue={maxPrice}
                    inputMode="numeric"
                    placeholder="สูงสุด"
                    className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <ToggleFilter name="inStock" label="พร้อมขาย มีสต็อก" checked={onlyInStock} />
                <ToggleFilter name="otop" label="ร้าน OTOP รับรอง" checked={onlyOtop} />
                <ToggleFilter name="deal" label="มีโปรโมชัน/ราคาพิเศษ" checked={onlyDeals} />
              </div>

              <button className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-neutral-950 px-4 text-sm font-black text-white transition hover:bg-orange-600">
                <Filter className="h-4 w-4" />
                ใช้ตัวกรอง
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-black text-neutral-900">
              <Filter className="h-4 w-4 text-orange-600" />
              หมวดหมู่
            </div>
            <div className="mt-3 space-y-1">
              <FilterLink href={createHref({ category: null })} active={!category}>
                ทั้งหมด
              </FilterLink>
              {categories.map((item) => (
                <FilterLink
                  key={item.id}
                  href={createHref({ category: item.slug })}
                  active={category === item.slug}
                >
                  <CategoryIcon name={item.iconName} className="h-4 w-4" />
                  <span className="min-w-0 flex-1 truncate">{item.name}</span>
                  <span className="text-[11px] opacity-70">{item._count.products}</span>
                </FilterLink>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-black text-neutral-900">
              <MapPin className="h-4 w-4 text-teal-600" />
              อำเภอ
            </div>
            <div className="mt-3 flex flex-wrap gap-2 lg:block lg:space-y-1">
              <FilterLink href={createHref({ zone: null })} active={!zone}>
                ทุกอำเภอ
              </FilterLink>
              {zones.map((item) => (
                <FilterLink
                  key={item.id}
                  href={createHref({ zone: item.slug })}
                  active={zone === item.slug}
                >
                  {item.name}
                </FilterLink>
              ))}
            </div>
          </div>
        </aside>

        <div className="space-y-4">
          <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-base font-black text-neutral-950">{title}</div>
                  {subtitleParts.map((part) => (
                    <span key={String(part)} className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-bold text-neutral-600">
                      {part}
                    </span>
                  ))}
                </div>
                <div className="mt-1 text-xs text-neutral-500">
                  แสดง {products.length.toLocaleString()} จาก {totalProducts.toLocaleString()} รายการ
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusPill icon={<ArrowDownUp />} label={SORT_OPTIONS.find((option) => option.value === sort)?.label ?? "ใหม่ล่าสุด"} />
                {onlyDeals && <StatusPill icon={<BadgePercent />} label="ดีล" tone="orange" />}
                {onlyOtop && <StatusPill icon={<BadgeCheck />} label="OTOP" tone="green" />}
              </div>
            </div>
          </div>

          {activeFilterCount > 0 && (
            <div className="flex flex-wrap gap-2">
              {search && <ActiveChip href={createHref({ search: null })}>ค้นหา: {search}</ActiveChip>}
              {activeCategory && <ActiveChip href={createHref({ category: null })}>{activeCategory.name}</ActiveChip>}
              {activeZone && <ActiveChip href={createHref({ zone: null })}>อ.{activeZone.name}</ActiveChip>}
              {minPriceSatang && <ActiveChip href={createHref({ minPrice: null })}>เริ่ม {formatBaht(minPriceSatang)}</ActiveChip>}
              {maxPriceSatang && <ActiveChip href={createHref({ maxPrice: null })}>ไม่เกิน {formatBaht(maxPriceSatang)}</ActiveChip>}
              {onlyInStock && <ActiveChip href={createHref({ inStock: null })}>พร้อมขาย</ActiveChip>}
              {onlyOtop && <ActiveChip href={createHref({ otop: null })}>OTOP รับรอง</ActiveChip>}
              {onlyDeals && <ActiveChip href={createHref({ deal: null })}>มีโปรโมชัน</ActiveChip>}
              {sort !== "newest" && <ActiveChip href={createHref({ sort: null })}>เรียง: {SORT_OPTIONS.find((option) => option.value === sort)?.label}</ActiveChip>}
            </div>
          )}

          {products.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center shadow-sm">
              <PackageSearch className="mx-auto h-10 w-10 text-neutral-300" />
              <p className="mt-3 text-sm font-semibold text-neutral-700">
                ไม่พบสินค้าตามเงื่อนไข
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-neutral-500">
                ลองลดช่วงราคา เปลี่ยนหมวดหมู่ หรือปิดตัวกรองโปรโมชันเพื่อดูสินค้าเพิ่มเติม
              </p>
              <Link
                href="/products"
                className="mt-4 inline-flex rounded-lg bg-orange-600 px-4 py-2 text-sm font-bold text-white"
              >
                ดูสินค้าทั้งหมด
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function SelectField({
  label,
  name,
  defaultValue,
  children,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs font-black uppercase tracking-[0.12em] text-neutral-400">{label}</span>
      <select
        name={name}
        defaultValue={defaultValue}
        className="mt-2 h-10 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-800 outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
      >
        {children}
      </select>
    </label>
  );
}

function ToggleFilter({
  name,
  label,
  checked,
}: {
  name: string;
  label: string;
  checked: boolean;
}) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg border border-neutral-200 px-3 text-sm font-semibold text-neutral-700 transition hover:border-orange-200 hover:bg-orange-50">
      <span>{label}</span>
      <input name={name} value="1" type="checkbox" defaultChecked={checked} className="h-4 w-4 accent-orange-600" />
    </label>
  );
}

function SummaryPill({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border border-white bg-white/80 px-3 py-2 shadow-sm">
      <span className="text-[11px] font-bold text-neutral-500">{label}</span>
      <span className="text-sm font-black text-neutral-950">{value}</span>
    </span>
  );
}

function StatusPill({
  icon,
  label,
  tone = "slate",
}: {
  icon: React.ReactNode;
  label: string;
  tone?: "slate" | "orange" | "green";
}) {
  const toneClass = {
    slate: "bg-neutral-100 text-neutral-700",
    orange: "bg-orange-100 text-orange-700",
    green: "bg-emerald-100 text-emerald-700",
  }[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black [&_svg]:h-3.5 [&_svg]:w-3.5", toneClass)}>
      {icon}
      {label}
    </span>
  );
}

function ActiveChip({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-800 transition hover:bg-white"
    >
      {children}
      <span className="text-orange-500">x</span>
    </Link>
  );
}

function FilterLink({
  href,
  active,
  children,
}: {
  href: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition",
        active
          ? "bg-neutral-950 text-white"
          : "text-neutral-600 hover:bg-orange-50 hover:text-orange-700",
      )}
    >
      {children}
    </Link>
  );
}

function isProductSort(value: string | undefined): value is ProductSort {
  return SORT_OPTIONS.some((option) => option.value === value);
}

function parsePriceToSatang(value: string | undefined) {
  if (!value) return undefined;
  const parsed = Number(value.replace(/,/g, ""));
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return Math.round(parsed * 100);
}

function productSearchWhere(search: string): Prisma.ProductWhereInput {
  return {
    OR: [
      { name: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { shop: { name: { contains: search, mode: "insensitive" } } },
      { category: { name: { contains: search, mode: "insensitive" } } },
    ],
  };
}

function orderByForSort(sort: ProductSort): Prisma.ProductOrderByWithRelationInput[] {
  if (sort === "popular") return [{ soldCount: "desc" }, { createdAt: "desc" }];
  if (sort === "priceAsc") return [{ basePrice: "asc" }, { createdAt: "desc" }];
  if (sort === "priceDesc") return [{ basePrice: "desc" }, { createdAt: "desc" }];
  if (sort === "rating") return [{ ratingAvg: "desc" }, { ratingCount: "desc" }, { createdAt: "desc" }];
  return [{ createdAt: "desc" }];
}

function createProductsHrefFactory(params: {
  zone?: string;
  category?: string;
  search?: string;
  sort?: string;
  minPrice?: string;
  maxPrice?: string;
  otop?: string;
  inStock?: string;
  deal?: string;
}) {
  return (overrides: Record<string, string | null | undefined>) => {
    const next = new URLSearchParams();
    const entries = {
      search: params.search,
      category: params.category,
      zone: params.zone,
      sort: params.sort,
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      otop: params.otop,
      inStock: params.inStock,
      deal: params.deal,
      ...overrides,
    };
    for (const [key, value] of Object.entries(entries)) {
      if (value && !(key === "sort" && value === "newest")) {
        next.set(key, value);
      }
    }
    const query = next.toString();
    return query ? `/products?${query}` : "/products";
  };
}
