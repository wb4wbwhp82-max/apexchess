import { NextRequest, NextResponse } from "next/server";
import { identityFromRequest } from "@/lib/server/auth";
import { loadKind, playerKey, type GameDoc } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Live games for this player, for the resume card on the play page. */
export async function GET(req: NextRequest) {
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ games: [] });

  const games = (await loadKind<GameDoc>("game"))
    .filter((game) => game.status === "active" && game.source !== "bot")
    .filter((game) =>
      (["w", "b"] as const).some(
        (color) => playerKey(game.players[color].kind, game.players[color].id) === identity.key,
      ),
    )
    .sort((a, b) => b.lastAt - a.lastAt)
    .slice(0, 3)
    .map((game) => {
      const you = playerKey(game.players.w.kind, game.players.w.id) === identity.key ? "w" : "b";
      const opponent = game.players[you === "w" ? "b" : "w"];
      return {
        id: game.id,
        mode: game.mode,
        tcId: game.tcId,
        rated: game.rated,
        moves: game.state.moves.length,
        turn: game.state.turn,
        you,
        opponent: { name: opponent.name, rating: opponent.rating, country: opponent.country },
        lastAt: game.lastAt,
      };
    });

  return NextResponse.json({ games });
}
