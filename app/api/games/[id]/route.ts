import { NextRequest, NextResponse } from "next/server";
import { guestIdFromRequest, SESSION_COOKIE } from "@/lib/server/auth";
import { loadSession } from "@/lib/server/db";
import { loadLiveGameView } from "@/lib/server/games";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Params) {
  const { id } = await ctx.params;

  let viewerKey: string | null = null;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    const session = await loadSession(token);
    if (session && session.exp > Date.now()) viewerKey = `user:${session.userId}`;
  }
  if (!viewerKey) {
    const gid = guestIdFromRequest(req);
    if (gid) viewerKey = `guest:${gid}`;
  }

  const view = await loadLiveGameView(id, viewerKey);
  if (!view) return NextResponse.json({ error: "Game not found" }, { status: 404 });
  return NextResponse.json(view);
}
