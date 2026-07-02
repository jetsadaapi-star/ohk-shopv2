"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";

export function AccountSignOut() {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: "/login" })}
      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 text-sm font-bold text-neutral-700 transition hover:bg-neutral-50"
    >
      <LogOut className="h-4 w-4" />
      ออกจากระบบ
    </button>
  );
}
