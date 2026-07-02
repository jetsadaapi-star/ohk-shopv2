import Link from "next/link";
import { Store } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SellerSettingsForm } from "@/components/seller-settings-form";
import { prisma } from "@/lib/prisma";
import { auth } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function SellerSettingsPage() {
  const session = await auth();
  const [shop, zones] = await Promise.all([
    prisma.shop.findUnique({
      where: { ownerId: session!.user.id },
      include: {
        owner: { select: { name: true, phone: true, email: true } },
        zone: true,
      },
    }),
    prisma.zone.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  if (!shop) {
    return (
      <Card className="mx-auto max-w-2xl overflow-hidden text-center">
        <div className="bg-neutral-950 px-6 py-10 text-white">
          <Store className="mx-auto h-12 w-12 text-amber-300" />
          <h1 className="mt-4 text-3xl font-black">ยังไม่มีร้านค้า</h1>
          <p className="mt-2 text-sm text-white/70">
            เปิดร้านเพื่อจัดการโปรไฟล์และข้อมูลการรับรอง
          </p>
        </div>
        <div className="p-6">
          <Link
            href="/seller/register"
            className="inline-flex h-11 items-center rounded-lg bg-orange-600 px-5 text-sm font-bold text-white hover:bg-orange-700"
          >
            เปิดร้านค้า
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <SellerSettingsForm
      shop={{
        id: shop.id,
        name: shop.name,
        description: shop.description,
        logoUrl: shop.logoUrl,
        coverUrl: shop.coverUrl,
        zoneId: shop.zoneId,
        zoneName: shop.zone.name,
        status: shop.status,
        isOtopCertified: shop.isOtopCertified,
        ratingAvg: shop.ratingAvg,
        ratingCount: shop.ratingCount,
        kycIdCard: shop.kycIdCard,
        kycDocUrl: shop.kycDocUrl,
        kycVerifiedAt: shop.kycVerifiedAt?.toISOString() ?? null,
        owner: {
          name: shop.owner.name,
          phone: shop.owner.phone,
          email: shop.owner.email,
        },
      }}
      zones={zones.map((zone) => ({ id: zone.id, name: zone.name }))}
    />
  );
}
