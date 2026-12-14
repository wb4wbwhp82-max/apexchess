import { NextResponse } from "next/server";
import { GameDoc, loadDb, playerKey } from "@/lib/server/db";
import { ratingCategoryFor } from "@/lib/ai/bots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

type Played = { game: GameDoc; color: "w" | "b" };

function dateOf(game: GameDoc): number {
  return game.finishedAt ?? game.createdAt;
}

export async function GET(_req: Request, ctx: Params) {
  const { id } = await ctx.params;
  const db = await loadDb();
  const profile = db.profiles.find((p) => p.id === id);
  if (!profile) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }

  const key = playerKey(profile.kind, profile.id);
  const played: Played[] = [];
  for (const game of db.games) {
    if (game.status !== "over" || !game.result) continue;
    const white = playerKey(game.players.w.kind, game.players.w.id);
    const black = playerKey(game.players.b.kind, game.players.b.id);
    const color = white === key ? "w" : black === key ? "b" : null;
    if (color) played.push({ game, color });
  }

  const recent = played
    .slice()
    .sort((a, b) => dateOf(b.game) - dateOf(a.game))
    .slice(0, 10)
    .map(({ game, color }) => {
      const opponent = game.players[color === "w" ? "b" : "w"];
      const result = game.result!;
      return {
        id: game.id,
        mode: game.mode,
        tcId: game.tcId,
        date: dateOf(game),
        color,
        opponent: {
          name: opponent.name,
          rating: opponent.rating,
          country: opponent.country,
        },
        winner: result.winner,
        reason: result.reason,
        moves: game.state.moves.length,
        elo: result.elo?.[color] ?? null,
      };
    });

  const history = played
    .filter(({ game, color }) => game.rated && game.result?.elo?.[color]?.after !== undefined)
    .sort((a, b) => dateOf(a.game) - dateOf(b.game))
    .slice(-80)
    .map(({ game, color }) => ({
      mode: game.mode,
      category: ratingCategoryFor(game.tcId),
      date: dateOf(game),
      rating: game.result!.elo![color]!.after,
    }));

  return NextResponse.json({
    profile: {
      id: profile.id,
      kind: profile.kind,
      name: profile.name,
      country: profile.country,
      avatar: profile.avatar ?? null,
      createdAt: profile.createdAt,
      streak: profile.streak ?? 0,
      bestStreak: profile.bestStreak ?? 0,
      ratings: profile.ratings,
      stats: profile.stats,
      ratingsByCategory: profile.ratingsByCategory ?? null,
      statsByCategory: profile.statsByCategory ?? null,
    },
    recent,
    history,
  });
}
