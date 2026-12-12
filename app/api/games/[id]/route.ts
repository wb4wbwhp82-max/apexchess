import { NextRequest, NextResponse } from "next/server";
import { guestIdFromRequest, SESSION_COOKIE } from "@/lib/server/auth";
import { loadGame, loadSession, withDb } from "@/lib/server/db";
import { abandonedColor, applyTimeoutIfNeeded, finishGame, gameView } from "@/lib/server/games";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Params) {
  const { id } = await ctx.params;
  const game = await loadGame(id);
  if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });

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

  // The clock or a dropped player ends the game on this request. Write once.
  const now = Date.now();
  const dueClock =
    game.status === "active" &&
    game.initial > 0 &&
    now - game.lastAt >= game.clocks[game.state.turn];
  const dueAbandon = abandonedColor(game, now) !== null;
  if (dueClock || dueAbandon) {
    const view = await withDb((db) => {
      const live = db.games.find((g) => g.id === id);
      if (!live) return null;
      applyTimeoutIfNeeded(live, db);
      if (live.status === "active") {
        const dropped = abandonedColor(live);
        if (dropped) finishGame(db, live, dropped === "w" ? "b" : "w", "abandon");
      }
      return gameView(live, viewerKey);
    });
    if (!view) return NextResponse.json({ error: "Game not found" }, { status: 404 });
    return NextResponse.json(view);
  }

  return NextResponse.json(gameView(game, viewerKey));
}
