"use client";

import type { inferRouterOutputs } from "@trpc/server";
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  Edit3,
  ImageIcon,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  Store,
  Trash2,
  Upload,
  WalletCards,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { trpc } from "@/trpc/react";
import type { AppRouter } from "@/server/routers/_app";
import { Button } from "@/components/ui/button";
import { cn, formatBaht } from "@/lib/utils";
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

type ShopRow = inferRouterOutputs<AppRouter>["admin"]["shops"][number];
type ShopStatus = ShopRow["status"];

const SHOP_STATUSES = ["PENDING", "APPROVED", "SUSPENDED", "REJECTED"] as const;
const STATUS_LABEL: Record<ShopStatus, string> = {
  PENDING: "รออนุมัติ",
  APPROVED: "เปิดขาย",
  SUSPENDED: "ระงับ",
  REJECTED: "ปฏิเสธ",
};
const STATUS_TONE: Record<ShopStatus, "slate" | "blue" | "green" | "amber" | "red" | "violet"> = {
  PENDING: "amber",
  APPROVED: "green",
  SUSPENDED: "red",
  REJECTED: "slate",
};

type ShopForm = {
  id: string;
  name: string;
  description: string;
  zoneId: string;
  logoUrl: string;
  coverUrl: string;
  status: ShopStatus;
  isOtopCertified: boolean;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  kycIdCard: string;
  kycDocUrl: string;
};

export default function AdminShopsPage() {
  const utils = trpc.useUtils();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | ShopStatus>("ALL");
  const [zoneId, setZoneId] = useState("");
  const [form, setForm] = useState<ShopForm | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ShopRow | null>(null);
  const [uploading, setUploading] = useState<"logo" | "cover" | null>(null);
  const [notices, setNotices] = useState<AdminToast[]>([]);

  const { data, isLoading } = trpc.admin.shops.useQuery(
    { search: search || undefined, status, zoneId: zoneId || undefined },
    { staleTime: 30_000 },
  );
  const { data: zones } = trpc.admin.zones.useQuery(undefined, { staleTime: 60_000 });
  const shops = useMemo(() => data ?? [], [data]);
  const zoneOptions = useMemo(() => zones ?? [], [zones]);

  const stats = useMemo(() => {
    const approved = shops.filter((shop) => shop.status === "APPROVED").length;
    const pending = shops.filter((shop) => shop.status === "PENDING").length;
    const suspended = shops.filter((shop) => shop.status === "SUSPENDED").length;
    const walletTotal = shops.reduce((sum, shop) => sum + (shop.wallet?.balance ?? 0) + (shop.wallet?.pending ?? 0), 0);
    return { total: shops.length, approved, pending, suspended, walletTotal };
  }, [shops]);

  const showNotice = (notice: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const refresh = () => utils.admin.shops.invalidate();
  const updateShop = trpc.admin.updateShop.useMutation({
    onSuccess: () => {
      refresh();
      setForm(null);
      showNotice({ tone: "success", title: "บันทึกข้อมูลร้านแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "บันทึกข้อมูลร้านไม่สำเร็จ", message: error.message }),
  });
  const deleteShop = trpc.admin.deleteShop.useMutation({
    onSuccess: () => {
      refresh();
      setConfirmDelete(null);
      showNotice({ tone: "success", title: "ลบร้านค้าแล้ว" });
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "ลบร้านค้าไม่สำเร็จ", message: error.message }),
  });

  const canSubmit =
    Boolean(form?.name.trim()) &&
    Boolean(form?.zoneId) &&
    Boolean(form?.ownerName.trim()) &&
    !updateShop.isPending &&
    !uploading;

  function openEdit(shop: ShopRow) {
    setForm({
      id: shop.id,
      name: shop.name,
      description: shop.description ?? "",
      zoneId: shop.zoneId,
      logoUrl: shop.logoUrl ?? "",
      coverUrl: shop.coverUrl ?? "",
      status: shop.status,
      isOtopCertified: shop.isOtopCertified,
      ownerName: shop.owner.name,
      ownerPhone: shop.owner.phone ?? "",
      ownerEmail: shop.owner.email ?? "",
      kycIdCard: shop.kycIdCard ?? "",
      kycDocUrl: shop.kycDocUrl ?? "",
    });
  }

  function submit() {
    if (!form) return;
    updateShop.mutate({
      shopId: form.id,
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      zoneId: form.zoneId,
      logoUrl: form.logoUrl.trim() || undefined,
      coverUrl: form.coverUrl.trim() || undefined,
      status: form.status,
      isOtopCertified: form.isOtopCertified,
      ownerName: form.ownerName.trim(),
      ownerPhone: form.ownerPhone.trim() || undefined,
      ownerEmail: form.ownerEmail.trim(),
      kycIdCard: form.kycIdCard.trim() || undefined,
      kycDocUrl: form.kycDocUrl.trim() || undefined,
    });
  }

  async function uploadShopImage(file: File, target: "logo" | "cover") {
    try {
      setUploading(target);
      if (target === "logo") await assertSquareImage(file);
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "อัปโหลดรูปไม่สำเร็จ");
      setForm((prev) => prev ? { ...prev, [target === "logo" ? "logoUrl" : "coverUrl"]: result.url! } : prev);
      showNotice({
        tone: "success",
        title: target === "logo" ? "อัปโหลดโลโก้แล้ว" : "อัปโหลดหน้าปกแล้ว",
        message: target === "logo" ? "โลโก้เป็นรูป 1:1" : undefined,
      });
    } catch (error) {
      showNotice({
        tone: "error",
        title: "อัปโหลดรูปไม่สำเร็จ",
        message: error instanceof Error ? error.message : "กรุณาลองใหม่",
      });
    } finally {
      setUploading(null);
      if (logoInputRef.current) logoInputRef.current.value = "";
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  }

  return (
    <AdminPage title="จัดการร้านค้า" eyebrow="Shop Management">
      <AdminToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <div className="grid gap-3 md:grid-cols-5">
        <AdminStatCard icon={<Store />} label="ร้านตามตัวกรอง" value={stats.total.toLocaleString()} tone="blue" active={status === "ALL"} onClick={() => setStatus("ALL")} />
        <AdminStatCard icon={<BadgeCheck />} label="เปิดขาย" value={stats.approved.toLocaleString()} tone="green" active={status === "APPROVED"} onClick={() => setStatus("APPROVED")} />
        <AdminStatCard icon={<ShieldAlert />} label="รออนุมัติ" value={stats.pending.toLocaleString()} tone="amber" active={status === "PENDING"} onClick={() => setStatus("PENDING")} />
        <AdminStatCard icon={<ShieldAlert />} label="ระงับ" value={stats.suspended.toLocaleString()} tone="red" active={status === "SUSPENDED"} onClick={() => setStatus("SUSPENDED")} />
        <AdminStatCard icon={<WalletCards />} label="ยอด wallet" value={formatBaht(stats.walletTotal)} tone="violet" />
      </div>

      <AdminPanel
        title="ตัวกรอง"
        meta={`${shops.length.toLocaleString()} ร้าน`}
        actions={<Button size="sm" variant="adminOutline" onClick={() => { setSearch(""); setStatus("ALL"); setZoneId(""); }}>ล้างตัวกรอง</Button>}
      >
        <div className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_180px_220px]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ค้นหาร้านค้า slug เจ้าของ เบอร์โทร หรืออำเภอ"
              className={`${inputClass} w-full pl-9`}
            />
          </label>
          <select value={status} onChange={(event) => setStatus(event.target.value as typeof status)} className={`${inputClass} w-full`}>
            <option value="ALL">ทุกสถานะ</option>
            {SHOP_STATUSES.map((item) => (
              <option key={item} value={item}>{STATUS_LABEL[item]}</option>
            ))}
          </select>
          <select value={zoneId} onChange={(event) => setZoneId(event.target.value)} className={`${inputClass} w-full`}>
            <option value="">ทุกอำเภอ</option>
            {zoneOptions.map((zone) => (
              <option key={zone.id} value={zone.id}>{zone.name}</option>
            ))}
          </select>
        </div>
      </AdminPanel>

      <AdminPanel title="รายการร้านค้า" meta="ดู แก้ไข ระงับ และลบร้านค้าที่ไม่มีข้อมูลปฏิบัติการ">
        {isLoading ? (
          <div className="p-4"><Loading /></div>
        ) : shops.length === 0 ? (
          <div className="p-4"><EmptyState text="ไม่พบร้านค้าตามเงื่อนไข" /></div>
        ) : (
          <>
            <div className="grid gap-3 p-4 xl:hidden">
              {shops.map((shop) => (
                <ShopCard key={shop.id} shop={shop} onEdit={openEdit} onDelete={setConfirmDelete} />
              ))}
            </div>
            <div className="hidden xl:block">
              <table className="w-full table-fixed text-xs">
                <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                  <tr className="border-b border-slate-100">
                    <th className="w-[34%] px-3 py-2 font-semibold">ร้านค้า</th>
                    <th className="w-[22%] px-3 py-2 font-semibold">เจ้าของ</th>
                    <th className="px-3 py-2 font-semibold">สถานะ</th>
                    <th className="px-3 py-2 font-semibold">ข้อมูล</th>
                    <th className="w-[120px] px-3 py-2 text-right font-semibold">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shops.map((shop) => (
                    <tr key={shop.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3">
                        <ShopIdentity shop={shop} />
                      </td>
                      <td className="px-3 py-3">
                        <div className="break-words font-medium text-slate-800">{shop.owner.name}</div>
                        <div className="mt-0.5 break-words text-[11px] text-slate-500">{shop.owner.phone ?? shop.owner.email ?? "-"}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <StatusBadge tone={STATUS_TONE[shop.status]}>{STATUS_LABEL[shop.status]}</StatusBadge>
                          {shop.isOtopCertified && <StatusBadge tone="green">OTOP</StatusBadge>}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        <div>{shop._count.products.toLocaleString()} สินค้า · {shop._count.subOrders.toLocaleString()} ออเดอร์</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">wallet {formatBaht((shop.wallet?.balance ?? 0) + (shop.wallet?.pending ?? 0))}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => openEdit(shop)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700" title="แก้ไข">
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => setConfirmDelete(shop)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700" title="ลบ">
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

      {form && (
        <AdminModal title="แก้ไขข้อมูลร้านค้า" onClose={() => !updateShop.isPending && !uploading && setForm(null)} maxWidth="max-w-4xl">
          <div className="space-y-4">
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              <div className="relative h-36 bg-slate-100">
                {form.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.coverUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-slate-400">
                    <ImageIcon className="h-8 w-8" />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  disabled={Boolean(uploading)}
                  className="absolute right-3 top-3 inline-flex h-8 items-center gap-2 rounded-lg bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60"
                >
                  {uploading === "cover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  หน้าปก
                </button>
              </div>
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
                <div className="-mt-12 flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white text-slate-400 ring-4 ring-white shadow-sm">
                  {form.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={form.logoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Store className="h-8 w-8" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-950">{form.name || "ร้านค้า"}</div>
                  <div className="mt-0.5 text-xs text-slate-500">โลโก้ควรเป็นรูปสี่เหลี่ยม 1:1 เพื่อแสดงผลสวยบนทุกหน้า</div>
                </div>
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={Boolean(uploading)}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {uploading === "logo" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  อัปโหลดโลโก้
                </button>
              </div>
            </div>

            <input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadShopImage(file, "logo"); }} />
            <input ref={coverInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadShopImage(file, "cover"); }} />

            <div className="grid gap-4 lg:grid-cols-2">
              <AdminPanel title="ข้อมูลร้าน" className="shadow-none">
                <div className="grid gap-3 p-4">
                  <Field label="ชื่อร้าน">
                    <input value={form.name} onChange={(event) => setForm((prev) => prev ? { ...prev, name: event.target.value } : prev)} className={`${inputClass} w-full`} />
                  </Field>
                  <Field label="รายละเอียดร้าน">
                    <textarea value={form.description} onChange={(event) => setForm((prev) => prev ? { ...prev, description: event.target.value } : prev)} className={cn(inputClass, "h-auto min-h-24 w-full py-3")} />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="อำเภอ">
                      <select value={form.zoneId} onChange={(event) => setForm((prev) => prev ? { ...prev, zoneId: event.target.value } : prev)} className={`${inputClass} w-full`}>
                        {zoneOptions.map((zone) => (
                          <option key={zone.id} value={zone.id}>{zone.name}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="สถานะร้าน">
                      <select value={form.status} onChange={(event) => setForm((prev) => prev ? { ...prev, status: event.target.value as ShopStatus } : prev)} className={`${inputClass} w-full`}>
                        {SHOP_STATUSES.map((item) => (
                          <option key={item} value={item}>{STATUS_LABEL[item]}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-950">ป้าย OTOP</div>
                      <div className="text-xs text-slate-500">แสดง badge รับรองบนหน้าร้านและสินค้า</div>
                    </div>
                    <input type="checkbox" checked={form.isOtopCertified} onChange={(event) => setForm((prev) => prev ? { ...prev, isOtopCertified: event.target.checked } : prev)} className="h-4 w-4" />
                  </label>
                </div>
              </AdminPanel>

              <AdminPanel title="เจ้าของและเอกสาร" className="shadow-none">
                <div className="grid gap-3 p-4">
                  <Field label="ชื่อเจ้าของ">
                    <input value={form.ownerName} onChange={(event) => setForm((prev) => prev ? { ...prev, ownerName: event.target.value } : prev)} className={`${inputClass} w-full`} />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="เบอร์โทร">
                      <input value={form.ownerPhone} onChange={(event) => setForm((prev) => prev ? { ...prev, ownerPhone: event.target.value } : prev)} className={`${inputClass} w-full`} />
                    </Field>
                    <Field label="อีเมล">
                      <input value={form.ownerEmail} onChange={(event) => setForm((prev) => prev ? { ...prev, ownerEmail: event.target.value } : prev)} className={`${inputClass} w-full`} />
                    </Field>
                  </div>
                  <Field label="เลขบัตรประชาชน / KYC">
                    <input value={form.kycIdCard} onChange={(event) => setForm((prev) => prev ? { ...prev, kycIdCard: event.target.value } : prev)} className={`${inputClass} w-full`} />
                  </Field>
                  <Field label="URL เอกสาร KYC">
                    <input value={form.kycDocUrl} onChange={(event) => setForm((prev) => prev ? { ...prev, kycDocUrl: event.target.value } : prev)} className={`${inputClass} w-full`} />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="URL โลโก้">
                      <input value={form.logoUrl} onChange={(event) => setForm((prev) => prev ? { ...prev, logoUrl: event.target.value } : prev)} className={`${inputClass} w-full`} />
                    </Field>
                    <Field label="URL หน้าปก">
                      <input value={form.coverUrl} onChange={(event) => setForm((prev) => prev ? { ...prev, coverUrl: event.target.value } : prev)} className={`${inputClass} w-full`} />
                    </Field>
                  </div>
                </div>
              </AdminPanel>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <Button variant="adminOutline" disabled={updateShop.isPending || Boolean(uploading)} onClick={() => setForm(null)}>
                ยกเลิก
              </Button>
              <Button variant="admin" disabled={!canSubmit} onClick={submit}>
                {updateShop.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                บันทึกร้านค้า
              </Button>
            </div>
          </div>
        </AdminModal>
      )}

      {confirmDelete && (
        <AdminConfirmDialog
          icon={<Trash2 className="h-5 w-5" />}
          title="ยืนยันการลบร้านค้า"
          description={
            <>
              ต้องการลบ <span className="font-semibold text-slate-950">{confirmDelete.name}</span> ใช่ไหม?
              ระบบจะไม่อนุญาตหากร้านมีสินค้า ออเดอร์ การถอนเงิน หรือประวัติ wallet แล้ว
            </>
          }
          pending={deleteShop.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteShop.mutate({ shopId: confirmDelete.id })}
          confirmLabel={<><Trash2 className="h-4 w-4" /> ลบร้านค้า</>}
        />
      )}
    </AdminPage>
  );
}

function ShopCard({ shop, onEdit, onDelete }: { shop: ShopRow; onEdit: (shop: ShopRow) => void; onDelete: (shop: ShopRow) => void }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="h-24 bg-slate-100">
        {shop.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shop.coverUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-400">
            <ImageIcon className="h-7 w-7" />
          </div>
        )}
      </div>
      <div className="p-3">
        <div className="flex items-start gap-3">
          <ShopLogo shop={shop} />
          <div className="min-w-0 flex-1">
            <div className="break-words font-semibold text-slate-950">{shop.name}</div>
            <div className="mt-0.5 text-xs text-slate-500">เจ้าของ {shop.owner.name} · อ.{shop.zone.name}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <StatusBadge tone={STATUS_TONE[shop.status]}>{STATUS_LABEL[shop.status]}</StatusBadge>
              {shop.isOtopCertified && <StatusBadge tone="green">OTOP</StatusBadge>}
              <StatusBadge tone="blue">{shop._count.products.toLocaleString()} สินค้า</StatusBadge>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => onEdit(shop)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600" title="แก้ไข">
              <Edit3 className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => onDelete(shop)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600" title="ลบ">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShopIdentity({ shop }: { shop: ShopRow }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ShopLogo shop={shop} />
      <div className="min-w-0">
        <div className="truncate font-semibold text-slate-950">{shop.name}</div>
        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate">อ.{shop.zone.name} · {shop.slug}</span>
        </div>
      </div>
    </div>
  );
}

function ShopLogo({ shop }: { shop: Pick<ShopRow, "name" | "logoUrl"> }) {
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-blue-50 text-blue-700 ring-1 ring-slate-200">
      {shop.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shop.logoUrl} alt={shop.name} className="h-full w-full object-cover" />
      ) : (
        <Store className="h-5 w-5" />
      )}
    </div>
  );
}

function assertSquareImage(file: File) {
  if (!file.type.startsWith("image/")) {
    return Promise.reject(new Error("กรุณาเลือกไฟล์รูปภาพ"));
  }
  return new Promise<void>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (image.naturalWidth !== image.naturalHeight) {
        reject(new Error(`โลโก้ต้องเป็น 1:1 แต่ไฟล์นี้คือ ${image.naturalWidth}x${image.naturalHeight}px`));
        return;
      }
      resolve();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("อ่านขนาดรูปไม่ได้"));
    };
    image.src = url;
  });
}
