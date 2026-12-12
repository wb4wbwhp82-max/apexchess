import { NextRequest, NextResponse } from "next/server";
import { identityFromRequest } from "@/lib/server/auth";
import { loadDb, withDb } from "@/lib/server/db";
import { createGame } from "@/lib/server/games";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ code: string }> };

export async function GET(req: NextRequest, ctx: Params) {
  const { code } = await ctx.params;
  const db = await loadDb();
  const duel = db.duels[code.toUpperCase()];
  if (!duel) return NextResponse.json({ found: false });
  return NextResponse.json({
    found: true,
    gameId: duel.gameId,
    mode: duel.mode,
    tcId: duel.tcId,
    hostName: duel.host.name,
    hostAvatar: duel.host.avatar ?? null,
  });
}

export async function POST(req: NextRequest, ctx: Params) {
  const { code } = await ctx.params;
  const normalized = code.toUpperCase();
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ error: "No session" }, { status: 401 });

  const result = await withDb((db) => {
    const duel = db.duels[normalized];
    if (!duel) return { error: "Duel not found", status: 404 } as const;
    if (duel.gameId) {
      const game = db.games.find((g) => g.id === duel.gameId);
      if (game) return { gameId: game.id };
    }
    const hostKey = `${duel.host.kind}:${duel.host.id}`;
    if (hostKey === identity.key) {
      return { waiting: true as const };
    }
    const isWhite = Math.random() < 0.5;
    const joiner = {
      kind: identity.kind,
      id: identity.profile.id,
      name: identity.profile.name,
      country: identity.profile.country,
      rating: identity.profile.ratings[duel.mode].rating,
      color: (isWhite ? "w" : "b") as "w" | "b",
      avatar: identity.profile.avatar ?? null,
    };
    const host = { ...duel.host, color: (isWhite ? "b" : "w") as "w" | "b" };
    const game = createGame({
      mode: duel.mode,
      tcId: duel.tcId,
      white: isWhite ? joiner : host,
      black: isWhite ? host : joiner,
      source: "duel",
    });
    db.games.push(game);
    duel.gameId = game.id;
    return { gameId: game.id };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result);
}
