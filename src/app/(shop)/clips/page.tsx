import Link from "next/link";
import {
  BadgeCheck,
  Eye,
  Heart,
  Play,
  ShoppingBag,
  Sparkles,
  Video,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatBaht } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ClipsPage() {
  const [clips, topProducts, clipCount] = await Promise.all([
    prisma.videoClip.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ viewCount: "desc" }, { createdAt: "desc" }],
      take: 12,
      include: {
        author: { select: { name: true, avatarUrl: true } },
        products: {
          where: {
            product: {
              status: "ACTIVE",
              approvalStatus: "APPROVED",
              shop: { status: "APPROVED" },
            },
          },
          orderBy: { sortOrder: "asc" },
          take: 3,
          include: {
            product: {
              include: {
                images: { take: 1, orderBy: { sortOrder: "asc" } },
                shop: {
                  select: {
                    name: true,
                    isOtopCertified: true,
                    zone: { select: { name: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.product.findMany({
      where: { status: "ACTIVE", approvalStatus: "APPROVED", shop: { status: "APPROVED" } },
      orderBy: [{ soldCount: "desc" }, { createdAt: "desc" }],
      take: 4,
      include: {
        images: { take: 1, orderBy: { sortOrder: "asc" } },
        shop: {
          select: {
            name: true,
            isOtopCertified: true,
            zone: { select: { name: true } },
          },
        },
      },
    }),
    prisma.videoClip.count({ where: { status: "PUBLISHED" } }),
  ]);

  const featuredClip = clips[0];

  return (
    <div className="space-y-6 pb-8">
      <section className="overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_360px] lg:items-end">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-xs font-bold text-amber-200 ring-1 ring-white/15">
              <Video className="h-4 w-4" />
              Clip Shopping
            </div>
            <h1 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">
              คลิปสินค้าปักตะกร้า
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/72 sm:text-base">
              ดูคลิปสั้นจากร้านชุมชน เลือกสินค้าที่ติดในคลิป แล้วไปสั่งซื้อได้ทันที
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <HeroStat label="คลิป" value={clipCount.toLocaleString()} />
            <HeroStat label="ยอดวิว" value={sum(clips.map((clip) => clip.viewCount)).toLocaleString()} />
            <HeroStat label="สินค้า" value={topProducts.length.toLocaleString()} />
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {clips.length > 0
            ? clips.map((clip, index) => <ClipCard key={clip.id} clip={clip} featured={index === 0} />)
            : Array.from({ length: 6 }).map((_, index) => <DemoClipCard key={index} index={index} />)}
        </section>

        <aside className="space-y-4">
          <div className="rounded-lg border border-orange-100 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-orange-600" />
              <h2 className="font-black text-neutral-950">สินค้าขายดีในคลิป</h2>
            </div>
            <div className="mt-4 space-y-3">
              {topProducts.map((product, index) => (
                <Link
                  key={product.id}
                  href={`/product/${product.slug}`}
                  className="group grid grid-cols-[56px_1fr_auto] items-center gap-3 rounded-lg border border-neutral-100 bg-neutral-50 p-2 transition hover:border-orange-200 hover:bg-white"
                >
                  <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg bg-orange-50">
                    {product.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={product.images[0].url} alt={product.name} className="h-full w-full object-cover" />
                    ) : (
                      <ShoppingBag className="h-6 w-6 text-orange-500" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="line-clamp-2 text-sm font-bold text-neutral-900">
                      {product.name}
                    </div>
                    <div className="mt-1 text-xs text-neutral-500">
                      {product.shop.zone.name}
                    </div>
                  </div>
                  <div className="text-right text-sm font-black text-orange-600">
                    #{index + 1}
                  </div>
                </Link>
              ))}
              {topProducts.length === 0 && (
                <div className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center text-sm font-semibold text-neutral-500">
                  ยังไม่มีสินค้าแนะนำ
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {featuredClip && (
        <section className="rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-teal-700">
                Featured Clip
              </p>
              <h2 className="mt-1 text-xl font-black text-neutral-950">
                คลิปที่คนดูเยอะที่สุดตอนนี้
              </h2>
            </div>
            <Link
              href="/products"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-orange-600 px-4 text-sm font-bold text-white hover:bg-orange-700"
            >
              ดูสินค้าทั้งหมด
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}

function ClipCard({
  clip,
  featured,
}: {
  clip: Awaited<ReturnType<typeof prisma.videoClip.findMany>>[number] & {
    author: { name: string; avatarUrl: string | null };
    products: {
      product: {
        slug: string;
        name: string;
        basePrice: number;
        images: { url: string }[];
        shop: {
          name: string;
          isOtopCertified: boolean;
          zone: { name: string };
        };
      };
    }[];
  };
  featured: boolean;
}) {
  return (
    <article className={featured ? "sm:col-span-2 xl:col-span-1" : undefined}>
      <div className="group overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md">
        <div className="relative aspect-[9/14] overflow-hidden bg-gradient-to-br from-neutral-950 via-neutral-800 to-orange-700">
          {clip.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={clip.thumbnailUrl} alt={clip.caption ?? "คลิปสินค้า"} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-white">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/16 backdrop-blur">
                <Play className="h-8 w-8 fill-white text-white" />
              </div>
              <span className="text-sm font-bold text-white/75">คลิปสินค้า</span>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-neutral-950/88 to-transparent p-3 text-white">
            <div className="line-clamp-2 text-sm font-bold">
              {clip.caption ?? "สินค้าแนะนำจากร้านชุมชน"}
            </div>
            <div className="mt-2 flex items-center gap-3 text-xs text-white/72">
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" />
                {clip.viewCount.toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1">
                <Heart className="h-3.5 w-3.5" />
                {clip.likeCount.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
        <div className="p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="truncate text-sm font-black text-neutral-900">
              {clip.author.name}
            </div>
            <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-orange-700">
              ปักตะกร้า
            </span>
          </div>
          <div className="mt-3 space-y-2">
            {clip.products.map(({ product }) => (
              <Link
                key={product.slug}
                href={`/product/${product.slug}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-xs transition hover:bg-orange-50"
              >
                <span className="min-w-0 truncate font-semibold text-neutral-700">
                  {product.name}
                </span>
                <span className="shrink-0 font-black text-orange-600">
                  {formatBaht(product.basePrice)}
                </span>
              </Link>
            ))}
            {clip.products.length === 0 && (
              <div className="rounded-lg bg-neutral-50 px-3 py-2 text-xs font-semibold text-neutral-500">
                ยังไม่ได้ผูกสินค้าในคลิปนี้
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function DemoClipCard({ index }: { index: number }) {
  const titles = ["น้ำพริกปลาร้าทรงเครื่อง", "ผ้าไหมแพรวา", "ข้าวเหนียวเขาวง", "เครื่องจักสานชุมชน"];

  return (
    <article className="overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm">
      <div className="flex aspect-[9/14] flex-col items-center justify-center bg-gradient-to-br from-orange-100 via-amber-50 to-teal-100 px-5 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-orange-600 shadow-sm">
          <Play className="h-8 w-8 fill-orange-600" />
        </div>
        <h2 className="mt-4 text-lg font-black text-neutral-950">
          {titles[index % titles.length]}
        </h2>
        <p className="mt-2 text-sm leading-6 text-neutral-500">
          พื้นที่แสดงคลิปสินค้าเมื่อร้านเริ่มเผยแพร่คอนเทนต์
        </p>
      </div>
      <div className="p-3">
        <div className="flex items-center gap-2 text-sm font-bold text-neutral-800">
          ร้านชุมชน
          <BadgeCheck className="h-4 w-4 text-orange-500" />
        </div>
      </div>
    </article>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/10 p-3 text-center ring-1 ring-white/15">
      <div className="truncate text-2xl font-black">{value}</div>
      <div className="mt-1 truncate text-xs font-semibold text-white/64">{label}</div>
    </div>
  );
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}
