import generatePayload from "promptpay-qr";
import QRCode from "qrcode";

/**
 * สร้าง QR PromptPay ของบัญชีกลางระบบ
 * รองรับทั้งเลขบัตรประชาชน 13 หลัก และเบอร์โทร 10 หลัก
 * คืนค่าเป็น payload string และรูป QR แบบ data URL
 */
export async function createPromptPayQr(amountSatang: number) {
  const account = process.env.PROMPTPAY_ACCOUNT;
  if (!account) throw new Error("ยังไม่ได้ตั้งค่า PROMPTPAY_ACCOUNT ใน .env");

  const amount = amountSatang / 100;
  const payload = generatePayload(account, { amount });
  const dataUrl = await QRCode.toDataURL(payload, { width: 360, margin: 1 });

  return { payload, dataUrl, account };
}
