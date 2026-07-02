import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { auth } from "@/server/auth";

const ALLOWED_UPLOADS = {
  "image/jpeg": { ext: "jpg", magic: (bytes: Buffer) => bytes[0] === 0xff && bytes[1] === 0xd8 },
  "image/png": {
    ext: "png",
    magic: (bytes: Buffer) =>
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47,
  },
  "image/webp": {
    ext: "webp",
    magic: (bytes: Buffer) =>
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP",
  },
  "application/pdf": {
    ext: "pdf",
    magic: (bytes: Buffer) => bytes.subarray(0, 4).toString("ascii") === "%PDF",
  },
} satisfies Record<string, { ext: string; magic: (bytes: Buffer) => boolean }>;

/**
 * อัปโหลดไฟล์ (สลิป / รูปสินค้า) — เก็บลง public/uploads สำหรับ dev
 * โปรดักชันควรเปลี่ยนไปใช้ Cloudflare R2 / S3
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return Response.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "ไม่พบไฟล์" }, { status: 400 });
  }
  if (file.size <= 0) {
    return Response.json({ error: "ไฟล์ว่างเปล่า" }, { status: 400 });
  }
  if (file.size > 5 * 1024 * 1024) {
    return Response.json({ error: "ไฟล์ใหญ่เกิน 5MB" }, { status: 400 });
  }
  const uploadType = ALLOWED_UPLOADS[file.type as keyof typeof ALLOWED_UPLOADS];
  if (!uploadType) {
    return Response.json({ error: "รองรับเฉพาะ JPG, PNG, WEBP หรือ PDF" }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!uploadType.magic(bytes)) {
    return Response.json({ error: "ชนิดไฟล์ไม่ตรงกับเนื้อหาไฟล์" }, { status: 400 });
  }

  const name = `${Date.now()}-${randomUUID()}.${uploadType.ext}`;
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);

  return Response.json({ url: `/uploads/${name}` });
}
