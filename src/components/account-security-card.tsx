"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/trpc/react";

export function AccountSecurityCard() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [notice, setNotice] = useState("");

  const changePassword = trpc.account.changePassword.useMutation({
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice("เปลี่ยนรหัสผ่านแล้ว");
      window.setTimeout(() => setNotice(""), 3500);
    },
    onError: (error) => setNotice(error.message),
  });

  const invalid =
    currentPassword.length === 0 ||
    newPassword.length < 8 ||
    newPassword !== confirmPassword ||
    changePassword.isPending;

  return (
    <div>
      <div className="flex items-center gap-2 border-b border-neutral-100 px-4 py-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <h2 className="font-black text-neutral-950">ความปลอดภัย</h2>
      </div>
      <div className="space-y-3 p-4">
        <PasswordField
          label="รหัสผ่านเดิม"
          value={currentPassword}
          visible={showCurrent}
          onVisibleChange={setShowCurrent}
          onChange={setCurrentPassword}
        />
        <PasswordField
          label="รหัสผ่านใหม่"
          value={newPassword}
          visible={showNew}
          onVisibleChange={setShowNew}
          onChange={setNewPassword}
        />
        <PasswordField
          label="ยืนยันรหัสผ่านใหม่"
          value={confirmPassword}
          visible={showConfirm}
          onVisibleChange={setShowConfirm}
          onChange={setConfirmPassword}
        />

        {newPassword.length > 0 && newPassword.length < 8 && (
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
            รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร
          </p>
        )}
        {confirmPassword.length > 0 && newPassword !== confirmPassword && (
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
            รหัสผ่านยืนยันไม่ตรงกัน
          </p>
        )}
        {notice && (
          <p className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs font-semibold text-neutral-700">
            {notice}
          </p>
        )}

        <Button
          type="button"
          className="w-full"
          disabled={invalid}
          onClick={() => changePassword.mutate({ currentPassword, newPassword })}
        >
          {changePassword.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          เปลี่ยนรหัสผ่าน
        </Button>
      </div>
    </div>
  );
}

function PasswordField({
  label,
  value,
  visible,
  onVisibleChange,
  onChange,
}: {
  label: string;
  value: string;
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-neutral-500">{label}</span>
      <div className="relative mt-1">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete="new-password"
          className="h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 pr-11 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
        />
        <button
          type="button"
          className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-800"
          onClick={() => onVisibleChange(!visible)}
          aria-label={visible ? `ซ่อน${label}` : `แสดง${label}`}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </label>
  );
}
