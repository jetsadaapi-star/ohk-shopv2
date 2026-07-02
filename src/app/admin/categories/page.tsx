"use client";

import type { inferRouterOutputs } from "@trpc/server";
import { CheckCircle2, Edit3, FolderTree, Package, Plus, Search, Shapes, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/category-icon";
import {
  AdminConfirmDialog,
  AdminModal,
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

type CategoryRow = inferRouterOutputs<AppRouter>["admin"]["categories"][number];

export default function AdminCategoriesPage() {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.admin.categories.useQuery(undefined, {
    staleTime: 30_000,
  });
  const categories = useMemo(() => data ?? [], [data]);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<{ id?: string; name: string; iconName: string }>({ name: "", iconName: "" });
  const [confirmDelete, setConfirmDelete] = useState<CategoryRow | null>(null);
  const [notices, setNotices] = useState<AdminToast[]>([]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return categories;
    return categories.filter((category) =>
      [category.name, category.slug, category.iconName ?? ""].some((value) =>
        value.toLowerCase().includes(normalized),
      ),
    );
  }, [categories, query]);

  const stats = useMemo(() => {
    const productCount = categories.reduce((sum, category) => sum + category._count.products, 0);
    const withIcon = categories.filter((category) => category.iconName).length;
    return { total: categories.length, productCount, withIcon };
  }, [categories]);

  const showNotice = (notice: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const create = trpc.admin.createCategory.useMutation({
    onSuccess: () => {
      utils.admin.categories.invalidate();
      setForm({ name: "", iconName: "" });
      setModalOpen(false);
      showNotice({ tone: "success", title: "เพิ่มหมวดหมู่แล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "เพิ่มหมวดหมู่ไม่สำเร็จ", message: error.message }),
  });
  const update = trpc.admin.updateCategory.useMutation({
    onSuccess: () => {
      utils.admin.categories.invalidate();
      setForm({ name: "", iconName: "" });
      setModalOpen(false);
      showNotice({ tone: "success", title: "บันทึกหมวดหมู่แล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "บันทึกหมวดหมู่ไม่สำเร็จ", message: error.message }),
  });
  const deleteCategory = trpc.admin.deleteCategory.useMutation({
    onSuccess: () => {
      utils.admin.categories.invalidate();
      setConfirmDelete(null);
      showNotice({ tone: "success", title: "ลบหมวดหมู่แล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "ลบหมวดหมู่ไม่สำเร็จ", message: error.message }),
  });

  const pending = create.isPending || update.isPending;
  const canSubmit = form.name.trim().length >= 2 && !pending;

  function openCreate() {
    setForm({ name: "", iconName: "" });
    setModalOpen(true);
  }

  function openEdit(category: CategoryRow) {
    setForm({ id: category.id, name: category.name, iconName: category.iconName ?? "" });
    setModalOpen(true);
  }

  function submit() {
    const payload = { name: form.name.trim(), iconName: form.iconName.trim() || undefined };
    if (form.id) {
      update.mutate({ categoryId: form.id, ...payload });
    } else {
      create.mutate(payload);
    }
  }

  return (
    <AdminPage
      title="หมวดหมู่สินค้า"
      eyebrow="Catalog Taxonomy"
      actions={
        <Button variant="admin" onClick={openCreate}>
          <Plus className="h-4 w-4" /> เพิ่มหมวดหมู่
        </Button>
      }
    >
      <AdminToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <div className="grid gap-3 md:grid-cols-3">
        <AdminStatCard icon={<FolderTree />} label="หมวดหมู่ทั้งหมด" value={stats.total.toLocaleString()} tone="blue" />
        <AdminStatCard icon={<Package />} label="สินค้าผูกอยู่" value={stats.productCount.toLocaleString()} tone="green" />
        <AdminStatCard icon={<Shapes />} label="มีไอคอนแล้ว" value={stats.withIcon.toLocaleString()} tone="amber" />
      </div>

      <AdminPanel title="ตัวกรอง" meta={`${filtered.length.toLocaleString()} จาก ${categories.length.toLocaleString()} หมวดหมู่`}>
        <div className="p-4">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาชื่อหมวดหมู่, slug หรือชื่อไอคอน"
              className={`${inputClass} w-full pl-9`}
            />
          </label>
        </div>
      </AdminPanel>

      <AdminPanel title="รายการหมวดหมู่" meta="ดูและเพิ่มหมวดหมู่สินค้า">
        {isLoading ? (
          <div className="p-4">
            <Loading />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState text="ไม่พบหมวดหมู่ตามเงื่อนไข" />
          </div>
        ) : (
          <>
            <div className="grid gap-3 p-4 lg:hidden">
              {filtered.map((category) => (
                <CategoryCard key={category.id} category={category} onEdit={openEdit} onDelete={setConfirmDelete} />
              ))}
            </div>
            <div className="hidden lg:block">
              <table className="w-full table-fixed text-xs">
                <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                  <tr className="border-b border-slate-100">
                    <th className="w-[42%] px-3 py-2 font-semibold">หมวดหมู่</th>
                    <th className="px-3 py-2 font-semibold">Slug</th>
                    <th className="px-3 py-2 font-semibold">ไอคอน</th>
                    <th className="px-3 py-2 font-semibold">สินค้า</th>
                    <th className="w-[120px] px-3 py-2 text-right font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((category) => (
                    <tr key={category.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 ring-1 ring-slate-200">
                            <CategoryIcon name={category.iconName} className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-slate-950">{category.name}</div>
                            <div className="mt-0.5 text-[11px] text-slate-500">ลำดับ {category.sortOrder + 1}</div>
                          </div>
                        </div>
                      </td>
                      <td className="break-words px-3 py-3 text-slate-600">{category.slug}</td>
                      <td className="break-words px-3 py-3 text-slate-600">{category.iconName ?? "-"}</td>
                      <td className="px-3 py-3">
                        <StatusBadge tone={category._count.products > 0 ? "green" : "slate"}>
                          {category._count.products.toLocaleString()} รายการ
                        </StatusBadge>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(category)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                            title="แก้ไข"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(category)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            title="ลบ"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </AdminPanel>

      {modalOpen && (
        <AdminModal title={form.id ? "แก้ไขหมวดหมู่" : "เพิ่มหมวดหมู่ใหม่"} onClose={() => !pending && setModalOpen(false)}>
          <div className="grid gap-4 md:grid-cols-[120px_1fr]">
            <div className="flex aspect-square items-center justify-center rounded-lg bg-blue-50 text-blue-700 ring-1 ring-slate-200">
              <CategoryIcon name={form.iconName} className="h-9 w-9" />
            </div>
            <div className="space-y-4">
              <Field label="ชื่อหมวดหมู่">
                <input
                  value={form.name}
                  onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                  className={`${inputClass} w-full`}
                  placeholder="เช่น ผ้าไหม"
                />
              </Field>
              <Field label="ชื่อไอคอน lucide">
                <input
                  value={form.iconName}
                  onChange={(event) => setForm((prev) => ({ ...prev, iconName: event.target.value }))}
                  className={`${inputClass} w-full`}
                  placeholder="เช่น Shirt, Package, Gem"
                />
              </Field>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="adminOutline" disabled={pending} onClick={() => setModalOpen(false)}>
                  ยกเลิก
                </Button>
                <Button
                  variant="admin"
                  disabled={!canSubmit}
                  onClick={submit}
                >
                  <CheckCircle2 className="h-4 w-4" /> {form.id ? "บันทึก" : "เพิ่มหมวดหมู่"}
                </Button>
              </div>
            </div>
          </div>
        </AdminModal>
      )}

      {confirmDelete && (
        <AdminConfirmDialog
          icon={<Trash2 className="h-5 w-5" />}
          title="ยืนยันการลบหมวดหมู่"
          description={
            <>
              ต้องการลบ <span className="font-semibold text-slate-950">{confirmDelete.name}</span> ใช่ไหม?
              ระบบจะไม่อนุญาตหากมีสินค้าหรือหมวดย่อยผูกอยู่
            </>
          }
          pending={deleteCategory.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteCategory.mutate({ categoryId: confirmDelete.id })}
          confirmLabel={<><Trash2 className="h-4 w-4" /> ลบหมวดหมู่</>}
        />
      )}
    </AdminPage>
  );
}

function CategoryCard({
  category,
  onEdit,
  onDelete,
}: {
  category: CategoryRow;
  onEdit: (category: CategoryRow) => void;
  onDelete: (category: CategoryRow) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 ring-1 ring-slate-200">
          <CategoryIcon name={category.iconName} className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-slate-950">{category.name}</div>
          <div className="mt-0.5 break-words text-xs text-slate-500">{category.slug}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusBadge tone={category._count.products > 0 ? "green" : "slate"}>
              {category._count.products.toLocaleString()} สินค้า
            </StatusBadge>
            <StatusBadge tone="blue">ลำดับ {category.sortOrder + 1}</StatusBadge>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => onEdit(category)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
            title="แก้ไข"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(category)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600"
            title="ลบ"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
