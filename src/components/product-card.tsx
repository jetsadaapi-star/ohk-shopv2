import Link from "next/link";
import { BadgeCheck, MapPin, ShoppingBag, Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn, formatBaht } from "@/lib/utils";

export type ProductCardData = {
  slug: string;
  name: string;
  basePrice: number;
  unit: string;
  ratingAvg: number;
  soldCount: number;
  images: { url: string }[];
  shop: { name: string; isOtopCertified?: boolean; zone: { name: string } };
};

export function ProductCard({
  product,
  className,
}: {
  product: ProductCardData;
  className?: string;
}) {
  return (
    <Link href={`/product/${encodeURIComponent(product.slug)}`} className="group block h-full">
      <Card
        className={cn(
          "flex h-full flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md",
          className,
        )}
      >
        <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-gradient-to-br from-orange-50 via-amber-50 to-teal-50">
          <span className="absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-white/92 px-2 py-0.5 text-[10px] font-bold text-orange-700 shadow-sm">
            OTOP
          </span>
          {product.images[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.images[0].url}
              alt={product.name}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-3 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-white text-orange-500 shadow-sm">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <span className="text-xs font-semibold text-neutral-500">
                รูปสินค้ากำลังมา
              </span>
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col p-3">
          <div className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-neutral-800">
            {product.name}
          </div>
          <div className="mt-2 text-lg font-black text-orange-600">
            {formatBaht(product.basePrice)}
          </div>
          <div className="text-[11px] font-medium text-neutral-400">
            ต่อ {product.unit || "ชิ้น"}
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-neutral-500">
            <span className="flex items-center gap-0.5">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {product.ratingAvg.toFixed(1)}
            </span>
            <span className="truncate">ขายแล้ว {product.soldCount}</span>
          </div>
          <div className="mt-auto flex items-center gap-1 pt-2 text-[11px] text-neutral-400">
            <MapPin className="h-3 w-3 shrink-0 text-teal-600" />
            <span className="truncate">{product.shop.zone.name}</span>
            {product.shop.isOtopCertified && (
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-orange-500" />
            )}
          </div>
        </div>
      </Card>
    </Link>
  );
}
