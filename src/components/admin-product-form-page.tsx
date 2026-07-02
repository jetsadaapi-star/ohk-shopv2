"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Barcode,
  Box,
  CircleDollarSign,
  Download,
  FileText,
  GalleryVerticalEnd,
  ImageIcon,
  Loader2,
  PackageCheck,
  Plus,
  QrCode,
  Save,
  Settings2,
  Sparkles,
  Store,
  Tags,
  Trash2,
  Truck,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { trpc } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { AdminPage, Field, inputClass } from "@/components/admin-ui";
import { cn } from "@/lib/utils";

type ProductStatus = "DRAFT" | "ACTIVE" | "HIDDEN" | "OUT_OF_STOCK";
type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

const FIELD_PLACEHOLDERS: Record<string, string> = {
  "ชื่อสินค้า": "เช่น น้ำพริกปลาร้าทรงเครื่อง 250 กรัม",
  SKU: "เช่น OHK-NP-250",
  Barcode: "เช่น 8851234567890",
  GTIN: "เช่น 08851234567890",
  Brand: "เช่น OHK Local",
  Model: "เช่น 250G",
  "หน่วยสินค้า": "เช่น ชิ้น, กล่อง, แพ็ก, ชุด, กิโลกรัม",
  "ราคาขายจริง": "เช่น 159",
  "สต็อกหลัก": "เช่น 20",
  "ต้นทุน": "เช่น 95",
  "ราคาปกติ": "เช่น 199",
  "ภาษี (%)": "เช่น 7",
  "มูลค่าส่วนลด": "เช่น 10 หรือ 30",
  "น้ำหนักต่อหน่วย (กรัม)": "เช่น 250",
  "ยาว (ซม.)": "เช่น 12",
  "กว้าง (ซม.)": "เช่น 8",
  "สูง (ซม.)": "เช่น 6",
  "Low stock threshold": "เช่น 5",
  Slug: "เช่น nam-prik-pla-ra-250g",
  "SEO title": "เช่น น้ำพริกปลาร้าทรงเครื่อง | OHK Shop",
};

export type AdminProductFormInitial = {
  id?: string;
  name: string;
  sku: string;
  barcode: string;
  gtin: string;
  brand: string;
  model: string;
  unit: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  weightGram: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  lowStockThreshold: string;
  publishStartsAt: string;
  publishEndsAt: string;
  approvalStatus: ApprovalStatus;
  shopId: string;
  categoryId: string;
  description: string;
  price: string;
  stock: string;
  costPrice: string;
  listPrice: string;
  taxRatePct: string;
  discountType: "" | "PERCENT" | "FIXED";
  discountValue: string;
  discountStartsAt: string;
  discountEndsAt: string;
  imageUrl: string;
  images: Array<{ id?: string; url: string; sortOrder: number; isCover: boolean }>;
  status: ProductStatus;
  variants: Array<{
    id?: string;
    name: string;
    sku: string;
    costPrice: string;
    price: string;
    listPrice: string;
    taxRatePct: string;
    stock: string;
  }>;
  attributes: Array<{ id?: string; definitionId?: string; name: string; value: string }>;
};

const emptyProduct: AdminProductFormInitial = {
  name: "",
  sku: "",
  barcode: "",
  gtin: "",
  brand: "",
  model: "",
  unit: "ชิ้น",
  slug: "",
  seoTitle: "",
  seoDescription: "",
  weightGram: "",
  lengthCm: "",
  widthCm: "",
  heightCm: "",
  lowStockThreshold: "0",
  publishStartsAt: "",
  publishEndsAt: "",
  approvalStatus: "APPROVED",
  shopId: "",
  categoryId: "",
  description: "",
  price: "",
  stock: "0",
  costPrice: "",
  listPrice: "",
  taxRatePct: "0",
  discountType: "",
  discountValue: "",
  discountStartsAt: "",
  discountEndsAt: "",
  imageUrl: "",
  images: [],
  status: "ACTIVE",
  variants: [],
  attributes: [],
};

export function AdminProductFormPage({
  initialProduct,
}: {
  initialProduct?: AdminProductFormInitial;
}) {
  const router = useRouter();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<AdminProductFormInitial>(initialProduct ?? emptyProduct);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const { data: options } = trpc.admin.productOptions.useQuery({
    selectedShopId: form.shopId || undefined,
  });
  const createProduct = trpc.admin.createProduct.useMutation({
    onSuccess: () => router.push("/admin/products"),
  });
  const updateProduct = trpc.admin.updateProduct.useMutation({
    onSuccess: () => router.push("/admin/products"),
  });

  const pending = createProduct.isPending || updateProduct.isPending;
  const error = createProduct.error?.message || updateProduct.error?.message;
  const isEdit = Boolean(form.id);
  const coverUrl = form.images.find((image) => image.isCover)?.url ?? form.images[0]?.url ?? "";
  const barcodeSvg = useMemo(() => createEan13BarcodeSvg(form.barcode), [form.barcode]);
  const productQrUrl = useMemo(() => getProductQrUrl(form.slug), [form.slug]);
  const canSubmit = Boolean(
    form.name.trim().length >= 2 &&
      form.shopId &&
      form.categoryId &&
      Number(form.price) > 0 &&
      !pending,
  );
  const readinessItems = [
    { label: "ชื่อสินค้า", done: form.name.trim().length >= 2 },
    { label: "ร้านค้า", done: Boolean(form.shopId) },
    { label: "หมวดหมู่", done: Boolean(form.categoryId) },
    { label: "ราคาขาย", done: Number(form.price) > 0 },
    { label: "หน่วยสินค้า", done: Boolean(form.unit.trim()) },
    { label: "รูปสินค้า", done: Boolean(coverUrl) },
    { label: "Slug สำหรับ QR", done: Boolean(form.slug.trim()) },
  ];
  const readinessPercent = Math.round(
    (readinessItems.filter((item) => item.done).length / readinessItems.length) * 100,
  );

  useEffect(() => {
    let active = true;
    if (!productQrUrl) {
      Promise.resolve().then(() => {
        if (active) setQrDataUrl("");
      });
      return;
    }
    import("qrcode")
      .then((QRCode) => QRCode.toDataURL(productQrUrl, { margin: 1, width: 220 }))
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [productQrUrl]);

  function submit() {
    const payload = {
      name: form.name,
      sku: form.sku || undefined,
      barcode: form.barcode || undefined,
      gtin: form.gtin || undefined,
      brand: form.brand || undefined,
      model: form.model || undefined,
      unit: form.unit || "ชิ้น",
      slug: form.slug || undefined,
      seoTitle: form.seoTitle || undefined,
      seoDescription: form.seoDescription || undefined,
      weightGram: form.weightGram ? Number(form.weightGram) : undefined,
      lengthCm: form.lengthCm ? Number(form.lengthCm) : undefined,
      widthCm: form.widthCm ? Number(form.widthCm) : undefined,
      heightCm: form.heightCm ? Number(form.heightCm) : undefined,
      lowStockThreshold: Math.max(0, Math.floor(Number(form.lowStockThreshold || 0))),
      publishStartsAt: form.publishStartsAt ? new Date(form.publishStartsAt) : undefined,
      publishEndsAt: form.publishEndsAt ? new Date(form.publishEndsAt) : undefined,
      approvalStatus: form.approvalStatus,
      shopId: form.shopId,
      categoryId: form.categoryId,
      description: form.description || form.name,
      basePrice: Math.round(Number(form.price) * 100),
      stock: Math.max(0, Math.floor(Number(form.stock || 0))),
      costPrice: Math.round(Number(form.costPrice || 0) * 100),
      listPrice: form.listPrice ? Math.round(Number(form.listPrice) * 100) : undefined,
      taxRatePct: Number(form.taxRatePct || 0),
      discountType: form.discountType || undefined,
      discountValue: form.discountValue
        ? form.discountType === "PERCENT"
          ? Number(form.discountValue)
          : Math.round(Number(form.discountValue) * 100)
        : undefined,
      discountStartsAt: form.discountStartsAt ? new Date(form.discountStartsAt) : undefined,
      discountEndsAt: form.discountEndsAt ? new Date(form.discountEndsAt) : undefined,
      imageUrl: coverUrl,
      images: normalizeImages(form.images),
      status: form.status,
      variants: form.variants
        .filter((variant) => variant.name.trim())
        .map((variant) => ({
          id: variant.id,
          name: variant.name,
          sku: variant.sku || undefined,
          costPrice: Math.round(Number(variant.costPrice || 0) * 100),
          price: Math.round(Number(variant.price || form.price) * 100),
          listPrice: variant.listPrice ? Math.round(Number(variant.listPrice) * 100) : undefined,
          taxRatePct: variant.taxRatePct ? Number(variant.taxRatePct) : undefined,
          stock: Math.max(0, Math.floor(Number(variant.stock || 0))),
        })),
      attributes: form.attributes
        .filter((attribute) => attribute.name.trim() && attribute.value.trim())
        .map((attribute) => ({
          id: attribute.id,
          definitionId: attribute.definitionId,
          name: attribute.name,
          value: attribute.value,
        })),
    };

    if (form.id) {
      updateProduct.mutate({ ...payload, productId: form.id });
    } else {
      createProduct.mutate(payload);
    }
  }

  async function uploadImage(file: File) {
    const body = new FormData();
    body.append("file", file);
    const response = await fetch("/api/upload", { method: "POST", body });
    const result = (await response.json()) as { url?: string; error?: string };
    if (!response.ok || !result.url) throw new Error(result.error ?? "อัปโหลดรูปไม่สำเร็จ");
    addImage(result.url);
  }

  function addImage(url: string) {
    setForm((prev) => {
      if (!url || prev.images.some((image) => image.url === url)) return prev;
      return {
        ...prev,
        imageUrl: "",
        images: [...prev.images, { url, sortOrder: prev.images.length, isCover: prev.images.length === 0 }],
      };
    });
  }

  function updateVariant(index: number, patch: Partial<AdminProductFormInitial["variants"][number]>) {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, i) => (i === index ? { ...variant, ...patch } : variant)),
    }));
  }

  function updateAttribute(index: number, patch: Partial<AdminProductFormInitial["attributes"][number]>) {
    setForm((prev) => ({
      ...prev,
      attributes: prev.attributes.map((attribute, i) => (i === index ? { ...attribute, ...patch } : attribute)),
    }));
  }

  function generateBarcode() {
    setForm((prev) => ({ ...prev, barcode: createEan13Code() }));
  }

  return (
    <AdminPage
      title={isEdit ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}
      eyebrow="Catalog management"
      actions={
        <>
          <Button asChild variant="adminOutline">
            <Link href="/admin/products">
              <ArrowLeft className="h-4 w-4" /> กลับตารางสินค้า
            </Link>
          </Button>
          <Button variant="admin" disabled={!canSubmit} onClick={submit}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? "บันทึกสินค้า" : "สร้างสินค้า"}
          </Button>
        </>
      }
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-4">
            <SummaryTile icon={<Store />} label="ร้านค้า" value={options?.shops.find((shop) => shop.id === form.shopId)?.name ?? "ยังไม่เลือก"} />
            <SummaryTile icon={<Tags />} label="หมวดหมู่" value={options?.categories.find((category) => category.id === form.categoryId)?.name ?? "ยังไม่เลือก"} />
            <SummaryTile icon={<CircleDollarSign />} label="ราคาขาย" value={form.price ? `${form.price} บาท / ${form.unit || "ชิ้น"}` : "ยังไม่ตั้งราคา"} />
            <SummaryTile icon={<PackageCheck />} label="สถานะ" value={`${form.status} · ${form.approvalStatus}`} />
          </div>

          <FormSection
            id="general"
            icon={<FileText />}
            title="ข้อมูลสินค้า"
            meta="ข้อมูลหลักที่ใช้ค้นหา แสดงผล และผูกกับร้านค้า"
          >
            <div className="grid gap-4 md:grid-cols-2">
              <TextField label="ชื่อสินค้า" value={form.name} onChange={(name) => setForm((prev) => ({ ...prev, name }))} className="md:col-span-2" />
              <SelectField label="ร้านค้า" value={form.shopId} onChange={(shopId) => setForm((prev) => ({ ...prev, shopId }))}>
                <option value="">เลือกร้านค้า</option>
                {options?.shops.map((shop) => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
              </SelectField>
              <SelectField label="หมวดหมู่" value={form.categoryId} onChange={(categoryId) => setForm((prev) => ({ ...prev, categoryId }))}>
                <option value="">เลือกหมวดหมู่</option>
                {options?.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </SelectField>
              <TextField label="SKU" value={form.sku} onChange={(sku) => setForm((prev) => ({ ...prev, sku }))} />
              <TextField label="GTIN" value={form.gtin} onChange={(gtin) => setForm((prev) => ({ ...prev, gtin }))} />
              <TextField label="Brand" value={form.brand} onChange={(brand) => setForm((prev) => ({ ...prev, brand }))} />
              <TextField label="Model" value={form.model} onChange={(model) => setForm((prev) => ({ ...prev, model }))} />
              <TextField label="หน่วยสินค้า" value={form.unit} onChange={(unit) => setForm((prev) => ({ ...prev, unit }))} />
              <SelectField label="สถานะขาย" value={form.status} onChange={(status) => setForm((prev) => ({ ...prev, status: status as ProductStatus }))}>
                <option value="DRAFT">ฉบับร่าง</option>
                <option value="ACTIVE">เปิดขาย</option>
                <option value="HIDDEN">ซ่อน</option>
                <option value="OUT_OF_STOCK">สินค้าหมด</option>
              </SelectField>
              <SelectField label="Approval" value={form.approvalStatus} onChange={(approvalStatus) => setForm((prev) => ({ ...prev, approvalStatus: approvalStatus as ApprovalStatus }))}>
                <option value="PENDING">รอตรวจ</option>
                <option value="APPROVED">อนุมัติ</option>
                <option value="REJECTED">ปฏิเสธ</option>
              </SelectField>
              <Field label="รายละเอียด" className="md:col-span-2">
                <textarea rows={5} value={form.description} onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))} placeholder="อธิบายจุดเด่น ส่วนประกอบ วิธีใช้ ขนาดบรรจุ และข้อมูลที่ลูกค้าควรรู้" className={cn(inputClass, "h-auto min-h-32 w-full py-3")} />
              </Field>
            </div>
          </FormSection>

          <FormSection
            id="pricing"
            icon={<CircleDollarSign />}
            title="ราคา ภาษี และส่วนลด"
            meta="ตั้งราคาขายจริง ต้นทุน ราคาปกติ ภาษี และช่วงเวลาลดราคา"
          >
            <div className="grid gap-4 md:grid-cols-4">
              <NumberField label="ราคาขายจริง" value={form.price} onChange={(price) => setForm((prev) => ({ ...prev, price }))} />
              <NumberField label="สต็อกหลัก" value={form.stock} onChange={(stock) => setForm((prev) => ({ ...prev, stock }))} />
              <NumberField label="ต้นทุน" value={form.costPrice} onChange={(costPrice) => setForm((prev) => ({ ...prev, costPrice }))} />
              <NumberField label="ราคาปกติ" value={form.listPrice} onChange={(listPrice) => setForm((prev) => ({ ...prev, listPrice }))} />
              <NumberField label="ภาษี (%)" value={form.taxRatePct} onChange={(taxRatePct) => setForm((prev) => ({ ...prev, taxRatePct }))} />
              <SelectField label="ประเภทส่วนลด" value={form.discountType} onChange={(discountType) => setForm((prev) => ({ ...prev, discountType: discountType as AdminProductFormInitial["discountType"] }))}>
                <option value="">ไม่มีส่วนลด</option>
                <option value="PERCENT">ลดเป็น %</option>
                <option value="FIXED">ลดเป็นบาท</option>
              </SelectField>
              <NumberField label="มูลค่าส่วนลด" value={form.discountValue} onChange={(discountValue) => setForm((prev) => ({ ...prev, discountValue }))} />
              <DateTimeField label="เริ่มลดราคา" value={form.discountStartsAt} onChange={(discountStartsAt) => setForm((prev) => ({ ...prev, discountStartsAt }))} />
              <DateTimeField label="สิ้นสุดลดราคา" value={form.discountEndsAt} onChange={(discountEndsAt) => setForm((prev) => ({ ...prev, discountEndsAt }))} />
            </div>
          </FormSection>

          <FormSection
            id="media"
            icon={<GalleryVerticalEnd />}
            title="รูปสินค้า"
            meta="อัปโหลดหลายรูปและกำหนดรูปหน้าปก"
            actions={<Button type="button" size="sm" variant="adminOutline" onClick={() => imageInputRef.current?.click()}><Upload className="h-4 w-4" /> อัปโหลด</Button>}
          >
            <div className="space-y-4">
              <div className="grid gap-2 md:grid-cols-[1fr_auto]">
                <input value={form.imageUrl} onChange={(event) => setForm((prev) => ({ ...prev, imageUrl: event.target.value }))} placeholder="วาง URL รูปสินค้า เช่น https://example.com/product.jpg" className={`${inputClass} min-w-0 w-full`} />
                <Button type="button" variant="adminOutline" onClick={() => addImage(form.imageUrl.trim())}><Plus className="h-4 w-4" /> เพิ่ม URL</Button>
                <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadImage(file).catch((uploadError: unknown) => alert(String(uploadError)));
                }} />
              </div>
              {form.images.length === 0 ? (
                <div className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center text-sm text-slate-500">
                  <ImageIcon className="mb-2 h-7 w-7 text-slate-400" />
                  ยังไม่มีรูปสินค้า
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {form.images.map((image, index) => (
                    <div key={`${image.url}-${index}`} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image.url} alt="" className="aspect-square w-full object-cover" />
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 p-2">
                        <button type="button" className={cn("rounded-md px-2 py-1 text-xs font-semibold", image.isCover ? "bg-emerald-100 text-emerald-700" : "bg-slate-50 text-slate-500 ring-1 ring-slate-200")} onClick={() => setForm((prev) => ({ ...prev, images: prev.images.map((img, i) => ({ ...img, isCover: i === index })) }))}>
                          {image.isCover ? "Cover" : "ตั้ง cover"}
                        </button>
                        <button type="button" className="rounded-md p-1.5 text-red-500 hover:bg-red-50" onClick={() => setForm((prev) => ({ ...prev, images: normalizeImages(prev.images.filter((_, i) => i !== index)) }))} aria-label="ลบรูป">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </FormSection>

          <FormSection
            id="variants"
            icon={<Box />}
            title="สินค้าและสต็อก"
            meta="จัดการสินค้าหลายแบบ SKU ย่อย ราคา และสต็อก"
            actions={<Button type="button" size="sm" variant="adminOutline" onClick={() => setForm((prev) => ({ ...prev, variants: [...prev.variants, { name: "", sku: "", costPrice: prev.costPrice, price: prev.price, listPrice: prev.listPrice, taxRatePct: prev.taxRatePct, stock: "0" }] }))}><Plus className="h-4 w-4" /> เพิ่ม variant</Button>}
          >
            {form.variants.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center text-sm text-slate-500">ยังไม่มี variant</div>
            ) : (
              <div className="space-y-3">
                {form.variants.map((variant, index) => (
                  <div key={variant.id ?? index} className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 md:grid-cols-[1fr_120px_100px_100px_100px_80px_auto]">
                    <input value={variant.name} onChange={(event) => updateVariant(index, { name: event.target.value })} placeholder="เช่น สีแดง / ไซซ์ M" className={`${inputClass} w-full`} />
                    <input value={variant.sku} onChange={(event) => updateVariant(index, { sku: event.target.value })} placeholder="SKU ย่อย" className={`${inputClass} w-full`} />
                    <input type="number" value={variant.costPrice} onChange={(event) => updateVariant(index, { costPrice: event.target.value })} placeholder="ต้นทุน" className={`${inputClass} w-full`} />
                    <input type="number" value={variant.price} onChange={(event) => updateVariant(index, { price: event.target.value })} placeholder="ราคาขาย" className={`${inputClass} w-full`} />
                    <input type="number" value={variant.listPrice} onChange={(event) => updateVariant(index, { listPrice: event.target.value })} placeholder="ราคาปกติ" className={`${inputClass} w-full`} />
                    <input type="number" value={variant.stock} onChange={(event) => updateVariant(index, { stock: event.target.value })} placeholder="สต็อก" className={`${inputClass} w-full`} />
                    <Button type="button" size="sm" variant="adminDanger" onClick={() => setForm((prev) => ({ ...prev, variants: prev.variants.filter((_, i) => i !== index) }))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>
            )}
          </FormSection>

          <div className="grid gap-5 lg:grid-cols-2">
            <FormSection
              id="attributes"
              icon={<Sparkles />}
              title="คุณสมบัติสินค้า"
              meta="Attributes เช่น สี ขนาด วัสดุ"
              actions={<Button type="button" size="sm" variant="adminOutline" onClick={() => setForm((prev) => ({ ...prev, attributes: [...prev.attributes, { name: "", value: "" }] }))}><Plus className="h-4 w-4" /> เพิ่ม</Button>}
            >
              <div className="space-y-2">
                {form.attributes.length === 0 && (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">ยังไม่มี attribute</div>
                )}
                {form.attributes.map((attribute, index) => (
                  <div key={attribute.id ?? index} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                    <input value={attribute.name} list="product-attribute-definitions" onChange={(event) => updateAttribute(index, { name: event.target.value })} placeholder="เช่น สี, ขนาด, วัสดุ" className={`${inputClass} w-full`} />
                    <input value={attribute.value} onChange={(event) => updateAttribute(index, { value: event.target.value })} placeholder="เช่น แดง, M, ผ้าฝ้าย" className={`${inputClass} w-full`} />
                    <Button type="button" size="sm" variant="adminDanger" onClick={() => setForm((prev) => ({ ...prev, attributes: prev.attributes.filter((_, i) => i !== index) }))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
                <datalist id="product-attribute-definitions">
                  {options?.attributes.map((attribute) => <option key={attribute.id} value={attribute.name} />)}
                </datalist>
              </div>
            </FormSection>

            <FormSection id="shipping" icon={<Truck />} title="ขนส่งและ SEO" meta="น้ำหนักต่อหน่วย ขนาดสินค้า และข้อมูลเผยแพร่">
              <div className="grid gap-4 md:grid-cols-2">
                <NumberField label="น้ำหนักต่อหน่วย (กรัม)" value={form.weightGram} onChange={(weightGram) => setForm((prev) => ({ ...prev, weightGram }))} />
                <NumberField label="Low stock threshold" value={form.lowStockThreshold} onChange={(lowStockThreshold) => setForm((prev) => ({ ...prev, lowStockThreshold }))} />
                <NumberField label="ยาว (ซม.)" value={form.lengthCm} onChange={(lengthCm) => setForm((prev) => ({ ...prev, lengthCm }))} />
                <NumberField label="กว้าง (ซม.)" value={form.widthCm} onChange={(widthCm) => setForm((prev) => ({ ...prev, widthCm }))} />
                <NumberField label="สูง (ซม.)" value={form.heightCm} onChange={(heightCm) => setForm((prev) => ({ ...prev, heightCm }))} />
                <TextField label="Slug" value={form.slug} onChange={(slug) => setForm((prev) => ({ ...prev, slug }))} />
                <DateTimeField label="เริ่มเผยแพร่" value={form.publishStartsAt} onChange={(publishStartsAt) => setForm((prev) => ({ ...prev, publishStartsAt }))} />
                <DateTimeField label="สิ้นสุดเผยแพร่" value={form.publishEndsAt} onChange={(publishEndsAt) => setForm((prev) => ({ ...prev, publishEndsAt }))} />
                <TextField label="SEO title" value={form.seoTitle} onChange={(seoTitle) => setForm((prev) => ({ ...prev, seoTitle }))} className="md:col-span-2" />
                <Field label="SEO description" className="md:col-span-2">
                  <textarea rows={3} value={form.seoDescription} onChange={(event) => setForm((prev) => ({ ...prev, seoDescription: event.target.value }))} placeholder="สรุปสินค้าแบบสั้นสำหรับแสดงบน search engine ประมาณ 120-160 ตัวอักษร" className={cn(inputClass, "h-auto min-h-24 w-full py-3")} />
                </Field>
              </div>
            </FormSection>
          </div>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">
          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-4 py-3">
              <div className="text-sm font-semibold text-slate-950">ตัวอย่างสินค้า</div>
              <div className="mt-0.5 text-xs text-slate-500">ภาพรวมก่อนบันทึก</div>
            </div>
            <div className="space-y-4 p-4">
              <div className="aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                {coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={coverUrl} alt={form.name || "preview"} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center text-slate-400">
                    <ImageIcon className="h-8 w-8" />
                    <span className="mt-2 text-xs">ไม่มีรูป cover</span>
                  </div>
                )}
              </div>
              <div>
                <div className="line-clamp-2 text-sm font-semibold text-slate-950">{form.name || "ยังไม่ได้กรอกชื่อสินค้า"}</div>
                <div className="mt-1 text-xl font-semibold text-slate-950">{form.price ? `${form.price} บาท` : "ยังไม่ตั้งราคา"}</div>
                <div className="text-xs text-slate-500">ต่อ {form.unit || "ชิ้น"}</div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <PreviewMetric label="SKU" value={form.sku || "-"} />
                <PreviewMetric label="Barcode" value={form.barcode || "-"} />
                <PreviewMetric label="รูป" value={`${form.images.length} รูป`} />
                <PreviewMetric label="Variant" value={`${form.variants.length} รายการ`} />
              </div>
              {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
              <Button variant="admin" className="w-full" disabled={!canSubmit} onClick={submit}>
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {isEdit ? "บันทึกสินค้า" : "สร้างสินค้า"}
              </Button>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-950">ความพร้อม</div>
                <div className="text-xs text-slate-500">{readinessPercent}% พร้อมเผยแพร่</div>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-50 text-sm font-semibold text-emerald-700">
                {readinessPercent}%
              </div>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${readinessPercent}%` }} />
            </div>
            <div className="mt-4 space-y-2">
              {readinessItems.map((item) => (
                <div key={item.label} className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">{item.label}</span>
                  <span className={cn("rounded-full px-2 py-0.5 font-semibold", item.done ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}>
                    {item.done ? "ครบ" : "ยังขาด"}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-slate-500" />
              <div className="text-sm font-semibold text-slate-950">Barcode / QR</div>
            </div>
            <div className="mt-4 space-y-4">
              <Field label="Barcode">
                <div className="flex gap-2">
                  <input value={form.barcode} onChange={(event) => setForm((prev) => ({ ...prev, barcode: event.target.value }))} placeholder={FIELD_PLACEHOLDERS.Barcode} className={`${inputClass} min-w-0 flex-1`} />
                  <Button type="button" variant="adminOutline" size="sm" onClick={generateBarcode}>
                    <Barcode className="h-4 w-4" /> สร้าง
                  </Button>
                </div>
              </Field>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                {barcodeSvg ? (
                  <div className="space-y-3">
                    <div className="overflow-hidden rounded-md bg-white p-2" dangerouslySetInnerHTML={{ __html: barcodeSvg }} />
                    <Button type="button" variant="adminOutline" size="sm" onClick={() => downloadTextFile(`barcode-${form.barcode}.svg`, barcodeSvg, "image/svg+xml")}>
                      <Download className="h-4 w-4" /> ดาวน์โหลด
                    </Button>
                  </div>
                ) : (
                  <div className="flex min-h-24 flex-col items-center justify-center text-center text-xs text-slate-500">
                    <Barcode className="mb-2 h-5 w-5 text-slate-400" />
                    สร้างหรือกรอก EAN-13 เพื่อดูตัวอย่าง
                  </div>
                )}
              </div>
              <Field label="URL สำหรับ QR Code">
                <input value={productQrUrl} readOnly placeholder="กรอก Slug เพื่อสร้าง QR Code" className={`${inputClass} w-full bg-slate-50 text-slate-500`} />
              </Field>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                {qrDataUrl ? (
                  <div className="space-y-3 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qrDataUrl} alt="Product QR Code" className="mx-auto h-36 w-36 rounded-md bg-white p-2" />
                    <Button type="button" variant="adminOutline" size="sm" onClick={() => downloadDataUrl(`qr-${form.slug}.png`, qrDataUrl)}>
                      <Download className="h-4 w-4" /> ดาวน์โหลด QR
                    </Button>
                  </div>
                ) : (
                  <div className="flex min-h-36 flex-col items-center justify-center text-center text-xs text-slate-500">
                    <QrCode className="mb-2 h-5 w-5 text-slate-400" />
                    กรอก Slug เพื่อสร้าง QR
                  </div>
                )}
              </div>
            </div>
          </section>
        </aside>
      </div>
    </AdminPage>
  );
}

function FormSection({
  id,
  icon,
  title,
  meta,
  actions,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  meta: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-950 text-white [&_svg]:h-5 [&_svg]:w-5">
            {icon}
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-950">{title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{meta}</p>
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="p-4 md:p-5">{children}</div>
    </section>
  );
}

function SummaryTile({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 [&_svg]:h-4 [&_svg]:w-4">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{label}</div>
          <div className="mt-1 truncate text-sm font-semibold text-slate-950">{value}</div>
        </div>
      </div>
    </div>
  );
}

function PreviewMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</div>
      <div className="mt-1 truncate font-semibold text-slate-800">{value}</div>
    </div>
  );
}

function TextField({ label, value, onChange, className, placeholder }: { label: string; value: string; onChange: (value: string) => void; className?: string; placeholder?: string }) {
  return (
    <Field label={label} className={className}>
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder ?? FIELD_PLACEHOLDERS[label] ?? label} className={`${inputClass} w-full`} />
    </Field>
  );
}

function NumberField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return (
    <Field label={label}>
      <input type="number" min="0" step="0.01" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder ?? FIELD_PLACEHOLDERS[label] ?? "0"} className={`${inputClass} w-full`} />
    </Field>
  );
}

function DateTimeField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label}>
      <input type="datetime-local" value={value} onChange={(event) => onChange(event.target.value)} placeholder="เลือกวันและเวลา" className={`${inputClass} w-full`} />
    </Field>
  );
}

function SelectField({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <Field label={label}>
      <select value={value} onChange={(event) => onChange(event.target.value)} className={`${inputClass} w-full`}>
        {children}
      </select>
    </Field>
  );
}

const EAN13_LEFT_ODD: Record<string, string> = {
  "0": "0001101",
  "1": "0011001",
  "2": "0010011",
  "3": "0111101",
  "4": "0100011",
  "5": "0110001",
  "6": "0101111",
  "7": "0111011",
  "8": "0110111",
  "9": "0001011",
};

const EAN13_LEFT_EVEN: Record<string, string> = {
  "0": "0100111",
  "1": "0110011",
  "2": "0011011",
  "3": "0100001",
  "4": "0011101",
  "5": "0111001",
  "6": "0000101",
  "7": "0010001",
  "8": "0001001",
  "9": "0010111",
};

const EAN13_RIGHT: Record<string, string> = {
  "0": "1110010",
  "1": "1100110",
  "2": "1101100",
  "3": "1000010",
  "4": "1011100",
  "5": "1001110",
  "6": "1010000",
  "7": "1000100",
  "8": "1001000",
  "9": "1110100",
};

const EAN13_PARITY: Record<string, string> = {
  "0": "OOOOOO",
  "1": "OOEOEE",
  "2": "OOEEOE",
  "3": "OOEEEO",
  "4": "OEOOEE",
  "5": "OEEOOE",
  "6": "OEEEOO",
  "7": "OEOEOE",
  "8": "OEOEEO",
  "9": "OEEOEO",
};

function normalizeImages(images: AdminProductFormInitial["images"]) {
  if (images.length === 0) return [];
  const coverIndex = Math.max(0, images.findIndex((image) => image.isCover));
  return images.map((image, index) => ({
    id: image.id,
    url: image.url,
    sortOrder: index,
    isCover: index === coverIndex,
  }));
}

function createEan13Code() {
  const base = `885${Math.floor(Math.random() * 1_000_000_000).toString().padStart(9, "0")}`;
  return `${base}${getEan13CheckDigit(base)}`;
}

function getEan13CheckDigit(first12Digits: string) {
  const sum = first12Digits
    .split("")
    .reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10;
}

function createEan13BarcodeSvg(value: string) {
  const digits = value.replace(/\D/g, "");
  if (!/^\d{13}$/.test(digits)) return "";
  const expectedCheckDigit = getEan13CheckDigit(digits.slice(0, 12));
  if (Number(digits[12]) !== expectedCheckDigit) return "";

  const firstDigit = digits[0];
  const leftDigits = digits.slice(1, 7);
  const rightDigits = digits.slice(7);
  const parity = EAN13_PARITY[firstDigit];
  const leftPattern = leftDigits
    .split("")
    .map((digit, index) =>
      parity[index] === "O" ? EAN13_LEFT_ODD[digit] : EAN13_LEFT_EVEN[digit],
    )
    .join("");
  const rightPattern = rightDigits
    .split("")
    .map((digit) => EAN13_RIGHT[digit])
    .join("");
  const pattern = `101${leftPattern}01010${rightPattern}101`;
  const moduleWidth = 2;
  const barHeight = 82;
  const quietZone = 16;
  const bars = pattern
    .split("")
    .map((bit, index) =>
      bit === "1"
        ? `<rect x="${quietZone + index * moduleWidth}" y="8" width="${moduleWidth}" height="${barHeight}" fill="#020617" />`
        : "",
    )
    .join("");
  const width = quietZone * 2 + pattern.length * moduleWidth;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 118" role="img" aria-label="Barcode ${digits}"><rect width="${width}" height="118" fill="#ffffff" />${bars}<text x="${width / 2}" y="108" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" letter-spacing="2" fill="#020617">${digits}</text></svg>`;
}

function getProductQrUrl(slug: string) {
  const cleanSlug = slug.trim();
  if (!cleanSlug || typeof window === "undefined") return "";
  return `${window.location.origin}/product/${encodeURIComponent(cleanSlug)}`;
}

function downloadTextFile(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  downloadUrl(filename, url);
  URL.revokeObjectURL(url);
}

function downloadDataUrl(filename: string, dataUrl: string) {
  downloadUrl(filename, dataUrl);
}

function downloadUrl(filename: string, url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
