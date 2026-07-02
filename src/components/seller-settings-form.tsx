"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Building2,
  Camera,
  CheckCircle2,
  FileCheck2,
  Loader2,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Store,
  User,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { trpc } from "@/trpc/react";

type SellerSettingsShop = {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  zoneId: string;
  zoneName: string;
  status: "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED";
  isOtopCertified: boolean;
  ratingAvg: number;
  ratingCount: number;
  kycIdCard: string | null;
  kycDocUrl: string | null;
  kycVerifiedAt: string | null;
  owner: {
    name: string;
    phone: string | null;
    email: string | null;
  };
};

type ZoneOption = {
  id: string;
  name: string;
};

export function SellerSettingsForm({
  shop,
  zones,
}: {
  shop: SellerSettingsShop;
  zones: ZoneOption[];
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    name: shop.name,
    description: shop.description ?? "",
    zoneId: shop.zoneId,
    logoUrl: shop.logoUrl ?? "",
    coverUrl: shop.coverUrl ?? "",
    ownerName: shop.owner.name,
    ownerPhone: shop.owner.phone ?? "",
    ownerEmail: shop.owner.email ?? "",
    kycIdCard: shop.kycIdCard ?? "",
    kycDocUrl: shop.kycDocUrl ?? "",
  });

  const selectedZoneName = useMemo(
    () => zones.find((zone) => zone.id === form.zoneId)?.name ?? shop.zoneName,
    [form.zoneId, shop.zoneName, zones],
  );

  const updateSettings = trpc.seller.updateSettings.useMutation({
    onSuccess: () => {
      setSaved(true);
      router.refresh();
      window.setTimeout(() => setSaved(false), 3200);
    },
  });

  const canSubmit =
    form.name.trim().length >= 2 &&
    form.ownerName.trim().length > 0 &&
    form.ownerPhone.trim().length >= 9 &&
    Boolean(form.zoneId) &&
    !updateSettings.isPending;

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        updateSettings.mutate(form);
      }}
    >
      <section className="overflow-hidden rounded-lg bg-neutral-950 text-white shadow-sm">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-300">
              Shop Settings
            </p>
            <h1 className="mt-2 text-3xl font-black">ตั้งค่าร้านค้า</h1>
            <p className="mt-2 text-sm text-white/70">
              จัดการโปรไฟล์ร้าน พื้นที่ขาย ข้อมูลติดต่อ และสถานะเอกสารของร้าน
            </p>
          </div>
          <span
            className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${
              shop.status === "APPROVED"
                ? "bg-emerald-100 text-emerald-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {shop.status === "APPROVED" ? "เปิดขายอยู่" : "รออนุมัติ"}
          </span>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <Card className="overflow-hidden">
            <div className="relative flex h-36 items-center justify-center bg-gradient-to-br from-orange-500 via-amber-400 to-teal-500">
              {form.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.coverUrl} alt={form.name} className="h-full w-full object-cover" />
              ) : (
                <Camera className="h-10 w-10 text-white/82" />
              )}
            </div>
            <div className="p-5 text-center">
              <div className="mx-auto -mt-14 flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg border-4 border-white bg-white text-orange-600 shadow-md">
                {form.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.logoUrl} alt={form.name} className="h-full w-full object-cover" />
                ) : (
                  <Store className="h-10 w-10" />
                )}
              </div>
              <h2 className="mt-4 text-xl font-black text-neutral-950">
                {form.name || shop.name}
              </h2>
              <p className="mt-1 flex items-center justify-center gap-1 text-sm font-semibold text-neutral-500">
                <MapPin className="h-4 w-4 text-teal-600" />
                {selectedZoneName}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2 text-center">
                <MiniStat label="คะแนน" value={shop.ratingAvg.toFixed(1)} />
                <MiniStat label="รีวิว" value={shop.ratingCount.toLocaleString()} />
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="font-black text-neutral-950">สถานะร้าน</h2>
            <div className="mt-4 space-y-3">
              <StatusRow
                icon={<BadgeCheck />}
                title="OTOP"
                desc={shop.isOtopCertified ? "ผ่านการรับรอง" : "ยังไม่ได้รับรอง"}
                active={shop.isOtopCertified}
              />
              <StatusRow
                icon={<ShieldCheck />}
                title="KYC"
                desc={shop.kycVerifiedAt ? "ยืนยันตัวตนแล้ว" : "รอตรวจเอกสาร"}
                active={Boolean(shop.kycVerifiedAt)}
              />
              <StatusRow
                icon={<FileCheck2 />}
                title="เอกสาร"
                desc={form.kycDocUrl ? "มีไฟล์เอกสาร" : "ยังไม่มีไฟล์เอกสาร"}
                active={Boolean(form.kycDocUrl)}
              />
            </div>
          </Card>
        </aside>

        <main className="space-y-4">
          <Card className="p-5">
            <SectionTitle icon={<Building2 />} title="ข้อมูลร้าน" />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field
                label="ชื่อร้าน"
                value={form.name}
                onChange={(value) => setForm((prev) => ({ ...prev, name: value }))}
              />
              <div>
                <label className="text-xs font-bold text-neutral-500">อำเภอ</label>
                <select
                  value={form.zoneId}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, zoneId: event.target.value }))
                  }
                  className={inputClass}
                >
                  {zones.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-neutral-500">รายละเอียดร้าน</label>
                <textarea
                  rows={5}
                  value={form.description}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, description: event.target.value }))
                  }
                  className={`${inputClass} h-auto py-3`}
                  placeholder="เล่าเรื่องร้าน จุดเด่นสินค้า และแหล่งผลิต"
                />
              </div>
              <Field
                label="ลิงก์โลโก้"
                value={form.logoUrl}
                onChange={(value) => setForm((prev) => ({ ...prev, logoUrl: value }))}
              />
              <Field
                label="ลิงก์ภาพปก"
                value={form.coverUrl}
                onChange={(value) => setForm((prev) => ({ ...prev, coverUrl: value }))}
              />
            </div>
          </Card>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="p-5">
              <SectionTitle icon={<User />} title="ข้อมูลเจ้าของร้าน" />
              <div className="mt-4 space-y-4">
                <Field
                  label="ชื่อเจ้าของร้าน"
                  value={form.ownerName}
                  onChange={(value) =>
                    setForm((prev) => ({ ...prev, ownerName: value }))
                  }
                />
                <Field
                  label="เบอร์โทร"
                  value={form.ownerPhone}
                  onChange={(value) =>
                    setForm((prev) => ({ ...prev, ownerPhone: value }))
                  }
                  icon={<Phone />}
                />
                <Field
                  label="อีเมล"
                  value={form.ownerEmail}
                  onChange={(value) =>
                    setForm((prev) => ({ ...prev, ownerEmail: value }))
                  }
                />
              </div>
            </Card>

            <Card className="p-5">
              <SectionTitle icon={<ShieldCheck />} title="ข้อมูล KYC" />
              <div className="mt-4 space-y-4">
                <Field
                  label="เลขบัตรประชาชน"
                  value={form.kycIdCard}
                  onChange={(value) =>
                    setForm((prev) => ({ ...prev, kycIdCard: value }))
                  }
                />
                <Field
                  label="ลิงก์เอกสาร KYC"
                  value={form.kycDocUrl}
                  onChange={(value) =>
                    setForm((prev) => ({ ...prev, kycDocUrl: value }))
                  }
                />
                <div className="rounded-lg bg-neutral-50 p-3 text-sm text-neutral-600">
                  วันที่ตรวจผ่าน:{" "}
                  <span className="font-bold text-neutral-950">
                    {shop.kycVerifiedAt
                      ? new Date(shop.kycVerifiedAt).toLocaleDateString("th-TH")
                      : "รอตรวจ"}
                  </span>
                </div>
              </div>
            </Card>
          </div>

          {(updateSettings.error || saved) && (
            <div
              className={`rounded-lg border px-4 py-3 text-sm font-semibold ${
                updateSettings.error
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {updateSettings.error?.message ?? "บันทึกข้อมูลร้านแล้ว"}
            </div>
          )}

          <div className="sticky bottom-4 z-10 flex justify-end">
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-bold text-white shadow-lg shadow-orange-600/20 transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:shadow-none"
            >
              {updateSettings.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : saved ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saved ? "บันทึกแล้ว" : "บันทึกข้อมูลร้าน"}
            </button>
          </div>
        </main>
      </div>
    </form>
  );
}

const inputClass =
  "mt-1 h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-orange-300 focus:ring-2 focus:ring-orange-100";

function Field({
  label,
  value,
  onChange,
  icon,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon?: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-xs font-bold text-neutral-500">{label}</label>
      <div className="relative">
        {icon && (
          <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 [&_svg]:h-4 [&_svg]:w-4">
            {icon}
          </div>
        )}
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`${inputClass} ${icon ? "pl-9" : ""}`}
        />
      </div>
    </div>
  );
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-100 text-orange-700 [&_svg]:h-4 [&_svg]:w-4">
        {icon}
      </div>
      <h2 className="font-black text-neutral-950">{title}</h2>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-neutral-50 p-3">
      <div className="text-lg font-black text-neutral-950">{value}</div>
      <div className="mt-1 text-xs font-bold text-neutral-500">{label}</div>
    </div>
  );
}

function StatusRow({
  icon,
  title,
  desc,
  active,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  active: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg bg-neutral-50 p-3">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg [&_svg]:h-4 [&_svg]:w-4 ${
          active ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
        }`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="font-bold text-neutral-950">{title}</div>
        <div className="text-xs text-neutral-500">{desc}</div>
      </div>
    </div>
  );
}
