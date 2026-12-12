import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, clearCookie } from "@/lib/server/auth";
import { withDb } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    await withDb((db) => {
      delete db.sessions[token];
    });
  }
  return NextResponse.json({ ok: true }, { headers: { "Set-Cookie": clearCookie() } });
}
