import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** รวม class แบบ tailwind-aware (ใช้กับ shadcn/ui) */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** แปลงสตางค์ (int) เป็นข้อความบาท เช่น 18000 -> "฿180.00" */
export function formatBaht(satang: number) {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
  }).format(satang / 100);
}

/** สร้างเลขออเดอร์ เช่น OHK-260518-AB12CD */
export function generateOrderNo() {
  const d = new Date();
  const ymd = `${d.getFullYear() % 100}${String(d.getMonth() + 1).padStart(2, "0")}${String(
    d.getDate(),
  ).padStart(2, "0")}`;
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `OHK-${ymd}-${rand}`;
}
