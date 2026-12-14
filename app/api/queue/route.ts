import { NextRequest, NextResponse } from "next/server";
import { identityFromRequest } from "@/lib/server/auth";
import { MODES, loadGame, loadKind, loadMatch, withDb } from "@/lib/server/db";
import { Mode } from "@/lib/engine/types";
import { createGame } from "@/lib/server/games";
import { timeControlById } from "@/lib/ai/bots";
import { DB, GameDoc, QueueEntry } from "@/lib/server/db";
import { categoryRating } from "@/lib/server/ratingCategories";
import { bumpMetric } from "@/lib/server/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function removeTicket(db: DB, key: string) {
  delete db.matches[key];
}

/** Closest free opponent: same mode only. Same clock first, then whoever waited longest. */
function findOpponent(db: DB, entry: QueueEntry): QueueEntry | null {
  const others = db.queue.filter((q) => q.key !== entry.key && q.mode === entry.mode);
  if (!others.length) return null;
  const sameClock = others.find((q) => q.tcId === entry.tcId);
  if (sameClock) return sameClock;
  return others.slice().sort((a, b) => a.joinedAt - b.joinedAt)[0];
}

function pairUp(db: DB, entry: QueueEntry): { game: GameDoc; color: "w" | "b" } | null {
  const opponent = findOpponent(db, entry);
  if (!opponent) return null;
  // Clock of the player who was already waiting, so a newcomer never changes their game.
  const tcId = entry.joinedAt <= opponent.joinedAt ? entry.tcId : opponent.tcId;
  db.queue = db.queue.filter((q) => q.key !== entry.key && q.key !== opponent.key);
  const avatarFor = (profileId: string) =>
    db.profiles.find((p) => p.id === profileId)?.avatar ?? null;
  const firstIsWhite = Math.random() < 0.5;
  const white = firstIsWhite ? entry : opponent;
  const black = firstIsWhite ? opponent : entry;
  const game = createGame({
    mode: entry.mode,
    tcId,
    white: {
      kind: white.kind,
      id: white.profileId,
      name: white.name,
      country: white.country,
      rating: white.rating,
      color: "w",
      avatar: avatarFor(white.profileId),
    },
    black: {
      kind: black.kind,
      id: black.profileId,
      name: black.name,
      country: black.country,
      rating: black.rating,
      color: "b",
      avatar: avatarFor(black.profileId),
    },
    source: "queue",
  });
  db.games.push(game);
  db.matches[entry.key] = { gameId: game.id, color: white.key === entry.key ? "w" : "b", ts: Date.now() };
  db.matches[opponent.key] = {
    gameId: game.id,
    color: white.key === opponent.key ? "w" : "b",
    ts: Date.now(),
  };
  return { game, color: db.matches[entry.key].color };
}

function status(db: DB, key: string) {
  const ticket = db.matches[key];
  if (ticket) {
    const game = db.games.find((g) => g.id === ticket.gameId);
    if (game && game.status !== "over") {
      return { status: "matched" as const, gameId: ticket.gameId, color: ticket.color };
    }
    removeTicket(db, key);
  }
  const entry = db.queue.find((q) => q.key === key);
  if (!entry) return { status: "idle" as const };
  return { status: "waiting" as const, since: entry.joinedAt, waitMs: Date.now() - entry.joinedAt };
}

export async function POST(req: NextRequest) {
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ error: "No session" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { mode?: Mode; tcId?: string };
  if (!body.mode || !MODES.includes(body.mode)) {
    return NextResponse.json({ error: "Unknown mode" }, { status: 400 });
  }
  const tc = timeControlById(body.tcId ?? "");
  if (!tc) return NextResponse.json({ error: "Unknown time control" }, { status: 400 });

  const result = await withDb((db) => {
    const key = identity.key;
    const existing = status(db, key);
    if (existing.status === "matched") return existing;
    db.queue = db.queue.filter((q) => q.key !== key);
    const category = tc.category === "unlimited" ? null : tc.category;
    const entry: QueueEntry = {
      key,
      kind: identity.kind,
      profileId: identity.profile.id,
      name: identity.profile.name,
      country: identity.profile.country,
      rating: category
        ? categoryRating(identity.profile, body.mode!, category).rating
        : identity.profile.ratings[body.mode!].rating,
      mode: body.mode!,
      tcId: tc.id,
      joinedAt: Date.now(),
    };
    const paired = pairUp(db, entry);
    if (paired) {
      return {
        status: "matched" as const,
        gameId: paired.game.id,
        color: paired.color,
        newGame: true,
      };
    }
    db.queue.push(entry);
    return { status: "waiting" as const, since: entry.joinedAt, waitMs: 0 };
  });
  if ("newGame" in result) await bumpMetric("game_start");
  return NextResponse.json(result);
}

export async function GET(req: NextRequest) {
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ status: "idle" });
  const key = identity.key;

  // Read first. Most polls find nothing new, and taking the write lock for
  // them costs a D1 write every poll. The lock is only needed to pair up.
  const [ticket, queue] = await Promise.all([loadMatch(key), loadKind<QueueEntry>("queue")]);
  if (ticket) {
    const game = await loadGame(ticket.gameId);
    if (game && game.status !== "over") {
      return NextResponse.json({ status: "matched", gameId: ticket.gameId, color: ticket.color });
    }
  }
  const queued = queue.find((q) => q.key === key);
  if (!queued) return NextResponse.json({ status: "idle" });
  const opponent =
    queue.find((q) => q.key !== key && q.mode === queued.mode && q.tcId === queued.tcId) ??
    queue.find((q) => q.key !== key && q.mode === queued.mode);
  if (!opponent) {
    return NextResponse.json({
      status: "waiting",
      since: queued.joinedAt,
      waitMs: Date.now() - queued.joinedAt,
    });
  }

  const result = await withDb((db) => {
    const existing = status(db, key);
    if (existing.status === "matched") return existing;
    const entry = db.queue.find((q) => q.key === key);
    if (!entry) return { status: "idle" as const };
    const paired = pairUp(db, entry);
    if (paired) {
      return {
        status: "matched" as const,
        gameId: paired.game.id,
        color: paired.color,
        newGame: true,
      };
    }
    return { status: "waiting" as const, since: entry.joinedAt, waitMs: Date.now() - entry.joinedAt };
  });
  if ("newGame" in result) await bumpMetric("game_start");
  return NextResponse.json(result);
}

export async function DELETE(req: NextRequest) {
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ ok: true });
  await withDb((db) => {
    db.queue = db.queue.filter((q) => q.key !== identity.key);
    delete db.matches[identity.key];
  });
  return NextResponse.json({ ok: true });
}
