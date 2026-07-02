"use client";

import { useMemo, useState } from "react";
import { Check, Loader2, MapPin, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { trpc } from "@/trpc/react";

type AddressItem = {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  line1: string;
  zoneId: string | null;
  subdistrict: string | null;
  postcode: string;
  isDefault: boolean;
  zone: { name: string } | null;
};

type ZoneOption = {
  id: string;
  name: string;
};

type AddressForm = {
  id?: string;
  label: string;
  recipient: string;
  phone: string;
  line1: string;
  zoneId: string;
  subdistrict: string;
  postcode: string;
  isDefault: boolean;
};

const blankForm: AddressForm = {
  label: "บ้าน",
  recipient: "",
  phone: "",
  line1: "",
  zoneId: "",
  subdistrict: "",
  postcode: "",
  isDefault: false,
};

export function AccountAddressManager({
  addresses,
  zones,
}: {
  addresses: AddressItem[];
  zones: ZoneOption[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<AddressForm | null>(addresses.length === 0 ? blankForm : null);
  const [notice, setNotice] = useState("");
  const isEditing = Boolean(form?.id);

  const sortedAddresses = useMemo(
    () => [...addresses].sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
    [addresses],
  );

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3200);
  };

  const closeForm = () => {
    setForm(null);
    setNotice("");
  };

  const createAddress = trpc.account.createAddress.useMutation({
    onSuccess: () => {
      setForm(null);
      showNotice("เพิ่มที่อยู่แล้ว");
      router.refresh();
    },
    onError: (error) => showNotice(error.message),
  });
  const updateAddress = trpc.account.updateAddress.useMutation({
    onSuccess: () => {
      setForm(null);
      showNotice("บันทึกที่อยู่แล้ว");
      router.refresh();
    },
    onError: (error) => showNotice(error.message),
  });
  const setDefault = trpc.account.setDefaultAddress.useMutation({
    onSuccess: () => {
      showNotice("ตั้งเป็นที่อยู่เริ่มต้นแล้ว");
      router.refresh();
    },
    onError: (error) => showNotice(error.message),
  });
  const deleteAddress = trpc.account.deleteAddress.useMutation({
    onSuccess: () => {
      showNotice("ลบที่อยู่แล้ว");
      router.refresh();
    },
    onError: (error) => showNotice(error.message),
  });

  const pending =
    createAddress.isPending ||
    updateAddress.isPending ||
    setDefault.isPending ||
    deleteAddress.isPending;

  const submit = () => {
    if (!form) return;
    const payload = {
      label: form.label,
      recipient: form.recipient,
      phone: form.phone,
      line1: form.line1,
      zoneId: form.zoneId || undefined,
      subdistrict: form.subdistrict || undefined,
      postcode: form.postcode,
      isDefault: form.isDefault,
    };
    if (form.id) {
      updateAddress.mutate({ id: form.id, ...payload });
    } else {
      createAddress.mutate(payload);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
            <MapPin className="h-4 w-4" />
          </div>
          <h2 className="font-black text-neutral-950">ที่อยู่จัดส่ง</h2>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => setForm(blankForm)}
        >
          <Plus className="h-4 w-4" />
          เพิ่ม
        </Button>
      </div>

      {notice && (
        <div className="border-b border-neutral-100 bg-neutral-50 px-4 py-2 text-xs font-semibold text-neutral-700">
          {notice}
        </div>
      )}

      {form && (
        <div className="border-b border-neutral-100 bg-orange-50/50 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="text-sm font-black text-neutral-950">
              {isEditing ? "แก้ไขที่อยู่" : "เพิ่มที่อยู่ใหม่"}
            </div>
            <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={closeForm}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ชื่อที่อยู่">
                <input value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} className={inputClass} />
              </Field>
              <Field label="ผู้รับ">
                <input value={form.recipient} onChange={(event) => setForm({ ...form, recipient: event.target.value })} className={inputClass} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="เบอร์โทร">
                <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className={inputClass} />
              </Field>
              <Field label="รหัสไปรษณีย์">
                <input value={form.postcode} onChange={(event) => setForm({ ...form, postcode: event.target.value })} className={inputClass} />
              </Field>
            </div>
            <Field label="ที่อยู่">
              <textarea
                value={form.line1}
                onChange={(event) => setForm({ ...form, line1: event.target.value })}
                rows={3}
                className={`${inputClass} h-auto resize-none py-2`}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ตำบล">
                <input value={form.subdistrict} onChange={(event) => setForm({ ...form, subdistrict: event.target.value })} className={inputClass} />
              </Field>
              <Field label="อำเภอ">
                <select value={form.zoneId} onChange={(event) => setForm({ ...form, zoneId: event.target.value })} className={inputClass}>
                  <option value="">ไม่ระบุ</option>
                  {zones.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-neutral-700">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
                className="h-4 w-4 rounded border-neutral-300 text-orange-600 focus:ring-orange-500"
              />
              ตั้งเป็นที่อยู่เริ่มต้น
            </label>
            <Button type="button" disabled={pending} onClick={submit}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {isEditing ? "บันทึกที่อยู่" : "เพิ่มที่อยู่"}
            </Button>
          </div>
        </div>
      )}

      {sortedAddresses.length === 0 ? (
        <div className="flex flex-col items-center p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400">
            <MapPin className="h-6 w-6" />
          </div>
          <h3 className="mt-3 font-black text-neutral-950">ยังไม่มีที่อยู่</h3>
          <p className="mt-2 text-sm leading-6 text-neutral-500">
            เพิ่มที่อยู่เพื่อใช้เลือกตอน checkout ได้เร็วขึ้น
          </p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-100">
          {sortedAddresses.map((address) => (
            <div key={address.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="font-black text-neutral-950">
                      {address.label} · {address.recipient}
                    </div>
                    {address.isDefault && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                        ค่าเริ่มต้น
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm leading-6 text-neutral-500">
                    {address.line1} {address.subdistrict ?? ""} {address.zone?.name ?? ""} {address.postcode}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-neutral-500">{address.phone}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() =>
                    setForm({
                      id: address.id,
                      label: address.label,
                      recipient: address.recipient,
                      phone: address.phone,
                      line1: address.line1,
                      zoneId: address.zoneId ?? "",
                      subdistrict: address.subdistrict ?? "",
                      postcode: address.postcode,
                      isDefault: address.isDefault,
                    })
                  }
                >
                  <Pencil className="h-4 w-4" />
                  แก้ไข
                </Button>
                {!address.isDefault && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => setDefault.mutate({ id: address.id })}
                  >
                    <Star className="h-4 w-4" />
                    ตั้งค่าเริ่มต้น
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={pending}
                  onClick={() => {
                    if (window.confirm("ลบที่อยู่นี้?")) {
                      deleteAddress.mutate({ id: address.id });
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  ลบ
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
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
  "h-10 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-900 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100";
