import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import { TRPCProvider } from "@/trpc/react";
import { PwaRegister } from "@/components/pwa-register";

const notoThai = Noto_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai", "latin"],
});

export const metadata: Metadata = {
  title: "OHK SHOP — O-TOP ฮักกาฬสินธุ์",
  description:
    "ตลาดออนไลน์สินค้า OTOP จังหวัดกาฬสินธุ์ — ช้อปคลิป ดูไลฟ์ ปักตะกร้า ส่งตรงจากชุมชน",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "OHK SHOP", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#ea580c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th" className={`${notoThai.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-neutral-50 text-neutral-900">
        <TRPCProvider>{children}</TRPCProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
