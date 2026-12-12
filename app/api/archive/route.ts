import { NextRequest, NextResponse } from "next/server";
import { accountFromRequest, guestFromRequest } from "@/lib/server/auth";
import { loadDb, playerKey } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const account = await accountFromRequest(req);
  const identityKey = account
    ? `user:${account.profile.id}`
    : (await guestFromRequest(req))?.id
      ? `guest:${(await guestFromRequest(req))!.id}`
      : null;
  if (!identityKey) return NextResponse.json({ rows: [] });
  const db = await loadDb();
  const rows = db.games
    .filter((g) => g.status === "over" && g.result)
    .filter(
      (g) =>
        playerKey(g.players.w.kind, g.players.w.id) === identityKey ||
        playerKey(g.players.b.kind, g.players.b.id) === identityKey,
    )
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
    .slice(0, 60)
    .map((g) => {
      const color = playerKey(g.players.w.kind, g.players.w.id) === identityKey ? "w" : "b";
      const opponent = g.players[color === "w" ? "b" : "w"];
      const result = g.result!;
      return {
        id: g.id,
        mode: g.mode,
        tcId: g.tcId,
        rated: g.rated,
        date: g.finishedAt ?? g.createdAt,
        color,
        opponent: {
          name: opponent.name,
          rating: opponent.rating,
          kind: opponent.kind,
          country: opponent.country,
        },
        winner: result.winner,
        reason: result.reason,
        elo: result.elo?.[color] ?? null,
        moves: g.state.moves.length,
        finalState: g.state,
      };
    });
  return NextResponse.json({ rows });
}
