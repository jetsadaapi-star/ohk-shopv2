import Link from "next/link";
import {
  CalendarClock,
  MessageCircle,
  Play,
  Radio,
  ShoppingBag,
  Signal,
  Star,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatBaht } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LivePage() {
  const [streams, products] = await Promise.all([
    prisma.liveStream.findMany({
      orderBy: [
        { status: "asc" },
        { scheduledAt: "asc" },
        { createdAt: "desc" },
      ],
      take: 12,
      include: {
        host: { select: { name: true, avatarUrl: true } },
        products: {
          where: {
            product: {
              status: "ACTIVE",
              approvalStatus: "APPROVED",
              shop: { status: "APPROVED" },
            },
          },
          orderBy: [{ isPinned: "desc" }, { sortOrder: "asc" }],
          take: 4,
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
      orderBy: [{ ratingAvg: "desc" }, { soldCount: "desc" }],
      take: 6,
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
  ]);

  const liveNow = streams.filter((stream) => stream.status === "LIVE");
  const scheduled = streams.filter((stream) => stream.status === "SCHEDULED");
  const heroStream = liveNow[0] ?? scheduled[0] ?? streams[0];

  return (
    <div className="space-y-6 pb-8">
      <section className="overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <div className="grid min-h-[420px] gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_420px] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-red-500/18 px-3 py-1 text-xs font-bold text-red-100 ring-1 ring-red-200/20">
              <Radio className="h-4 w-4" />
              Live Commerce
            </div>
            <h1 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">
              ไลฟ์สดปักตะกร้า
              <span className="block text-amber-200">จากร้าน OTOP</span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/72 sm:text-base">
              เลือกดูไลฟ์ร้านค้า แชตกับผู้ขาย และกดดูสินค้าที่ปักไว้ระหว่างไลฟ์
            </p>
            <div className="mt-6 grid max-w-lg grid-cols-3 gap-2">
              <HeroStat label="กำลังไลฟ์" value={liveNow.length.toLocaleString()} />
              <HeroStat label="รอเริ่ม" value={scheduled.length.toLocaleString()} />
              <HeroStat label="ผู้ชม" value={sum(streams.map((item) => item.viewerCount)).toLocaleString()} />
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-white/12 bg-white/8 shadow-2xl shadow-neutral-950/30">
            <div className="relative aspect-video bg-gradient-to-br from-red-700 via-neutral-900 to-orange-700">
              <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-black text-white">
                <Signal className="h-3.5 w-3.5" />
                {heroStream?.status === "LIVE" ? "LIVE" : "SCHEDULE"}
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/18 text-white backdrop-blur">
                  <Play className="h-8 w-8 fill-white" />
                </div>
              </div>
            </div>
            <div className="p-4">
              <h2 className="line-clamp-2 text-lg font-black">
                {heroStream?.title ?? "เวทีไลฟ์สำหรับร้านชุมชน"}
              </h2>
              <div className="mt-2 flex items-center gap-3 text-sm text-white/64">
                <span>{heroStream?.host.name ?? "OHK SHOP"}</span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {(heroStream?.viewerCount ?? 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="space-y-4">
          <SectionHeader icon={<Radio />} title="รายการไลฟ์" desc="ไลฟ์ที่กำลังออกอากาศและกำหนดการถัดไป" />
          <div className="grid gap-4 md:grid-cols-2">
            {streams.length > 0
              ? streams.map((stream) => <LiveCard key={stream.id} stream={stream} />)
              : Array.from({ length: 4 }).map((_, index) => <DemoLiveCard key={index} index={index} />)}
          </div>
        </section>

        <aside className="space-y-4">
          <SectionHeader icon={<ShoppingBag />} title="สินค้าปักตะกร้า" desc="สินค้าเด่นที่เหมาะกับไลฟ์วันนี้" />
          <div className="rounded-lg border border-neutral-200 bg-white p-3 shadow-sm">
            <div className="space-y-3">
              {products.map((product) => (
                <Link
                  key={product.id}
                  href={`/product/${product.slug}`}
                  className="group grid grid-cols-[64px_1fr] gap-3 rounded-lg p-2 transition hover:bg-orange-50"
                >
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg bg-orange-50">
                    {product.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={product.images[0].url} alt={product.name} className="h-full w-full object-cover" />
                    ) : (
                      <ShoppingBag className="h-7 w-7 text-orange-500" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="line-clamp-2 text-sm font-bold text-neutral-900">
                      {product.name}
                    </div>
                    <div className="mt-1 text-sm font-black text-orange-600">
                      {formatBaht(product.basePrice)}
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-xs text-neutral-500">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {product.ratingAvg.toFixed(1)} · ขายแล้ว {product.soldCount}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function LiveCard({
  stream,
}: {
  stream: Awaited<ReturnType<typeof prisma.liveStream.findMany>>[number] & {
    host: { name: string; avatarUrl: string | null };
    products: {
      isPinned: boolean;
      flashPrice: number | null;
      product: {
        slug: string;
        name: string;
        basePrice: number;
        images: { url: string }[];
      };
    }[];
  };
}) {
  const status = {
    LIVE: "กำลังไลฟ์",
    SCHEDULED: "รอเริ่ม",
    ENDED: "จบแล้ว",
  }[stream.status];

  return (
    <article className="overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm">
      <div className="relative aspect-video bg-gradient-to-br from-neutral-950 via-neutral-800 to-orange-700">
        <div className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-black text-neutral-950">
          {status}
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/18 text-white backdrop-blur">
            <Play className="h-7 w-7 fill-white" />
          </div>
        </div>
      </div>
      <div className="p-4">
        <h2 className="line-clamp-2 text-base font-black text-neutral-950">
          {stream.title}
        </h2>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold text-neutral-500">
          <span>{stream.host.name}</span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {stream.viewerCount.toLocaleString()}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5" />
            {stream.scheduledAt ? stream.scheduledAt.toLocaleDateString("th-TH") : "วันนี้"}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {stream.products.slice(0, 3).map(({ product, flashPrice, isPinned }) => (
            <Link
              key={product.slug}
              href={`/product/${product.slug}`}
              className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 hover:bg-orange-100"
            >
              {isPinned ? "ปักอยู่ · " : ""}
              {flashPrice ? formatBaht(flashPrice) : product.name}
            </Link>
          ))}
          {stream.products.length === 0 && (
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-500">
              รอปักสินค้า
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

function DemoLiveCard({ index }: { index: number }) {
  const names = ["ครัวชุมชนบ้านแพง", "ผ้าไหมแพรวา", "ของฝากกาฬสินธุ์", "เกษตรอินทรีย์"];

  return (
    <article className="overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm">
      <div className="relative aspect-video bg-gradient-to-br from-orange-100 via-amber-50 to-teal-100">
        <div className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-black text-orange-700">
          รอบถัดไป
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-orange-600 shadow-sm">
            <Radio className="h-7 w-7" />
          </div>
        </div>
      </div>
      <div className="p-4">
        <h2 className="font-black text-neutral-950">{names[index % names.length]}</h2>
        <p className="mt-2 flex items-center gap-2 text-sm text-neutral-500">
          <MessageCircle className="h-4 w-4" />
          เตรียมพื้นที่สำหรับไลฟ์จากร้านค้า
        </p>
      </div>
    </article>
  );
}

function SectionHeader({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-700 [&_svg]:h-5 [&_svg]:w-5">
        {icon}
      </div>
      <div>
        <h2 className="font-black text-neutral-950">{title}</h2>
        <p className="mt-1 text-sm text-neutral-500">{desc}</p>
      </div>
    </div>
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
