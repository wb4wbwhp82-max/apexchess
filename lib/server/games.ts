import { randomBytes } from "node:crypto";
import { GameState, Mode, RatingCategory } from "../engine/types";
import { createState, timeoutState } from "../engine/engine";
import { ratingCategoryFor, timeControlById } from "../ai/bots";
import {
  DB,
  GameDoc,
  GamePlayer,
  Profile,
  loadGame,
  playerKey,
  withDb,
} from "./db";
import { settleProfile } from "./elo";
import { categoryRating } from "./ratingCategories";

export function newGameId(): string {
  return `g_${randomBytes(7).toString("hex")}`;
}

export function newDuelCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = randomBytes(6);
  for (let i = 0; i < 6; i++) out += chars[bytes[i] % chars.length];
  return out;
}

export function playerFromProfile(
  profile: Profile,
  color: "w" | "b",
  mode: Mode,
  kind: "user" | "guest",
  category?: RatingCategory | null,
): GamePlayer {
  return {
    kind,
    id: profile.id,
    name: profile.name,
    country: profile.country,
    rating: category
      ? categoryRating(profile, mode, category).rating
      : profile.ratings[mode].rating,
    color,
    avatar: profile.avatar ?? null,
  };
}

export function createGame(opts: {
  mode: Mode;
  tcId: string;
  white: GamePlayer;
  black: GamePlayer;
  source: "queue" | "duel" | "bot";
}): GameDoc {
  const tc = timeControlById(opts.tcId);
  const now = Date.now();
  const ms = tc.initial * 1000;
  return {
    id: newGameId(),
    mode: opts.mode,
    tcId: opts.tcId,
    initial: tc.initial,
    increment: tc.increment,
    rated: tc.initial > 0,
    players: { w: { ...opts.white, color: "w" }, b: { ...opts.black, color: "b" } },
    state: createState(opts.mode),
    clocks: { w: ms, b: ms },
    lastAt: now,
    status: "active",
    createdAt: now,
    drawOffer: null,
    source: opts.source,
  };
}

export function clockView(game: GameDoc, now: number): { w: number; b: number } {
  const clocks = { ...game.clocks };
  if (game.status === "active" && game.initial > 0) {
    const turn = game.state.turn;
    const elapsed = Math.max(0, now - game.lastAt);
    clocks[turn] = Math.max(0, clocks[turn] - elapsed);
  }
  return clocks;
}

/**
 * A friend challenge ends for the idle side after 15 minutes with no ping,
 * while the other side is still here. A side that never opened the game is
 * idle from the moment the game was created. Queue games never end for
 * idleness: a timed game ends on the clock, and an unlimited game waits for
 * a result.
 */
export const DUEL_IDLE_MS = 15 * 60_000;
export const PRESENCE_FRESH_MS = 60_000;

export function disconnectedColor(game: GameDoc, now = Date.now()): "w" | "b" | null {
  if (game.status !== "active" || game.source !== "duel" || !game.presence) return null;
  for (const color of ["w", "b"] as const) {
    const theirs = game.presence[color === "w" ? "b" : "w"];
    // The other side must be here now. A side with no ping yet counts as
    // idle since the game was created, so a friend who never opens the link
    // loses after 15 minutes.
    if (!theirs) continue;
    const mine = game.presence[color] ?? game.createdAt;
    if (now - mine > DUEL_IDLE_MS && now - theirs < PRESENCE_FRESH_MS) return color;
  }
  return null;
}

export function applyTimeoutIfNeeded(game: GameDoc, db: DB): boolean {
  if (game.status !== "active" || game.initial <= 0) return false;
  const elapsed = Date.now() - game.lastAt;
  const turn = game.state.turn;
  if (elapsed < game.clocks[turn]) return false;
  game.clocks[turn] = 0;
  game.state = timeoutState(game.state, turn);
  finishGame(db, game, game.state.status.winner, "timeout");
  return true;
}

/** A resignation before any piece is captured does not move ratings. */
export function isFreeResign(state: GameState): boolean {
  return state.status.reason === "resign" && !state.moves.some((m) => Boolean(m.captured));
}

export function finishGame(
  db: DB,
  game: GameDoc,
  winner: "w" | "b" | null,
  reason: string,
): void {
  if (game.status === "over") return;
  game.status = "over";
  game.finishedAt = Date.now();
  game.drawOffer = null;
  if (!game.state.status.over) {
    game.state = {
      ...game.state,
      status: {
        over: true,
        type:
          winner === null
            ? reason === "stalemate"
              ? "stalemate"
              : "draw"
            : reason === "timeout"
              ? "timeout"
                              : reason === "resign"
                  ? "resign"
                  : reason === "disconnect"
                    ? "disconnect"
                    : reason === "abandon"
                      ? "abandon"
                      : "checkmate",
        winner,
        reason: reason as GameDoc["state"]["status"]["reason"],
      },
    };
  }
  // A resignation before any capture does not move Elo for either side.
  const freeResign = reason === "resign" && isFreeResign(game.state);
  const category = ratingCategoryFor(game.tcId);
  const result: GameDoc["result"] = { winner, reason };
  if (game.rated) {
    result.elo = {};
    for (const color of ["w", "b"] as const) {
      const player = game.players[color];
      const profile = db.profiles.find((p) => p.id === player.id && p.kind === player.kind);
      if (!profile) continue;
      const opp = game.players[color === "w" ? "b" : "w"];
      const score = winner === null ? 0.5 : winner === color ? 1 : 0;
      const { outcome } = settleProfile(profile, game.mode, opp.rating, score, {
        free: freeResign,
        category,
      });
      result.elo[color] = outcome;
      player.rating = outcome.after;
    }
  }
  game.result = result;
  // Unrated games never expose a fake rating change.
  if (!game.rated) game.result = { winner, reason };
}

export function viewerColor(game: GameDoc, key: string | null): "w" | "b" | null {
  if (!key) return null;
  for (const color of ["w", "b"] as const) {
    const p = game.players[color];
    if (playerKey(p.kind, p.id) === key) return color;
  }
  return null;
}

export function gameView(game: GameDoc, viewerKey: string | null) {
  const now = Date.now();
  return {
    id: game.id,
    mode: game.mode,
    tcId: game.tcId,
    initial: game.initial,
    increment: game.increment,
    rated: game.rated,
    status: game.status,
    state: game.state,
    clocks: clockView(game, now),
    lastAt: game.lastAt,
    createdAt: game.createdAt,
    drawOffer: game.drawOffer ?? null,
    result: game.result ?? null,
    source: game.source,
    you: viewerColor(game, viewerKey),
    serverTime: now,
    presence: game.presence ?? null,
    emote: game.emote ?? null,
    rematchOffer: game.rematchOffer ?? null,
    rematchId: game.rematchId ?? null,
    players: {
      w: {
        name: game.players.w.name,
        country: game.players.w.country,
        rating: game.players.w.rating,
        kind: game.players.w.kind,
        avatar: game.players.w.avatar ?? null,
      },
      b: {
        name: game.players.b.name,
        country: game.players.b.country,
        rating: game.players.b.rating,
        kind: game.players.b.kind,
        avatar: game.players.b.avatar ?? null,
      },
    },
  };
}

export type GameView = ReturnType<typeof gameView>;

/**
 * One game view for a live viewer. A due clock or a dropped player ends the
 * game here, and only that case writes to the database.
 */
export async function loadLiveGameView(
  id: string,
  viewerKey: string | null,
): Promise<GameView | null> {
  const game = await loadGame(id);
  if (!game) return null;
  const now = Date.now();
  const dueClock =
    game.status === "active" &&
    game.initial > 0 &&
    now - game.lastAt >= game.clocks[game.state.turn];
  const dueDisconnect = disconnectedColor(game, now) !== null;
  if (!dueClock && !dueDisconnect) return gameView(game, viewerKey);
  return withDb((db) => {
    const live = db.games.find((g) => g.id === id);
    if (!live) return null;
    applyTimeoutIfNeeded(live, db);
    if (live.status === "active") {
      const dropped = disconnectedColor(live);
      if (dropped) finishGame(db, live, dropped === "w" ? "b" : "w", "disconnect");
    }
    return gameView(live, viewerKey);
  });
}

export function finalStateForBot(input: GameState, mode: Mode): GameState {
  if (input.mode !== mode) return createState(mode);
  return input;
}
