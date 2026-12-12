import { NextRequest, NextResponse } from "next/server";
import { identityFromRequest } from "@/lib/server/auth";
import { MODES, withDb } from "@/lib/server/db";
import { Mode } from "@/lib/engine/types";
import { newDuelCode } from "@/lib/server/games";
import { timeControlById } from "@/lib/ai/bots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ error: "No session" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { mode?: Mode; tcId?: string };
  if (!body.mode || !MODES.includes(body.mode)) {
    return NextResponse.json({ error: "Unknown mode" }, { status: 400 });
  }
  const tc = timeControlById(body.tcId ?? "");
  if (!tc) return NextResponse.json({ error: "Unknown time control" }, { status: 400 });

  const duel = await withDb((db) => {
    let code = newDuelCode();
    while (db.duels[code]) code = newDuelCode();
    db.duels[code] = {
      code,
      mode: body.mode!,
      tcId: tc.id,
      host: {
        kind: identity.kind,
        id: identity.profile.id,
        name: identity.profile.name,
        country: identity.profile.country,
        rating: identity.profile.ratings[body.mode!].rating,
        color: "w",
        avatar: identity.profile.avatar ?? null,
      },
      gameId: null,
      createdAt: Date.now(),
    };
    return db.duels[code];
  });
  return NextResponse.json({ code: duel.code, hostName: identity.profile.name });
}
