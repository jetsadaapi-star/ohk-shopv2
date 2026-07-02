"use client";

import { Check, Search, Settings, SlidersHorizontal, Timer, Trophy } from "lucide-react";
import { useMemo, useState } from "react";
import { trpc } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import {
  AdminPage,
  AdminPanel,
  AdminStatCard,
  AdminToastStack,
  type AdminToast,
  inputClass,
  Loading,
} from "@/components/admin-ui";

const FIELDS = [
  {
    key: "promptpay_account_name",
    label: "ชื่อบัญชีกลาง (PromptPay)",
    hint: "แสดงบนหน้าชำระเงิน",
    icon: Settings,
    type: "text",
  },
  {
    key: "point_earn_per_100",
    label: "คะแนนสะสมต่อการใช้จ่าย 100 บาท",
    hint: "เช่น 1",
    icon: Trophy,
    type: "number",
    min: 0,
    max: 1000,
    step: 1,
  },
  {
    key: "payout_hold_days",
    label: "จำนวนวันถือเงินก่อนปล่อยให้ร้าน",
    hint: "หลังจัดส่งสำเร็จและรอ cron ปล่อยยอด",
    icon: Timer,
    type: "number",
    min: 0,
    max: 365,
    step: 1,
  },
  {
    key: "unpaid_order_ttl_minutes",
    label: "เวลารอชำระก่อนยกเลิกอัตโนมัติ",
    hint: "หน่วยนาที เช่น 60",
    icon: Timer,
    type: "number",
    min: 5,
    max: 10080,
    step: 1,
  },
  {
    key: "referral_reward_point",
    label: "คะแนนรางวัลเมื่อเชิญเพื่อนสำเร็จ",
    hint: "ให้ทั้งผู้เชิญและผู้ถูกเชิญ",
    icon: SlidersHorizontal,
    type: "number",
    min: 0,
    max: 100000,
    step: 1,
  },
] as const;

export default function AdminSettingsPage() {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.admin.settings.useQuery(undefined, {
    staleTime: 30_000,
  });
  const [values, setValues] = useState<Record<string, string>>({});
  const [savedKey, setSavedKey] = useState("");
  const [query, setQuery] = useState("");
  const [notices, setNotices] = useState<AdminToast[]>([]);

  const storedValues =
    data?.reduce<Record<string, string>>((acc, setting) => {
      acc[setting.key] =
        typeof setting.value === "string" || typeof setting.value === "number"
          ? String(setting.value)
          : "";
      return acc;
    }, {}) ?? {};

  const filteredFields = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return FIELDS;
    return FIELDS.filter((field) =>
      [field.key, field.label, field.hint].some((value) => value.toLowerCase().includes(normalized)),
    );
  }, [query]);

  const showNotice = (notice: Omit<AdminToast, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setNotices((prev) => [...prev, { ...notice, id }].slice(-3));
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const save = trpc.admin.saveSetting.useMutation({
    onSuccess: (_, vars) => {
      utils.admin.settings.invalidate();
      setSavedKey(vars.key);
      showNotice({ tone: "success", title: "บันทึกตั้งค่าแล้ว", message: vars.key });
      setTimeout(() => setSavedKey(""), 1500);
    },
    onError: (error) =>
      showNotice({ tone: "error", title: "บันทึกตั้งค่าไม่สำเร็จ", message: error.message }),
  });

  if (isLoading) return <Loading />;

  return (
    <AdminPage title="ตั้งค่าระบบ" eyebrow="System Settings">
      <AdminToastStack notices={notices} onClose={(id) => setNotices((prev) => prev.filter((item) => item.id !== id))} />

      <div className="grid gap-3 md:grid-cols-3">
        <AdminStatCard icon={<Settings />} label="ค่าที่จัดการได้" value={FIELDS.length.toLocaleString()} tone="blue" />
        <AdminStatCard icon={<Check />} label="มีค่าในระบบ" value={(data?.length ?? 0).toLocaleString()} tone="green" />
        <AdminStatCard icon={<SlidersHorizontal />} label="แสดงตามตัวกรอง" value={filteredFields.length.toLocaleString()} tone="amber" />
      </div>

      <AdminPanel title="ตัวกรอง" meta={`${filteredFields.length.toLocaleString()} จาก ${FIELDS.length.toLocaleString()} ค่า`}>
        <div className="p-4">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาคีย์หรือชื่อค่าตั้งค่า"
              className={`${inputClass} w-full pl-9`}
            />
          </label>
        </div>
      </AdminPanel>

      <AdminPanel title="ค่าทั่วไป" meta="แก้ไขค่าพื้นฐานของระบบ">
        <div className="divide-y divide-slate-100">
          {filteredFields.map((field) => {
            const Icon = field.icon;
            const value = values[field.key] ?? storedValues[field.key] ?? "";
            const invalid = isInvalidFieldValue(field, value);
            return (
              <div key={field.key} className="grid gap-3 px-4 py-4 lg:grid-cols-[44px_260px_1fr_auto] lg:items-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-50 text-blue-700 ring-1 ring-slate-200">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-950">{field.label}</div>
                  <div className="mt-0.5 text-xs text-slate-500">{field.hint}</div>
                </div>
                <div>
                  <input
                    type={field.type === "number" ? "number" : "text"}
                    min={field.type === "number" ? field.min : undefined}
                    max={field.type === "number" ? field.max : undefined}
                    step={field.type === "number" ? field.step : undefined}
                    value={value}
                    onChange={(event) =>
                      setValues((prev) => ({ ...prev, [field.key]: event.target.value }))
                    }
                    className={`${inputClass} w-full ${invalid ? "border-red-300 focus:border-red-500 focus:ring-red-500/10" : ""}`}
                  />
                  {field.type === "number" && (
                    <div className={`mt-1 text-[11px] ${invalid ? "font-semibold text-red-600" : "text-slate-400"}`}>
                      ค่าอนุญาต {field.min.toLocaleString()} - {field.max.toLocaleString()}
                    </div>
                  )}
                </div>
                <Button
                  variant="adminOutline"
                  disabled={save.isPending || invalid}
                  onClick={() =>
                    save.mutate({
                      key: field.key,
                      value,
                    })
                  }
                >
                  {savedKey === field.key ? <Check className="h-4 w-4 text-emerald-600" /> : "บันทึก"}
                </Button>
              </div>
            );
          })}
        </div>
      </AdminPanel>
    </AdminPage>
  );
}

function isInvalidFieldValue(field: (typeof FIELDS)[number], value: string) {
  if (field.type !== "number") return false;
  const numericValue = Number(value);
  return !Number.isFinite(numericValue) || numericValue < field.min || numericValue > field.max;
}
