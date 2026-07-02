import Link from "next/link";
import {
  Eye,
  Heart,
  Play,
  Radio,
  ShoppingBag,
  Video,
} from "lucide-react";
import { SellerContentActions } from "@/components/seller-content-actions";
import { SellerClipActions, SellerLiveActions } from "@/components/seller-content-item-actions";
import { Card } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { formatBaht } from "@/lib/utils";
import { auth } from "@/server/auth";

export const dynamic = "force-dynamic";

const CONTENT_STATUS = {
  PROCESSING: { label: "กำลังประมวลผล", className: "bg-amber-100 text-amber-700" },
  PUBLISHED: { label: "เผยแพร่แล้ว", className: "bg-emerald-100 text-emerald-700" },
  REMOVED: { label: "ถูกนำออก", className: "bg-red-100 text-red-700" },
};

const LIVE_STATUS = {
  SCHEDULED: { label: "รอเริ่ม", className: "bg-amber-100 text-amber-700" },
  LIVE: { label: "กำลังไลฟ์", className: "bg-red-100 text-red-700" },
  ENDED: { label: "จบแล้ว", className: "bg-neutral-100 text-neutral-600" },
};

export default async function SellerContentPage() {
  const session = await auth();
  const [shop, clips, lives, products] = await Promise.all([
    prisma.shop.findUnique({
      where: { ownerId: session!.user.id },
      select: { id: true, name: true },
    }),
    prisma.videoClip.findMany({
      where: { authorId: session!.user.id },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: {
        products: {
          take: 3,
          include: {
            product: {
              select: {
                id: true,
                slug: true,
                name: true,
                basePrice: true,
                images: { take: 1, orderBy: { sortOrder: "asc" } },
              },
            },
          },
        },
      },
    }),
    prisma.liveStream.findMany({
      where: { hostId: session!.user.id },
      orderBy: [{ status: "asc" }, { scheduledAt: "desc" }, { createdAt: "desc" }],
      take: 8,
      include: {
        products: {
          take: 4,
          include: {
            product: {
              select: {
                id: true,
                slug: true,
                name: true,
                basePrice: true,
                images: { take: 1, orderBy: { sortOrder: "asc" } },
              },
            },
          },
        },
      },
    }),
    prisma.product.findMany({
      where: {
        shop: { ownerId: session!.user.id },
        status: { in: ["ACTIVE", "DRAFT"] },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
            id: true,
        slug: true,
        name: true,
        basePrice: true,
        images: { take: 1, orderBy: { sortOrder: "asc" } },
      },
    }),
  ]);

  const totalViews = clips.reduce((total, clip) => total + clip.viewCount, 0);
  const totalLikes = clips.reduce((total, clip) => total + clip.likeCount, 0);
  const liveNow = lives.filter((live) => live.status === "LIVE").length;

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
              Content Studio
            </p>
            <h1 className="mt-2 text-3xl font-black">คลิป / ไลฟ์ของร้าน</h1>
            <p className="mt-2 text-sm text-white/70">
              วางแผนคอนเทนต์ขายสินค้า ผูกสินค้าเข้ากับคลิป และเตรียมไลฟ์หน้าร้าน
            </p>
          </div>
          <span className="w-fit rounded-full bg-white/12 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/15">
            {shop?.name ?? "ร้านค้าของฉัน"}
          </span>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric icon={<Video />} label="คลิปทั้งหมด" value={clips.length.toLocaleString()} tone="orange" />
        <Metric icon={<Eye />} label="ยอดวิวรวม" value={totalViews.toLocaleString()} tone="teal" />
        <Metric icon={<Heart />} label="ถูกใจรวม" value={totalLikes.toLocaleString()} tone="rose" />
        <Metric icon={<Radio />} label="กำลังไลฟ์" value={liveNow.toLocaleString()} tone="red" />
      </div>

      <SellerContentActions products={products.map((product) => ({ id: product.id, name: product.name }))} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="space-y-4">
          <SectionTitle icon={<Video />} title="คลิปล่าสุด" meta={`${clips.length} รายการ`} />
          {clips.length === 0 ? (
            <EmptyPanel
              icon={<Play />}
              title="ยังไม่มีคลิปของร้าน"
              desc="เมื่ออัปโหลดหรือสร้างคลิป รายการจะแสดงพร้อมยอดวิวและสินค้าที่ผูกไว้"
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {clips.map((clip) => (
                <Card key={clip.id} className="overflow-hidden">
                  <div className="grid grid-cols-[112px_1fr] gap-3 p-3">
                    <div className="relative flex aspect-[9/14] items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-neutral-950 via-neutral-800 to-orange-700 text-white">
                      {clip.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={clip.thumbnailUrl} alt={clip.caption ?? "คลิปสินค้า"} className="h-full w-full object-cover" />
                      ) : (
                        <Play className="h-8 w-8 fill-white" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${CONTENT_STATUS[clip.status].className}`}>
                        {CONTENT_STATUS[clip.status].label}
                      </span>
                      <h2 className="mt-2 line-clamp-2 text-sm font-black text-neutral-950">
                        {clip.caption ?? "คลิปสินค้า"}
                      </h2>
                      <div className="mt-2 flex gap-3 text-xs font-semibold text-neutral-500">
                        <span>{clip.viewCount.toLocaleString()} วิว</span>
                        <span>{clip.likeCount.toLocaleString()} ถูกใจ</span>
                      </div>
                      <div className="mt-3 space-y-1.5">
                        {clip.products.map(({ product }) => (
                          <Link
                            key={product.slug}
                            href={`/product/${product.slug}`}
                            className="block truncate rounded-lg bg-neutral-50 px-2 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-orange-50"
                          >
                            {product.name}
                          </Link>
                        ))}
                      </div>
                      <SellerClipActions
                        clip={{
                          id: clip.id,
                          caption: clip.caption,
                          thumbnailUrl: clip.thumbnailUrl,
                          status: clip.status,
                          productIds: clip.products.map(({ product }) => product.id),
                        }}
                        products={products.map((product) => ({ id: product.id, name: product.name }))}
                      />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <SectionTitle icon={<Radio />} title="ไลฟ์ของร้าน" meta={`${lives.length} รายการ`} />
          <Card className="divide-y divide-neutral-100 overflow-hidden">
            {lives.length > 0 ? (
              lives.map((live) => (
                <div key={live.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="line-clamp-2 text-sm font-black text-neutral-950">
                        {live.title}
                      </h2>
                      <p className="mt-1 text-xs text-neutral-500">
                        {live.scheduledAt ? live.scheduledAt.toLocaleDateString("th-TH") : "ไม่ระบุเวลา"}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${LIVE_STATUS[live.status].className}`}>
                      {LIVE_STATUS[live.status].label}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-3 text-xs font-semibold text-neutral-500">
                    <span>{live.viewerCount.toLocaleString()} ผู้ชม</span>
                    <span>{live.products.length} สินค้า</span>
                  </div>
                  <SellerLiveActions
                    live={{
                      id: live.id,
                      title: live.title,
                      scheduledAt: live.scheduledAt,
                      status: live.status,
                      productIds: live.products.map(({ product }) => product.id),
                    }}
                    products={products.map((product) => ({ id: product.id, name: product.name }))}
                  />
                </div>
              ))
            ) : (
              <div className="p-6">
                <EmptyPanel
                  compact
                  icon={<Radio />}
                  title="ยังไม่มีไลฟ์"
                  desc="กำหนดการไลฟ์ของร้านจะแสดงตรงนี้"
                />
              </div>
            )}
          </Card>

          <SectionTitle icon={<ShoppingBag />} title="สินค้าพร้อมผูก" meta={`${products.length} รายการ`} />
          <Card className="space-y-2 p-3">
            {products.map((product) => (
              <Link
                key={product.slug}
                href={`/product/${product.slug}`}
                className="grid grid-cols-[48px_1fr] gap-3 rounded-lg p-2 transition hover:bg-orange-50"
              >
                <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-orange-50">
                  {product.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={product.images[0].url} alt={product.name} className="h-full w-full object-cover" />
                  ) : (
                    <ShoppingBag className="h-5 w-5 text-orange-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-neutral-900">
                    {product.name}
                  </div>
                  <div className="mt-1 text-xs font-black text-orange-600">
                    {formatBaht(product.basePrice)}
                  </div>
                </div>
              </Link>
            ))}
            {products.length === 0 && (
              <p className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50 p-5 text-center text-sm font-semibold text-neutral-500">
                ยังไม่มีสินค้าในร้าน
              </p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "orange" | "teal" | "rose" | "red";
}) {
  const toneClass = {
    orange: "bg-orange-100 text-orange-700",
    teal: "bg-teal-100 text-teal-700",
    rose: "bg-rose-100 text-rose-700",
    red: "bg-red-100 text-red-700",
  }[tone];

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-xs font-bold text-neutral-500">{label}</div>
          <div className="mt-1 truncate text-2xl font-black text-neutral-950">{value}</div>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${toneClass} [&_svg]:h-5 [&_svg]:w-5`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

function SectionTitle({
  icon,
  title,
  meta,
}: {
  icon: React.ReactNode;
  title: string;
  meta: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-100 text-orange-700 [&_svg]:h-4 [&_svg]:w-4">
          {icon}
        </div>
        <h2 className="font-black text-neutral-950">{title}</h2>
      </div>
      <span className="text-xs font-bold text-neutral-500">{meta}</span>
    </div>
  );
}

function EmptyPanel({
  icon,
  title,
  desc,
  compact = false,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center rounded-lg border border-dashed border-neutral-200 bg-white text-center ${compact ? "p-5" : "p-10"}`}>
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400 [&_svg]:h-6 [&_svg]:w-6">
        {icon}
      </div>
      <h2 className="mt-3 font-black text-neutral-950">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-neutral-500">{desc}</p>
    </div>
  );
}
