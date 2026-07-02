"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { inferRouterOutputs } from "@trpc/server";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Download,
  Eye,
  EyeOff,
  FileUp,
  ImageIcon,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Square,
  CheckSquare,
  Trash2,
} from "lucide-react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
import { Button } from "@/components/ui/button";
import { cn, formatBaht } from "@/lib/utils";
import {
  AdminConfirmDialog,
  AdminPage,
  AdminPanel,
  AdminStatCard,
  AdminToastStack,
  type AdminToast,
  EmptyState,
  Field,
  inputClass,
  Loading,
  StatusBadge,
} from "@/components/admin-ui";

const STATUS = ["DRAFT", "ACTIVE", "HIDDEN", "OUT_OF_STOCK"] as const;
type ProductStatus = (typeof STATUS)[number];
type ProductRow = inferRouterOutputs<AppRouter>["admin"]["products"]["items"][number];

const STATUS_LABEL: Record<
  ProductStatus,
  { label: string; tone: "slate" | "blue" | "green" | "amber" | "red" | "violet" }
> = {
  DRAFT: { label: "ฉบับร่าง", tone: "slate" },
  ACTIVE: { label: "เปิดขาย", tone: "green" },
  HIDDEN: { label: "ซ่อน", tone: "amber" },
  OUT_OF_STOCK: { label: "สินค้าหมด", tone: "red" },
};

export default function AdminProductsPage() {
  const utils = trpc.useUtils();
  const [filters, setFilters] = useState({
    search: "",
    status: "ALL" as ProductStatus | "ALL",
    approvalStatus: "ALL" as "ALL" | "PENDING" | "APPROVED" | "REJECTED",
    shopId: "",
    shopSearch: "",
    shopStatus: "ALL" as "ALL" | "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED",
    categoryId: "",
    minPrice: "",
    maxPrice: "",
    createdFrom: "",
    createdTo: "",
    imageFilter: "ALL" as "ALL" | "WITH_IMAGE" | "WITHOUT_IMAGE",
    lowStockOnly: false,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [shopPickerOpen, setShopPickerOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<ProductStatus | "">("");
  const [bulkCategoryId, setBulkCategoryId] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<ProductRow | null>(null);
  const [notices, setNotices] = useState<AdminToast[]>([]);
  const importInputRef = useRef<HTMLInputElement>(null);

  const queryInput = useMemo(
    () => ({
      search: filters.search || undefined,
      status: filters.status,
      approvalStatus: filters.approvalStatus,
      shopId: filters.shopId || undefined,
      shopStatus: filters.shopStatus,
      categoryId: filters.categoryId || undefined,
      minPrice: filters.minPrice ? Math.round(Number(filters.minPrice) * 100) : undefined,
      maxPrice: filters.maxPrice ? Math.round(Number(filters.maxPrice) * 100) : undefined,
      createdFrom: filters.createdFrom ? new Date(filters.createdFrom) : undefined,
      createdTo: filters.createdTo ? nextDate(filters.createdTo) : undefined,
      imageFilter: filters.imageFilter,
      lowStockOnly: filters.lowStockOnly,
      page,
      pageSize,
    }),
    [filters, page, pageSize],
  );

  const { data, isLoading } = trpc.admin.products.useQuery(queryInput);
  const { data: options } = trpc.admin.productOptions.useQuery({
    shopSearch: filters.shopSearch || undefined,
    selectedShopId: filters.shopId || undefined,
  });
  const refreshProducts = () => utils.admin.products.invalidate();
  const showNotice = (notice: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const deleteProduct = trpc.admin.deleteProduct.useMutation({
    onSuccess: () => {
      refreshProducts();
      setConfirmDelete(null);
      showNotice({ tone: "success", title: "ลบสินค้าแล้ว" });
    },
    onError: (error) => {
      showNotice({ tone: "error", title: "ลบสินค้าไม่สำเร็จ", message: error.message });
    },
  });
  const setStatus = trpc.admin.setProductStatus.useMutation({
    onSuccess: (_product, variables) => {
      refreshProducts();
      showNotice({ tone: "success", title: "อัปเดตสถานะสินค้าแล้ว", message: STATUS_LABEL[variables.status].label });
    },
    onError: (error) => {
      showNotice({ tone: "error", title: "อัปเดตสถานะไม่สำเร็จ", message: error.message });
    },
  });
  const bulkAction = trpc.admin.bulkProductAction.useMutation({
    onSuccess: () => {
      refreshProducts();
      setSelectedIds([]);
      setBulkStatus("");
      setBulkCategoryId("");
      showNotice({ tone: "success", title: "อัปเดตสินค้าที่เลือกแล้ว" });
    },
    onError: (error) => {
      showNotice({ tone: "error", title: "Bulk action ไม่สำเร็จ", message: error.message });
    },
  });
  const importCsv = trpc.admin.importProductsCsv.useMutation({
    onSuccess: () => {
      refreshProducts();
      if (importInputRef.current) importInputRef.current.value = "";
      showNotice({ tone: "success", title: "Import CSV แล้ว" });
    },
    onError: (error) => {
      showNotice({ tone: "error", title: "Import CSV ไม่สำเร็จ", message: error.message });
    },
  });

  const products = data?.items ?? [];
  const totalItems = data?.totalItems ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const currentPage = data?.page ?? page;
  const currentPageSize = data?.pageSize ?? pageSize;
  const startItem =
    totalItems === 0 ? 0 : currentPage * currentPageSize - currentPageSize + 1;
  const endItem = Math.min(totalItems, currentPage * currentPageSize);

  function updateFilters(next: Partial<typeof filters>) {
    setFilters((prev) => ({ ...prev, ...next }));
    setPage(1);
    setSelectedIds([]);
  }

  const allPageSelected =
    products.length > 0 && products.every((product) => selectedIds.includes(product.id));

  function toggleSelectAll() {
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !products.some((product) => product.id === id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...products.map((product) => product.id)])));
    }
  }

  function exportCsv() {
    const rows = [
      [
        "id",
        "sku",
        "name",
        "shop",
        "category",
        "unit",
        "status",
        "price_baht",
        "stock",
        "cost_price_baht",
        "list_price_baht",
        "taxRatePct",
        "sold",
        "variants",
        "created_at",
      ],
      ...products.map((product) => [
        product.id,
        product.sku ?? "",
        product.name,
        product.shop.name,
        product.category.name,
        product.unit ?? "ชิ้น",
        product.status,
        String(product.basePrice / 100),
        String(product.stock),
        String((product.costPrice ?? 0) / 100),
        product.listPrice ? String(product.listPrice / 100) : "",
        String(product.taxRatePct ?? 0),
        String(product.soldCount),
        String(product._count.variants),
        product.createdAt.toISOString(),
      ]),
    ];
    downloadCsv(`products-page-${currentPage}.csv`, rows);
  }

  async function handleImport(file: File) {
    const text = await file.text();
    const rows = parseCsv(text);
    importCsv.mutate({
      rows: rows.map((row) => ({
        name: row.name,
        sku: row.sku || undefined,
        unit: row.unit || "ชิ้น",
        shopId: row.shopId,
        categoryId: row.categoryId,
        description: row.description || row.name,
        basePrice: Math.round(Number(row.price || row.price_baht || row.basePrice || 0) * 100),
        stock: Math.max(0, Math.floor(Number(row.stock || 0))),
        costPrice: Math.round(Number(row.costPrice || row.cost_price_baht || 0) * 100),
        listPrice: row.listPrice || row.list_price_baht
          ? Math.round(Number(row.listPrice || row.list_price_baht) * 100)
          : undefined,
        taxRatePct: row.taxRatePct ? Number(row.taxRatePct) : undefined,
        status: (row.status || "ACTIVE") as ProductStatus,
        imageUrl: row.imageUrl || undefined,
      })),
    });
  }

  return (
    <AdminPage
      title="จัดการสินค้า"
      eyebrow="Catalog CRUD"
      actions={
        <>
          <input
            ref={importInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleImport(file).catch((error: unknown) => alert(String(error)));
            }}
          />
          <Button variant="adminOutline" onClick={() => importInputRef.current?.click()}>
            {importCsv.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileUp className="h-4 w-4" />
            )}
            Import CSV
          </Button>
          <Button variant="adminOutline" onClick={exportCsv} disabled={products.length === 0}>
            <Download className="h-4 w-4" /> Export
          </Button>
          <Button variant="admin" asChild>
            <Link href="/admin/products/new">
              <Plus className="h-4 w-4" /> เพิ่มสินค้า
            </Link>
          </Button>
        </>
      }
    >
      <AdminToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <AdminStatCard
          active={filters.status === "ALL"}
          label="สินค้าทั้งหมด"
          value={(data?.stats.total ?? 0).toLocaleString()}
          icon={<Package />}
          tone="blue"
          onClick={() => updateFilters({ status: "ALL" })}
        />
        <AdminStatCard
          active={filters.status === "ACTIVE"}
          label="เปิดขาย"
          value={(data?.stats.active ?? 0).toLocaleString()}
          icon={<CircleCheck />}
          tone="green"
          onClick={() => updateFilters({ status: "ACTIVE" })}
        />
        <AdminStatCard
          active={filters.status === "HIDDEN"}
          label="ซ่อน"
          value={(data?.stats.hidden ?? 0).toLocaleString()}
          icon={<EyeOff />}
          tone="amber"
          onClick={() => updateFilters({ status: "HIDDEN" })}
        />
        <AdminStatCard
          active={filters.status === "DRAFT"}
          label="ฉบับร่าง"
          value={(data?.stats.draft ?? 0).toLocaleString()}
          icon={<Pencil />}
          tone="slate"
          onClick={() => updateFilters({ status: "DRAFT" })}
        />
        <AdminStatCard
          active={filters.status === "OUT_OF_STOCK"}
          label="สินค้าหมด"
          value={(data?.stats.outOfStock ?? 0).toLocaleString()}
          icon={<AlertTriangle />}
          tone="red"
          onClick={() => updateFilters({ status: "OUT_OF_STOCK" })}
        />
      </div>

      <AdminPanel
        title="Bulk actions"
        meta={`เลือกแล้ว ${selectedIds.length.toLocaleString()} รายการ`}
        className={selectedIds.length === 0 ? "hidden" : undefined}
        actions={
          <Button variant="adminOutline" size="sm" onClick={() => setSelectedIds([])}>
            ยกเลิกเลือก
          </Button>
        }
      >
        <div className="grid gap-3 p-5 md:grid-cols-[180px_220px_auto] md:items-end">
          <Field label="เปลี่ยนสถานะ">
            <select
              value={bulkStatus}
              onChange={(event) => setBulkStatus(event.target.value as ProductStatus | "")}
              className={`${inputClass} w-full`}
            >
              <option value="">ไม่เปลี่ยนสถานะ</option>
              {STATUS.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="เปลี่ยนหมวดหมู่">
            <select
              value={bulkCategoryId}
              onChange={(event) => setBulkCategoryId(event.target.value)}
              className={`${inputClass} w-full`}
            >
              <option value="">ไม่เปลี่ยนหมวดหมู่</option>
              {options?.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
          <Button
            variant="admin"
            disabled={
              bulkAction.isPending ||
              selectedIds.length === 0 ||
              (!bulkStatus && !bulkCategoryId)
            }
            onClick={() =>
              bulkAction.mutate({
                productIds: selectedIds,
                status: bulkStatus || undefined,
                categoryId: bulkCategoryId || undefined,
              })
            }
          >
            {bulkAction.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            ใช้กับรายการที่เลือก
          </Button>
        </div>
      </AdminPanel>

      <AdminPanel
        title="ตัวกรองสินค้า"
        meta="ค้นหาและคัดกรองข้อมูลก่อนจัดการสินค้า"
        className="overflow-visible"
        actions={
          <Button
            variant="adminOutline"
            size="sm"
            onClick={() => {
              setFilters({
                search: "",
                status: "ALL",
                approvalStatus: "ALL",
                shopId: "",
                shopSearch: "",
                shopStatus: "ALL",
                categoryId: "",
                minPrice: "",
                maxPrice: "",
                createdFrom: "",
                createdTo: "",
                imageFilter: "ALL",
                lowStockOnly: false,
              });
              setPage(1);
            }}
          >
            ล้างตัวกรอง
          </Button>
        }
      >
        <div className="grid gap-3 overflow-visible p-5 md:grid-cols-[1fr_180px_220px_220px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={filters.search}
              onChange={(event) =>
                updateFilters({ search: event.target.value })
              }
              placeholder="ค้นหาชื่อสินค้า"
              className={`${inputClass} w-full pl-9`}
            />
          </label>
          <select
            value={filters.status}
            onChange={(event) =>
              updateFilters({
                status: event.target.value as ProductStatus | "ALL",
              })
            }
            className={`${inputClass} w-full`}
          >
            <option value="ALL">ทุกสถานะ</option>
            {STATUS.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABEL[status].label}
              </option>
            ))}
          </select>
          <div className="relative z-40">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={filters.shopSearch}
              onChange={(event) =>
                updateFilters({ shopSearch: event.target.value, shopId: "" })
              }
              onFocus={() => setShopPickerOpen(true)}
              onBlur={() => setTimeout(() => setShopPickerOpen(false), 120)}
              placeholder="ทุกร้านค้า / ค้นหาร้านค้า"
              className={`${inputClass} w-full pl-9`}
            />
            {shopPickerOpen && (
              <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-[120] max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl shadow-slate-950/10">
                <button
                  type="button"
                  className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    updateFilters({ shopId: "", shopSearch: "" });
                    setShopPickerOpen(false);
                  }}
                >
                  ทุกร้านค้า
                </button>
                {options?.shops.map((shop) => (
                  <button
                    key={shop.id}
                    type="button"
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      updateFilters({ shopId: shop.id, shopSearch: shop.name });
                      setShopPickerOpen(false);
                    }}
                  >
                    <span className="block truncate font-medium text-slate-950">
                      {shop.name}
                    </span>
                    <span className="text-xs text-slate-400">{shop.status}</span>
                  </button>
                ))}
                {options?.shops.length === 0 && (
                  <div className="px-3 py-4 text-center text-sm text-slate-400">
                    ไม่พบร้านค้า
                  </div>
                )}
              </div>
            )}
          </div>
          <select
            value={filters.categoryId}
            onChange={(event) =>
              updateFilters({ categoryId: event.target.value })
            }
            className={`${inputClass} w-full`}
          >
            <option value="">ทุกหมวดหมู่</option>
            {options?.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-3 border-t border-slate-100 p-5 md:grid-cols-4 xl:grid-cols-8">
          <input
            type="number"
            min="0"
            value={filters.minPrice}
            onChange={(event) => updateFilters({ minPrice: event.target.value })}
            placeholder="ราคาต่ำสุด"
            className={`${inputClass} w-full`}
          />
          <input
            type="number"
            min="0"
            value={filters.maxPrice}
            onChange={(event) => updateFilters({ maxPrice: event.target.value })}
            placeholder="ราคาสูงสุด"
            className={`${inputClass} w-full`}
          />
          <input
            type="date"
            value={filters.createdFrom}
            onChange={(event) => updateFilters({ createdFrom: event.target.value })}
            className={`${inputClass} w-full`}
          />
          <input
            type="date"
            value={filters.createdTo}
            onChange={(event) => updateFilters({ createdTo: event.target.value })}
            className={`${inputClass} w-full`}
          />
          <select
            value={filters.shopStatus}
            onChange={(event) =>
              updateFilters({
                shopStatus: event.target.value as typeof filters.shopStatus,
              })
            }
            className={`${inputClass} w-full`}
          >
            <option value="ALL">สถานะร้านทั้งหมด</option>
            <option value="APPROVED">ร้านอนุมัติแล้ว</option>
            <option value="PENDING">ร้านรออนุมัติ</option>
            <option value="SUSPENDED">ร้านถูกระงับ</option>
            <option value="REJECTED">ร้านถูกปฏิเสธ</option>
          </select>
          <select
            value={filters.imageFilter}
            onChange={(event) =>
              updateFilters({
                imageFilter: event.target.value as typeof filters.imageFilter,
              })
            }
            className={`${inputClass} w-full`}
          >
            <option value="ALL">รูปสินค้าทั้งหมด</option>
            <option value="WITH_IMAGE">มีรูปสินค้า</option>
            <option value="WITHOUT_IMAGE">ไม่มีรูปสินค้า</option>
          </select>
          <select
            value={filters.approvalStatus}
            onChange={(event) =>
              updateFilters({
                approvalStatus: event.target.value as typeof filters.approvalStatus,
              })
            }
            className={`${inputClass} w-full`}
          >
            <option value="ALL">อนุมัติทั้งหมด</option>
            <option value="APPROVED">อนุมัติแล้ว</option>
            <option value="PENDING">รอตรวจ</option>
            <option value="REJECTED">ปฏิเสธ</option>
          </select>
          <label className="flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={filters.lowStockOnly}
              onChange={(event) => updateFilters({ lowStockOnly: event.target.checked })}
              className="h-4 w-4"
            />
            Stock ต่ำ
          </label>
        </div>
      </AdminPanel>

      {isLoading ? (
        <Loading />
      ) : products.length === 0 ? (
        <EmptyState text="ไม่พบสินค้าตามเงื่อนไขที่เลือก" />
      ) : (
        <AdminPanel
          title="รายการสินค้า"
          meta={`แสดง ${startItem.toLocaleString()}-${endItem.toLocaleString()} จาก ${totalItems.toLocaleString()} รายการ`}
          actions={
            <label className="flex items-center gap-2 text-xs text-slate-500">
              แถวต่อหน้า
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10"
              >
                {[10, 20, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          }
        >
          <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <button
              type="button"
              className="text-slate-500 transition hover:text-slate-900"
              onClick={toggleSelectAll}
              aria-label="เลือกทั้งหมดในหน้านี้"
            >
              {allPageSelected ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5" />}
            </button>
            <div className="text-xs text-slate-500">
              เลือกหลายรายการเพื่อใช้ bulk action
            </div>
          </div>

          <div className="grid gap-3 p-4 xl:hidden">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                selected={selectedIds.includes(product.id)}
                onSelect={() =>
                  setSelectedIds((prev) =>
                    prev.includes(product.id)
                      ? prev.filter((id) => id !== product.id)
                      : [...prev, product.id],
                  )
                }
                onToggleStatus={() =>
                  setStatus.mutate({
                    productId: product.id,
                    status: product.status === "HIDDEN" ? "ACTIVE" : "HIDDEN",
                  })
                }
                onDelete={() => setConfirmDelete(product)}
                statusPending={setStatus.isPending}
                deletePending={deleteProduct.isPending}
              />
            ))}
          </div>

          <div className="hidden xl:block">
            <table className="w-full table-fixed text-xs">
              <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                <tr className="border-b border-slate-100">
                  <th className="w-[44px] px-3 py-2 font-semibold"></th>
                  <th className="w-[38%] px-3 py-2 font-semibold">สินค้า</th>
                  <th className="w-[22%] px-3 py-2 font-semibold">ร้าน / หมวด</th>
                  <th className="w-[18%] px-3 py-2 font-semibold">ราคา / Stock</th>
                  <th className="w-[12%] px-3 py-2 font-semibold">สถานะ</th>
                  <th className="w-[128px] px-3 py-2 text-right font-semibold">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((product) => {
                  const selected = selectedIds.includes(product.id);
                  return (
                    <tr key={product.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          className={cn("text-slate-400 transition hover:text-slate-900", selected && "text-emerald-600")}
                          onClick={() =>
                            setSelectedIds((prev) =>
                              selected ? prev.filter((id) => id !== product.id) : [...prev, product.id],
                            )
                          }
                          aria-label={`เลือก ${product.name}`}
                        >
                          {selected ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5" />}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <ProductIdentity product={product} />
                      </td>
                      <td className="px-3 py-3">
                        <div className="break-words font-medium text-slate-800">{product.shop.name}</div>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <StatusBadge tone={product.shop.status === "APPROVED" ? "green" : product.shop.status === "PENDING" ? "amber" : "slate"}>
                            {product.shop.status}
                          </StatusBadge>
                          <StatusBadge tone="blue">{product.category.name}</StatusBadge>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <ProductPriceStock product={product} />
                      </td>
                      <td className="px-3 py-3">
                        <ProductStatusBlock product={product} />
                      </td>
                      <td className="px-3 py-3">
                        <ProductActions
                          product={product}
                          onToggleStatus={() =>
                            setStatus.mutate({
                              productId: product.id,
                              status: product.status === "HIDDEN" ? "ACTIVE" : "HIDDEN",
                            })
                          }
                          onDelete={() => setConfirmDelete(product)}
                          statusPending={setStatus.isPending}
                          deletePending={deleteProduct.isPending}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {deleteProduct.error && (
            <div className="border-t border-red-100 bg-red-50 px-5 py-3 text-sm text-red-700">
              {deleteProduct.error.message}
            </div>
          )}
          <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-slate-500">
              หน้า {(data?.page ?? page).toLocaleString()} จาก {totalPages.toLocaleString()}
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="adminOutline"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                <ChevronLeft className="h-4 w-4" /> ก่อนหน้า
              </Button>
              <Button
                size="sm"
                variant="adminOutline"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              >
                ถัดไป <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </AdminPanel>
      )}

      {confirmDelete && (
        <AdminConfirmDialog
          icon={<Trash2 className="h-5 w-5" />}
          title="ยืนยันการลบสินค้า"
          description={
            <>
              ต้องการลบ <span className="font-semibold text-slate-950">{confirmDelete.name}</span> ใช่ไหม?
              หากสินค้ามีประวัติคำสั่งซื้อ ระบบจะปฏิเสธการลบเพื่อรักษาข้อมูลย้อนหลัง
            </>
          }
          pending={deleteProduct.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteProduct.mutate({ productId: confirmDelete.id })}
          confirmLabel={<><Trash2 className="h-4 w-4" /> ลบสินค้า</>}
        />
      )}
    </AdminPage>
  );
}

function ProductCard({
  product,
  selected,
  statusPending,
  deletePending,
  onSelect,
  onToggleStatus,
  onDelete,
}: {
  product: ProductRow;
  selected: boolean;
  statusPending: boolean;
  deletePending: boolean;
  onSelect: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
}) {
  return (
    <div className={cn("rounded-lg border bg-white p-3 shadow-sm", selected ? "border-emerald-300 ring-2 ring-emerald-500/10" : "border-slate-200")}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          className={cn("mt-2 text-slate-400 transition hover:text-slate-900", selected && "text-emerald-600")}
          onClick={onSelect}
          aria-label={`เลือก ${product.name}`}
        >
          {selected ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5" />}
        </button>
        <div className="min-w-0 flex-1">
          <ProductIdentity product={product} />
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-slate-50 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">ร้าน / หมวด</div>
          <div className="mt-1 break-words text-sm font-semibold text-slate-950">{product.shop.name}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <StatusBadge tone={product.shop.status === "APPROVED" ? "green" : product.shop.status === "PENDING" ? "amber" : "slate"}>
              {product.shop.status}
            </StatusBadge>
            <StatusBadge tone="blue">{product.category.name}</StatusBadge>
          </div>
        </div>
        <div className="rounded-lg bg-slate-50 p-3">
          <ProductPriceStock product={product} />
        </div>
      </div>
      <div className="mt-3">
        <ProductStatusBlock product={product} />
      </div>
      <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
        <ProductActions product={product} statusPending={statusPending} deletePending={deletePending} onToggleStatus={onToggleStatus} onDelete={onDelete} />
      </div>
    </div>
  );
}

function ProductIdentity({ product }: { product: ProductRow }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400 ring-1 ring-slate-200">
        {product.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.images[0].url} alt={product.name} className="h-full w-full object-cover" />
        ) : (
          <ImageIcon className="h-5 w-5" />
        )}
      </div>
      <div className="min-w-0">
        <div className="break-words font-semibold text-slate-950">{product.name}</div>
        <div className="mt-0.5 break-words text-xs text-slate-400">SKU: {product.sku || "-"}</div>
        <div className="mt-0.5 break-words text-xs text-slate-400">
          {[product.brand, product.model].filter(Boolean).join(" ") || "-"}
        </div>
        <div className="mt-0.5 text-xs text-slate-500">
          ขาย {product.soldCount.toLocaleString()} · variant {product._count.variants.toLocaleString()}
        </div>
        <div className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-500">{product.description}</div>
      </div>
    </div>
  );
}

function ProductPriceStock({ product }: { product: ProductRow }) {
  return (
    <div>
      <div className="text-sm font-semibold text-slate-950">{formatBaht(product.basePrice)}</div>
      <div className="mt-1 text-xs leading-5 text-slate-500">
        ต่อ {product.unit ?? "ชิ้น"} · ต้นทุน {formatBaht(product.costPrice ?? 0)}
      </div>
      {product.listPrice && <div className="text-xs leading-5 text-slate-500">ราคาปกติ {formatBaht(product.listPrice)}</div>}
      <div className="text-xs leading-5 text-slate-500">Stock {product.stock.toLocaleString()} · เตือนต่ำ ≤ {product.lowStockThreshold ?? 0}</div>
    </div>
  );
}

function ProductStatusBlock({ product }: { product: ProductRow }) {
  const status = STATUS_LABEL[product.status as ProductStatus];
  const approvalTone =
    product.approvalStatus === "APPROVED"
      ? "green"
      : product.approvalStatus === "PENDING"
        ? "amber"
        : "red";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
      <StatusBadge tone={approvalTone}>{product.approvalStatus}</StatusBadge>
      {product.images.length === 0 && <StatusBadge tone="red">ไม่มีรูป</StatusBadge>}
    </div>
  );
}

function ProductActions({
  product,
  statusPending,
  deletePending,
  onToggleStatus,
  onDelete,
}: {
  product: ProductRow;
  statusPending: boolean;
  deletePending: boolean;
  onToggleStatus: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex justify-end gap-2">
      <Button
        size="sm"
        variant="adminOutline"
        disabled={statusPending}
        onClick={onToggleStatus}
        title={product.status === "HIDDEN" ? "แสดงสินค้า" : "ซ่อนสินค้า"}
      >
        {product.status === "HIDDEN" ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </Button>
      <Button size="sm" variant="adminOutline" asChild title="แก้ไข">
        <Link href={`/admin/products/${product.id}/edit`}>
          <Pencil className="h-4 w-4" />
        </Link>
      </Button>
      <Button size="sm" variant="adminDanger" disabled={deletePending} onClick={onDelete} title="ลบ">
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

function nextDate(value: string) {
  const date = new Date(value);
  date.setDate(date.getDate() + 1);
  return date;
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function parseCsv(text: string) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = splitCsvLine(lines[0]).map((header) =>
    header.replace(/^\uFEFF/, "").trim(),
  );
  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    return headers.reduce<Record<string, string>>((acc, header, index) => {
      acc[header] = cells[index]?.trim() ?? "";
      return acc;
    }, {});
  });
}

function splitCsvLine(line: string) {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    const next = line[i + 1];
    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      i += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}
