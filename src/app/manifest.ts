import type { MetadataRoute } from "next";

// PWA manifest — Next สร้างให้ที่ /manifest.webmanifest
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OHK SHOP — O-TOP ฮักกาฬสินธุ์",
    short_name: "OHK SHOP",
    description:
      "ตลาดออนไลน์สินค้า OTOP จังหวัดกาฬสินธุ์ — ช้อปคลิป ดูไลฟ์ ปักตะกร้า",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ea580c",
    lang: "th",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
