import { NextResponse } from "next/server";
import { releaseDuePayouts } from "@/server/services/order";

export const dynamic = "force-dynamic";

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return request.headers.get("x-cron-secret") === secret;
}

async function runRelease(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await releaseDuePayouts();
  return NextResponse.json({ ok: true, ...result });
}

export async function GET(request: Request) {
  return runRelease(request);
}

export async function POST(request: Request) {
  return runRelease(request);
}
