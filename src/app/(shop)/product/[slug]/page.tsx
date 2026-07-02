import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  Heart,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { AddToCart } from "@/components/add-to-cart";
import { ProductReviewForm } from "@/components/product-review-form";
import { ProductWishlistButton } from "@/components/product-wishlist-button";
import { prisma } from "@/lib/prisma";
import { formatBaht } from "@/lib/utils";
import { auth } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await auth();
  const { slug } = await params;
  const slugCandidates = getSlugCandidates(slug);
  const now = new Date();
  const product = await prisma.product.findFirst({
    where: {
      slug: { in: slugCandidates },
      status: "ACTIVE",
      approvalStatus: "APPROVED",
      shop: { status: "APPROVED" },
      OR: [{ publishStartsAt: null }, { publishStartsAt: { lte: now } }],
      AND: [{ OR: [{ publishEndsAt: null }, { publishEndsAt: { gte: now } }] }],
    },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      variants: true,
      category: true,
      shop: { include: { zone: true } },
      reviews: {
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true } } },
      },
    },
  });

  if (!product) {
    notFound();
  }

  const [wishlistItem, existingReview, completedPurchase] = session
    ? await Promise.all([
        prisma.wishlist.findUnique({
          where: {
            userId_productId: {
              userId: session.user.id,
              productId: product.id,
            },
          },
          select: { id: true },
        }),
        prisma.review.findUnique({
          where: {
            productId_userId: {
              productId: product.id,
              userId: session.user.id,
            },
          },
          select: { rating: true, comment: true },
        }),
        prisma.orderItem.findFirst({
          where: {
            productId: product.id,
            subOrder: {
              status: "COMPLETED",
              order: { userId: session.user.id },
            },
          },
          select: { id: true },
        }),
      ])
    : [null, null, null];

  return (
    <div className="space-y-6">
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className="space-y-3">
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-gradient-to-br from-orange-50 via-amber-50 to-teal-50 shadow-sm">
            {product.images[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.images[0].url}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="text-center">
                <ShoppingBag className="mx-auto h-14 w-14 text-orange-500" />
                <p className="mt-2 text-sm font-semibold text-neutral-500">
                  รูปสินค้ากำลังมา
                </p>
              </div>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-5 gap-2">
              {product.images.slice(0, 5).map((image) => (
                <div
                  key={image.id}
                  className="aspect-square overflow-hidden rounded-lg border border-neutral-200 bg-white"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.url}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/products?category=${product.category.slug}`}
                className="rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-700"
              >
                {product.category.name}
              </Link>
              {product.shop.isOtopCertified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  OTOP Certified
                </span>
              )}
            </div>

            <h1 className="mt-4 text-2xl font-black leading-tight text-neutral-950 sm:text-3xl">
              {product.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-neutral-500">
              <span className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {product.ratingAvg.toFixed(1)} ({product.ratingCount})
              </span>
              <span>ขายแล้ว {product.soldCount}</span>
              <span className="flex items-center gap-1">
                <MapPin className="h-4 w-4 text-teal-600" />
                {product.shop.zone.name}
              </span>
            </div>

            <div className="mt-5 rounded-lg bg-orange-50 p-4">
              <div className="text-4xl font-black text-orange-600">
                {formatBaht(product.basePrice)}
              </div>
              <div className="mt-1 text-sm font-semibold text-neutral-500">
                ต่อ {product.unit || "ชิ้น"}
              </div>
            </div>

            {product.variants.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 text-sm font-black text-neutral-900">
                  ตัวเลือกสินค้า
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => (
                    <span
                      key={variant.id}
                      className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-semibold text-neutral-700"
                    >
                      {variant.name} · {formatBaht(variant.price)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5">
              <AddToCart
                productId={product.id}
                stock={product.stock}
                variants={product.variants.map((variant) => ({
                  id: variant.id,
                  name: variant.name,
                  price: variant.price,
                  stock: variant.stock,
                }))}
              />
              <div className="mt-3">
                <ProductWishlistButton
                  productId={product.id}
                  initialActive={Boolean(wishlistItem)}
                />
              </div>
            </div>
          </div>

          <Link
            href={`/products?zone=${product.shop.zone.slug}`}
            className="group flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm transition hover:border-orange-200 hover:shadow-md"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
              <Store className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-sm font-black text-neutral-950">
                <span className="truncate">{product.shop.name}</span>
                {product.shop.isOtopCertified && (
                  <BadgeCheck className="h-4 w-4 shrink-0 text-orange-500" />
                )}
              </div>
              <div className="mt-1 flex items-center gap-1 text-xs text-neutral-500">
                <MapPin className="h-3.5 w-3.5 text-teal-600" />
                อ.{product.shop.zone.name}
              </div>
            </div>
          </Link>

          <div className="grid grid-cols-3 gap-2">
            <TrustBadge icon={<ShieldCheck />} label="บัญชีกลาง" />
            <TrustBadge icon={<Truck />} label="จัดส่งได้" />
            <TrustBadge icon={<Heart />} label="ชุมชนไทย" />
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-black text-neutral-950">รายละเอียดสินค้า</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-7 text-neutral-600">
            {product.description}
          </p>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-black text-neutral-950">
            รีวิวจากผู้ซื้อ ({product.reviews.length})
          </h2>
          <ProductReviewForm
            productId={product.id}
            canReview={Boolean(completedPurchase)}
            initialReview={existingReview}
            isLoggedIn={Boolean(session)}
          />
          {product.reviews.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-5 text-center text-sm text-neutral-500">
              ยังไม่มีรีวิว
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {product.reviews.map((review) => (
                <li key={review.id} className="rounded-lg bg-neutral-50 p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-900">
                      {review.user.name}
                    </span>
                    <span className="flex items-center text-xs text-amber-500">
                      {Array.from({ length: review.rating }).map((_, index) => (
                        <Star key={index} className="h-3 w-3 fill-amber-400" />
                      ))}
                    </span>
                  </div>
                  {review.comment && (
                    <p className="mt-1 text-sm text-neutral-600">{review.comment}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function TrustBadge({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex min-h-20 flex-col items-center justify-center rounded-lg border border-neutral-200 bg-white p-3 text-center text-xs font-bold text-neutral-700 shadow-sm [&_svg]:h-5 [&_svg]:w-5 [&_svg]:text-orange-600">
      {icon}
      <span className="mt-2">{label}</span>
    </div>
  );
}

function getSlugCandidates(value: string) {
  const decoded = safeDecodeURIComponent(value);
  const baseCandidates = [
    value,
    decoded,
    value.normalize("NFC"),
    decoded.normalize("NFC"),
  ];
  const trailingDotCandidates = baseCandidates.flatMap((candidate) =>
    candidate.endsWith(".") ? [candidate, candidate.slice(0, -1)] : [candidate, `${candidate}.`],
  );

  return Array.from(new Set([...baseCandidates, ...trailingDotCandidates]));
}

function safeDecodeURIComponent(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
