import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  AdminProductFormPage,
  type AdminProductFormInitial,
} from "@/components/admin-product-form-page";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }] },
      variants: { orderBy: { name: "asc" } },
      attributes: {
        include: { definition: true },
        orderBy: { definition: { name: "asc" } },
      },
    },
  });

  if (!product) notFound();

  const initialProduct: AdminProductFormInitial = {
    id: product.id,
    name: product.name,
    sku: product.sku ?? "",
    barcode: product.barcode ?? "",
    gtin: product.gtin ?? "",
    brand: product.brand ?? "",
    model: product.model ?? "",
    unit: product.unit ?? "ชิ้น",
    slug: product.slug,
    seoTitle: product.seoTitle ?? "",
    seoDescription: product.seoDescription ?? "",
    weightGram: product.weightGram ? String(product.weightGram) : "",
    lengthCm: product.lengthCm ? String(product.lengthCm) : "",
    widthCm: product.widthCm ? String(product.widthCm) : "",
    heightCm: product.heightCm ? String(product.heightCm) : "",
    lowStockThreshold: String(product.lowStockThreshold ?? 0),
    publishStartsAt: toDateTimeLocal(product.publishStartsAt),
    publishEndsAt: toDateTimeLocal(product.publishEndsAt),
    approvalStatus: product.approvalStatus,
    shopId: product.shopId,
    categoryId: product.categoryId,
    description: product.description,
    price: String(product.basePrice / 100),
    stock: String(product.stock ?? 0),
    costPrice: String((product.costPrice ?? 0) / 100),
    listPrice: product.listPrice ? String(product.listPrice / 100) : "",
    taxRatePct: String(product.taxRatePct ?? 0),
    discountType: (product.discountType as "PERCENT" | "FIXED" | null) ?? "",
    discountValue: product.discountValue
      ? product.discountType === "PERCENT"
        ? String(product.discountValue)
        : String(product.discountValue / 100)
      : "",
    discountStartsAt: toDateTimeLocal(product.discountStartsAt),
    discountEndsAt: toDateTimeLocal(product.discountEndsAt),
    imageUrl: product.images.find((image) => image.isCover)?.url ?? product.images[0]?.url ?? "",
    images: product.images.map((image, index) => ({
      id: image.id,
      url: image.url,
      sortOrder: image.sortOrder ?? index,
      isCover: image.isCover,
    })),
    status: product.status,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      sku: variant.sku ?? "",
      costPrice: String((variant.costPrice ?? 0) / 100),
      price: String(variant.price / 100),
      listPrice: variant.listPrice ? String(variant.listPrice / 100) : "",
      taxRatePct:
        variant.taxRatePct !== null && variant.taxRatePct !== undefined
          ? String(variant.taxRatePct)
          : "",
      stock: String(variant.stock),
    })),
    attributes: product.attributes.map((attribute) => ({
      id: attribute.id,
      definitionId: attribute.definitionId,
      name: attribute.definition.name,
      value: attribute.value,
    })),
  };

  return <AdminProductFormPage initialProduct={initialProduct} />;
}

function toDateTimeLocal(date: Date | null) {
  if (!date) return "";
  return date.toISOString().slice(0, 16);
}
