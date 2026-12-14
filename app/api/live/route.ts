import { NextResponse } from "next/server";
import { GameDoc, QueueEntry, loadKind } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A public snapshot of the lobby. No account is needed to look. */
export async function GET() {
  const now = Date.now();
  const [queue, games] = await Promise.all([
    loadKind<QueueEntry>("queue"),
    loadKind<GameDoc>("game"),
  ]);

  const waiting = queue
    .filter((entry) => now - entry.joinedAt < 60_000)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .slice(0, 12)
    .map((entry) => ({
      profileId: entry.profileId,
      kind: entry.kind,
      name: entry.name,
      rating: entry.rating,
      country: entry.country,
      avatar:
        undefined as string | null | undefined,
      mode: entry.mode,
      tcId: entry.tcId,
      waitMs: now - entry.joinedAt,
    }));

  // The queue entry has no avatar. One profile read fills the small list.
  if (waiting.length) {
    const profiles = await loadKind<{ id: string; kind: string; avatar?: string }>("profile");
    for (const row of waiting) {
      const profile = profiles.find((p) => p.id === row.profileId && p.kind === row.kind);
      row.avatar = profile?.avatar ?? null;
    }
  }

  const active = games
    .filter((game) => game.status === "active" && game.source !== "bot")
    .sort((a, b) => b.lastAt - a.lastAt)
    .slice(0, 12)
    .map((game) => ({
      id: game.id,
      mode: game.mode,
      tcId: game.tcId,
      rated: game.rated,
      moves: game.state.moves.length,
      lastAt: game.lastAt,
      players: {
        w: {
          name: game.players.w.name,
          rating: game.players.w.rating,
          country: game.players.w.country,
          avatar: game.players.w.avatar ?? null,
        },
        b: {
          name: game.players.b.name,
          rating: game.players.b.rating,
          country: game.players.b.country,
          avatar: game.players.b.avatar ?? null,
        },
      },
    }));

  return NextResponse.json({
    waiting,
    games: active,
    counts: {
      waiting: queue.filter((entry) => now - entry.joinedAt < 60_000).length,
      live: games.filter((game) => game.status === "active" && game.source !== "bot").length,
    },
  });
}
