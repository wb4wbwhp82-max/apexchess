import { NextRequest, NextResponse } from "next/server";
import { identityFromRequest } from "@/lib/server/auth";
import { MODES, withDb } from "@/lib/server/db";
import { GameState, Mode } from "@/lib/engine/types";
import { timeControlById, botById, ratingCategoryFor } from "@/lib/ai/bots";
import { settleProfile } from "@/lib/server/elo";
import { categoryRating } from "@/lib/server/ratingCategories";
import { bumpMetric } from "@/lib/server/metrics";
import { isFreeResign, newGameId } from "@/lib/server/games";
import { MutationChoice, verifyBotGame } from "@/lib/server/verifyBotGame";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ error: "No session" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as {
    mode?: Mode;
    tcId?: string;
    botId?: string;
    playerColor?: "w" | "b";
    /** One id per finished game, so a retry never counts the result twice. */
    resultId?: string;
    state?: GameState;
    mutations?: MutationChoice[];
  };
  if (!body.mode || !MODES.includes(body.mode)) {
    return NextResponse.json({ error: "Unknown mode" }, { status: 400 });
  }
  if (!body.state || body.state.mode !== body.mode) {
    return NextResponse.json({ error: "State does not match the mode" }, { status: 400 });
  }
  if (body.state.board.length !== body.state.size * body.state.size) {
    return NextResponse.json({ error: "Corrupt state" }, { status: 400 });
  }
  const tc = timeControlById(body.tcId ?? "");
  if (!tc) return NextResponse.json({ error: "Unknown time control" }, { status: 400 });
  const category = ratingCategoryFor(tc.id);
  const bot = botById(body.botId ?? "");
  const playerColor: "w" | "b" = body.playerColor === "b" ? "b" : "w";
  const botColor = playerColor === "w" ? "b" : "w";

  // The browser sends the game. The server replays it and finds the result
  // itself, so a forged winner field cannot move the rating.
  const verified = verifyBotGame({
    mode: body.mode,
    claimed: body.state,
    botColor,
    mutations: body.mutations ?? [],
  });
  if ("error" in verified) {
    return NextResponse.json({ error: verified.error }, { status: 400 });
  }
  const finalState = verified.state;
  const result = finalState.status.winner;
  const score = result === null ? 0.5 : result === playerColor ? 1 : 0;
  const now = Date.now();
  const resultId =
    typeof body.resultId === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(body.resultId)
      ? body.resultId
      : null;

  const outcome = await withDb((db) => {
    const profile = db.profiles.find(
      (p) => p.id === identity.profile.id && p.kind === identity.kind,
    );
    if (!profile) return null;
    // A retry after a lost reply finds the game it already saved.
    if (resultId) {
      const saved = db.games.find((g) => g.id === resultId);
      if (saved) {
        const mine =
          saved.source === "bot" &&
          (saved.players.w.id === profile.id || saved.players.b.id === profile.id);
        if (!mine) return { conflict: true as const };
        const current = category
          ? categoryRating(profile, body.mode!, category).rating
          : profile.ratings[body.mode!].rating;
        return {
          gameId: saved.id,
          elo: saved.result?.elo?.[playerColor] ?? { before: current, after: current, delta: 0 },
          rated: saved.rated,
          ratings: profile.ratings,
        };
      }
    }
    const before = category
      ? categoryRating(profile, body.mode!, category).rating
      : profile.ratings[body.mode!].rating;
    let elo = { before, after: before, delta: 0 };
    if (tc.initial > 0) {
      // A resignation before any capture keeps the rating for both sides.
      const settled = settleProfile(profile, body.mode!, bot.elo, score as 0 | 0.5 | 1, {
        free: isFreeResign(finalState),
        category,
      });
      elo = settled.outcome;
    }
    const player = {
      kind: identity.kind,
      id: profile.id,
      name: profile.name,
      country: profile.country,
      rating: before,
      color: playerColor,
      avatar: profile.avatar ?? null,
    };
    const opponent = {
      kind: "bot" as const,
      id: bot.id,
      name: bot.name,
      country: bot.id === "magnus" ? "NO" : bot.id === "carl" ? "GB" : bot.id === "tara" ? "FR" : "US",
      rating: bot.elo,
      color: botColor as "w" | "b",
    };
    const rated = tc.initial > 0;
    const gameId = resultId ?? newGameId();
    db.games.push({
      id: gameId,
      mode: body.mode!,
      tcId: tc.id,
      initial: tc.initial,
      increment: tc.increment,
      rated,
      players: {
        w: playerColor === "w" ? player : opponent,
        b: playerColor === "b" ? player : opponent,
      },
      state: finalState,
      clocks: { w: 0, b: 0 },
      lastAt: now,
      status: "over",
      createdAt: now,
      finishedAt: now,
      result: {
        winner: result,
        reason: finalState.status.reason ?? (result === null ? "agreement" : "checkmate"),
        elo: rated ? { [playerColor]: elo } : undefined,
      },
      source: "bot",
    });
    return { gameId, elo, rated, ratings: profile.ratings, fresh: true };
  });

  if (!outcome) return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  if ("conflict" in outcome) {
    return NextResponse.json({ error: "That game id belongs to another game." }, { status: 409 });
  }
  if ("fresh" in outcome) await bumpMetric("game_finish");
  return NextResponse.json(outcome);
}
