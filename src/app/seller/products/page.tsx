"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { trpc } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn, formatBaht } from "@/lib/utils";

type ProductStatus = "DRAFT" | "ACTIVE" | "HIDDEN" | "OUT_OF_STOCK";
type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

type ProductItem = {
  id: string;
  name: string;
  categoryId: string;
  category: { name: string };
  description: string;
  basePrice: number;
  stock: number;
  soldCount: number;
  unit: string;
  status: ProductStatus;
  approvalStatus: ApprovalStatus;
  images: { url: string }[];
  _count: { orderItems: number };
};

type ProductForm = {
  id?: string;
  name: string;
  categoryId: string;
  description: string;
  price: string;
  stock: string;
  unit: string;
  imageUrl: string;
  status: ProductStatus;
};

const emptyForm: ProductForm = {
  name: "",
  categoryId: "",
  description: "",
  price: "",
  stock: "0",
  unit: "ชิ้น",
  imageUrl: "",
  status: "DRAFT",
};

const STATUS_LABEL: Record<ProductStatus, string> = {
  DRAFT: "ร่าง",
  ACTIVE: "เปิดขาย",
  HIDDEN: "ซ่อน",
  OUT_OF_STOCK: "สินค้าหมด",
};

const APPROVAL_LABEL: Record<ApprovalStatus, string> = {
  PENDING: "รออนุมัติ",
  APPROVED: "อนุมัติแล้ว",
  REJECTED: "ไม่อนุมัติ",
};

export default function SellerProductsPage() {
  const utils = trpc.useUtils();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { data: products = [], isLoading } = trpc.seller.products.useQuery();
  const { data: categories = [] } = trpc.category.list.useQuery();
  const [form, setForm] = useState<ProductForm | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ProductStatus | "ALL">("ALL");
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState(false);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return (products as ProductItem[]).filter((product) => {
      const matchesQuery =
        !normalized ||
        [product.name, product.category.name, product.description].some((value) =>
          value.toLowerCase().includes(normalized),
        );
      const matchesStatus = status === "ALL" || product.status === status;
      return matchesQuery && matchesStatus;
    });
  }, [products, query, status]);

  const stats = useMemo(() => {
    const list = products as ProductItem[];
    return {
      total: list.length,
      active: list.filter((item) => item.status === "ACTIVE").length,
      pending: list.filter((item) => item.approvalStatus === "PENDING").length,
      lowStock: list.filter((item) => item.stock <= 5).length,
      sold: list.reduce((sum, item) => sum + item.soldCount, 0),
    };
  }, [products]);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const refreshProducts = () => {
    utils.seller.products.invalidate();
  };

  const createProduct = trpc.seller.createProduct.useMutation({
    onSuccess: () => {
      setForm(null);
      showNotice("เพิ่มสินค้าแล้ว รอแอดมินตรวจอนุมัติ");
      refreshProducts();
    },
    onError: (error) => showNotice(error.message),
  });
  const updateProduct = trpc.seller.updateProduct.useMutation({
    onSuccess: () => {
      setForm(null);
      showNotice("บันทึกสินค้าแล้ว");
      refreshProducts();
    },
    onError: (error) => showNotice(error.message),
  });
  const setProductStatus = trpc.seller.setProductStatus.useMutation({
    onSuccess: () => {
      showNotice("อัปเดตสถานะสินค้าแล้ว");
      refreshProducts();
    },
    onError: (error) => showNotice(error.message),
  });
  const deleteProduct = trpc.seller.deleteProduct.useMutation({
    onSuccess: () => {
      showNotice("ลบสินค้าแล้ว");
      refreshProducts();
    },
    onError: (error) => showNotice(error.message),
  });

  const pending =
    createProduct.isPending ||
    updateProduct.isPending ||
    setProductStatus.isPending ||
    deleteProduct.isPending ||
    uploading;

  const openCreate = () => setForm(emptyForm);
  const openEdit = (product: ProductItem) => {
    setForm({
      id: product.id,
      name: product.name,
      categoryId: product.categoryId,
      description: product.description,
      price: String(product.basePrice / 100),
      stock: String(product.stock),
      unit: product.unit || "ชิ้น",
      imageUrl: product.images[0]?.url ?? "",
      status: product.status,
    });
  };

  const submit = () => {
    if (!form) return;
    const basePrice = Math.round(Number(form.price) * 100);
    const stockValue = Math.max(0, Math.floor(Number(form.stock || 0)));
    const payload = {
      name: form.name,
      categoryId: form.categoryId,
      description: form.description || form.name,
      basePrice,
      stock: stockValue,
      unit: form.unit || "ชิ้น",
      imageUrl: form.imageUrl || undefined,
      status: form.status,
    };
    if (form.id) updateProduct.mutate({ productId: form.id, ...payload });
    else createProduct.mutate(payload);
  };

  async function uploadImage(file: File) {
    if (!form) return;
    setUploading(true);
    setNotice("");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "อัปโหลดรูปไม่สำเร็จ");
      setForm({ ...form, imageUrl: result.url });
      showNotice("อัปโหลดรูปแล้ว กดบันทึกเพื่อใช้รูปนี้");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "อัปโหลดรูปไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  }

  const canSubmit =
    Boolean(form?.name.trim()) &&
    Boolean(form?.categoryId) &&
    Number.isFinite(Number(form?.price)) &&
    Number(form?.price) > 0 &&
    !pending;

  return (
    <div className="space-y-5">
      <section className="rounded-lg bg-neutral-950 p-5 text-white shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
              Product Manager
            </p>
            <h1 className="mt-2 text-2xl font-black">สินค้าของฉัน</h1>
            <p className="mt-2 text-sm text-white/70">
              เพิ่ม แก้ไข ปิดขาย และส่งสินค้าให้แอดมินตรวจอนุมัติ
            </p>
          </div>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" /> เพิ่มสินค้า
          </Button>
        </div>
      </section>

      {notice && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          {notice}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="ทั้งหมด" value={stats.total} tone="orange" />
        <Metric label="เปิดขาย" value={stats.active} tone="emerald" />
        <Metric label="ขายแล้ว" value={stats.sold} tone="amber" />
        <Metric label="ใกล้หมด" value={stats.lowStock} tone="rose" />
      </div>

      <Card className="p-4">
        <div className="grid gap-3 lg:grid-cols-[1fr_220px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาชื่อสินค้า หมวดหมู่ หรือรายละเอียด"
              className="h-11 w-full rounded-lg border border-neutral-200 pl-9 pr-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </label>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as ProductStatus | "ALL")}
            className="h-11 rounded-lg border border-neutral-200 px-3 text-sm font-semibold outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
          >
            <option value="ALL">ทุกสถานะ</option>
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-neutral-500">กำลังโหลด...</Card>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-lg border border-dashed border-neutral-300 bg-white p-10 text-center shadow-sm">
          <Package className="h-10 w-10 text-neutral-300" />
          <p className="mt-2 text-sm font-semibold text-neutral-700">ไม่พบสินค้า</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((product) => (
            <ProductRow
              key={product.id}
              product={product}
              pending={pending}
              onEdit={() => openEdit(product)}
              onSetStatus={(nextStatus) =>
                setProductStatus.mutate({ productId: product.id, status: nextStatus })
              }
              onDelete={() => {
                if (window.confirm("ลบสินค้านี้?")) {
                  deleteProduct.mutate({ productId: product.id });
                }
              }}
            />
          ))}
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40 p-3 sm:items-center sm:justify-center">
          <Card className="max-h-[92vh] w-full max-w-3xl overflow-y-auto">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadImage(file);
                event.currentTarget.value = "";
              }}
            />
            <div className="flex items-start justify-between gap-3 border-b border-neutral-100 p-4">
              <div>
                <h2 className="text-lg font-black text-neutral-950">
                  {form.id ? "แก้ไขสินค้า" : "เพิ่มสินค้า"}
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  การแก้ไขชื่อ รูป ราคา หรือรายละเอียดจะส่งกลับไปรอแอดมินอนุมัติ
                </p>
              </div>
              <Button type="button" variant="ghost" size="icon" disabled={pending} onClick={() => setForm(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid gap-4 p-4 lg:grid-cols-[220px_1fr]">
              <div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400"
                >
                  {form.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={form.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : uploading ? (
                    <Loader2 className="h-8 w-8 animate-spin" />
                  ) : (
                    <div className="text-center">
                      <Camera className="mx-auto h-8 w-8" />
                      <div className="mt-2 text-xs font-bold">อัปโหลดรูป</div>
                    </div>
                  )}
                </button>
                {form.imageUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-2 w-full"
                    disabled={pending}
                    onClick={() => setForm({ ...form, imageUrl: "" })}
                  >
                    ลบรูป
                  </Button>
                )}
              </div>
              <div className="grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="ชื่อสินค้า">
                    <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} />
                  </Field>
                  <Field label="หมวดหมู่">
                    <select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })} className={inputClass}>
                      <option value="">เลือกหมวดหมู่</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="ราคา (บาท)">
                    <input value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} className={inputClass} />
                  </Field>
                  <Field label="คงเหลือ">
                    <input value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} className={inputClass} />
                  </Field>
                  <Field label="หน่วย">
                    <input value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} className={inputClass} />
                  </Field>
                </div>
                <Field label="สถานะ">
                  <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ProductStatus })} className={inputClass}>
                    {Object.entries(STATUS_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="รายละเอียด">
                  <textarea
                    value={form.description}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                    rows={5}
                    className={`${inputClass} h-auto resize-none py-2`}
                  />
                </Field>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-neutral-100 p-4">
              <Button type="button" variant="outline" disabled={pending} onClick={() => setForm(null)}>
                ยกเลิก
              </Button>
              <Button type="button" disabled={!canSubmit} onClick={submit}>
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                บันทึกสินค้า
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function ProductRow({
  product,
  pending,
  onEdit,
  onSetStatus,
  onDelete,
}: {
  product: ProductItem;
  pending: boolean;
  onEdit: () => void;
  onSetStatus: (status: ProductStatus) => void;
  onDelete: () => void;
}) {
  const canActivate = product.approvalStatus === "APPROVED";
  return (
    <Card className="grid gap-3 p-3 lg:grid-cols-[72px_minmax(0,1fr)_auto] lg:items-center">
      <div className="flex h-18 w-18 items-center justify-center overflow-hidden rounded-lg bg-orange-50">
        {product.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.images[0].url} alt={product.name} className="h-full w-full object-cover" />
        ) : (
          <Package className="h-7 w-7 text-orange-500" />
        )}
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="line-clamp-1 text-sm font-black text-neutral-950">{product.name}</h3>
          <Badge tone={product.status === "ACTIVE" ? "green" : product.status === "HIDDEN" ? "slate" : "amber"}>
            {STATUS_LABEL[product.status]}
          </Badge>
          <Badge tone={product.approvalStatus === "APPROVED" ? "green" : product.approvalStatus === "REJECTED" ? "red" : "amber"}>
            {APPROVAL_LABEL[product.approvalStatus]}
          </Badge>
        </div>
        <div className="mt-1 flex flex-wrap gap-3 text-xs text-neutral-500">
          <span>{product.category.name}</span>
          <span>{formatBaht(product.basePrice)} / {product.unit || "ชิ้น"}</span>
          <span>คงเหลือ {product.stock.toLocaleString()}</span>
          <span>ขายแล้ว {product.soldCount.toLocaleString()} {product.unit || "ชิ้น"}</span>
        </div>
        {product.approvalStatus !== "APPROVED" && (
          <div className="mt-2 flex items-center gap-1 text-xs font-semibold text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            สินค้าจะแสดงหน้าร้านหลังแอดมินอนุมัติ
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2 lg:justify-end">
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={onEdit}>
          <Pencil className="h-4 w-4" />
          แก้ไข
        </Button>
        {product.status === "ACTIVE" ? (
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => onSetStatus("HIDDEN")}>
            <EyeOff className="h-4 w-4" />
            ปิดขาย
          </Button>
        ) : (
          <Button type="button" size="sm" variant="outline" disabled={pending || !canActivate} onClick={() => onSetStatus("ACTIVE")}>
            <Eye className="h-4 w-4" />
            เปิดขาย
          </Button>
        )}
        <Button type="button" size="sm" variant="destructive" disabled={pending || product._count.orderItems > 0} onClick={onDelete}>
          <Trash2 className="h-4 w-4" />
          ลบ
        </Button>
      </div>
    </Card>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "orange" | "emerald" | "amber" | "rose";
}) {
  const toneClass = {
    orange: "bg-orange-100 text-orange-700",
    emerald: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
    rose: "bg-rose-100 text-rose-700",
  }[tone];
  return (
    <Card className="p-4">
      <div className="text-xs font-bold text-neutral-500">{label}</div>
      <div className="mt-1 flex items-center justify-between gap-3">
        <div className="text-2xl font-black text-neutral-950">{value.toLocaleString()}</div>
        <div className={cn("h-3 w-3 rounded-full", toneClass)} />
      </div>
    </Card>
  );
}

function Badge({ tone, children }: { tone: "green" | "amber" | "red" | "slate"; children: React.ReactNode }) {
  const toneClass = {
    green: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
    red: "bg-red-100 text-red-700",
    slate: "bg-neutral-100 text-neutral-600",
  }[tone];
  return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", toneClass)}>{children}</span>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-neutral-500">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

const inputClass =
  "h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100";
