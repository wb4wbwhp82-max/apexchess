import { NextRequest, NextResponse } from "next/server";
import { accountFromRequest } from "@/lib/server/auth";
import { bumpMetric, isMetricName, readMetrics } from "@/lib/server/metrics";
import { isOwnerProfile } from "@/lib/owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { name?: unknown };
  if (!isMetricName(body.name)) {
    return NextResponse.json({ error: "Unknown count." }, { status: 400 });
  }
  // The browser may send page views and bot game starts. Other counts are
  // written by the server, where they cannot be faked by a page view.
  if (body.name !== "visit" && body.name !== "game_start") {
    return NextResponse.json({ error: "This count is written by the server." }, { status: 400 });
  }
  await bumpMetric(body.name);
  return NextResponse.json({ ok: true });
}

export async function GET(req: NextRequest) {
  const account = await accountFromRequest(req);
  if (!account || !isOwnerProfile(account.profile)) {
    return NextResponse.json({ error: "Only the owner can see the counts." }, { status: 403 });
  }
  return NextResponse.json(await readMetrics(7));
}
