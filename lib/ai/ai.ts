import { GameState, Move, Piece, PIECE_VALUE, isShrinkMode } from "../engine/types";
import {
  atomsOf,
  fileOf,
  generateLegalMoves,
  isInCheck,
  makeMove,
  rankOf,
} from "../engine/engine";
import { BotProfile } from "./bots";

const MATE = 1_000_000;

interface Ctx {
  bot: BotProfile;
  deadline: number;
  nodes: number;
  aborted: boolean;
}

function sign(color: string): number {
  return color === "w" ? 1 : -1;
}

function edgeDistance(sq: number, size: number): number {
  const f = fileOf(sq, size);
  const r = rankOf(sq, size);
  return Math.min(f, r, size - 1 - f, size - 1 - r);
}

function mutateAtoms(p: Piece): string {
  if (!p.muts.length) return "";
  return [...new Set(p.muts.flat())].sort().join("");
}

/** Static evaluation from White's point of view. */
export function evaluate(state: GameState, bot: BotProfile): number {
  const size = state.size;
  const center = (size - 1) / 2;
  const warnedRing = isShrinkMode(state.mode) && state.shrink.warned ? state.shrink.ring : -1;
  const shrink = isShrinkMode(state.mode);
  let score = 0;

  for (let sq = 0; sq < state.board.length; sq++) {
    const p = state.board[sq];
    if (!p) continue;
    const s = sign(p.color);
    let value = PIECE_VALUE[p.kind];
    for (const group of p.muts) {
      value += group.length * (45 + bot.synergyBias * 0.35);
    }
    const atoms = mutateAtoms(p);
    if (p.muts.length === 2 && bot.synergyBias > 0) value += 55 + bot.synergyBias * 0.45;
    if (atoms.includes("N") && (atoms.includes("B") || atoms.includes("R"))) {
      value += 35 + bot.synergyBias * 0.6;
    }
    if (atoms.includes("P") && atoms.includes("N")) value += 20;
    score += s * value;

    if (p.kind !== "k") {
      const f = fileOf(sq, size);
      const r = rankOf(sq, size);
      const dist = Math.max(Math.abs(f - center), Math.abs(r - center));
      const centerBonus = Math.max(0, center - dist) * 3 * bot.centerBias;
      score += s * centerBonus;

      if (p.kind === "p") {
        const progress = p.color === "w" ? r - 1 : size - 2 - r;
        score += s * Math.max(0, progress) * 4;
      }

      if (shrink) {
        const edge = edgeDistance(sq, size);
        const hazard = bot.hazardBias;
        score += s * edge * (2.2 + hazard * 4.5);
        if (warnedRing >= 0 && edge === warnedRing) {
          score -= s * (140 + hazard * 260);
        } else if (warnedRing >= 0 && edge === warnedRing + 1) {
          score -= s * 18 * hazard;
        }
      }
    } else {
      const edge = edgeDistance(sq, size);
      score -= s * Math.max(0, 2 - edge) * 8 * (0.3 + bot.hazardBias);
    }
  }

  if (isInCheck(state, state.turn)) {
    score += sign(state.turn) * -26 * (1 + bot.hazardBias);
  }
  return score;
}

function moveOrderScore(state: GameState, move: Move, bot: BotProfile): number {
  const target = state.board[move.to];
  const mover = state.board[move.from];
  let score = 0;
  if (target) {
    score += 1000 + PIECE_VALUE[target.kind] * 2 - PIECE_VALUE[mover?.kind ?? "p"];
    if (target.kind === "k") score += 500;
  }
  if (move.promo) score += 800;
  if (move.castle) score += 120;
  if (bot.captureBias && target) score += bot.captureBias;
  if (!target && isShrinkMode(state.mode) && state.shrink.warned) {
    const size = state.size;
    const ring = state.shrink.ring;
    const edge = edgeDistance(move.to, size);
    if (edge <= ring) score += 900;
  }
  return score;
}

function orderedMoves(state: GameState, bot: BotProfile): Move[] {
  const moves = generateLegalMoves(state, state.turn);
  return moves
    .map((m) => ({ m, s: moveOrderScore(state, m, bot) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.m);
}

function negamax(state: GameState, depth: number, alpha: number, beta: number, ctx: Ctx, ply: number): number {
  if ((ctx.nodes & 255) === 0 && Date.now() > ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }
  ctx.nodes++;
  if (state.status.over) {
    if (state.status.type === "checkmate") return -MATE + ply;
    return 0;
  }
  if (depth <= 0) {
    const raw = evaluate(state, ctx.bot);
    return state.turn === "w" ? raw : -raw;
  }
  const moves = orderedMoves(state, ctx.bot);
  if (!moves.length) {
    return isInCheck(state, state.turn) ? -MATE + ply : 0;
  }
  let best = -Infinity;
  for (const move of moves) {
    const next = makeMove(state, move, {
      skipStatus: true,
      skipRepetition: true,
      noRecord: true,
      sanBase: "",
    });
    const score = -negamax(next, depth - 1, -beta, -alpha, ctx, ply + 1);
    if (ctx.aborted) return 0;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

export interface RootScore {
  move: Move;
  score: number;
}

export function searchRoot(state: GameState, bot: BotProfile, timeMs?: number): RootScore[] {
  const legal = generateLegalMoves(state, state.turn);
  if (!legal.length) return [];
  const ordered = legal
    .map((m) => ({ m, s: moveOrderScore(state, m, bot) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.m);

  const ctx: Ctx = {
    bot,
    deadline: Date.now() + (timeMs ?? bot.timeMs),
    nodes: 0,
    aborted: false,
  };
  let results: RootScore[] = ordered.map((move) => ({ move, score: 0 }));
  const maxDepth = Math.max(1, bot.depth);

  for (let depth = 1; depth <= maxDepth; depth++) {
    const current: RootScore[] = [];
    let alpha = -Infinity;
    for (const move of ordered) {
      const next = makeMove(state, move, {
        skipStatus: true,
        skipRepetition: true,
        noRecord: true,
        sanBase: "",
      });
      let score = -negamax(next, depth - 1, -Infinity, -alpha, ctx, 1);
      if (ctx.aborted) break;
      if (bot.captureBias && state.board[move.to]) score += bot.captureBias * 2.2;
      if (move.promo) score += 90;
      current.push({ move, score });
      if (score > alpha) alpha = score;
    }
    if (ctx.aborted) {
      if (current.length) {
        // Merge completed root evaluations at this depth.
        results = [...current, ...results.filter((r) => !current.some((c) => c.move === r.move))];
      }
      break;
    }
    current.sort((a, b) => b.score - a.score);
    results = current;
    ordered.length = 0;
    ordered.push(...current.map((c) => c.move));
    if (Math.abs(current[0].score) > MATE - 100) break;
    if (Date.now() > ctx.deadline) break;
  }

  return results.sort((a, b) => b.score - a.score);
}

export function chooseMove(state: GameState, bot: BotProfile, timeMs?: number): Move | null {
  const legal = generateLegalMoves(state, state.turn);
  if (!legal.length) return null;
  if (legal.length === 1) return legal[0];

  const ranked = searchRoot(state, bot, timeMs);
  if (!ranked.length) return legal[Math.floor(Math.random() * legal.length)];

  if (bot.blunder > 0 && Math.random() < bot.blunder) {
    return legal[Math.floor(Math.random() * legal.length)];
  }
  if (bot.randomness > 0 && Math.random() < bot.randomness) {
    const pool = ranked.slice(0, Math.min(4, Math.max(2, Math.ceil(ranked.length * 0.4))));
    return pool[Math.floor(Math.random() * pool.length)].move;
  }
  return ranked[0].move;
}

/** True if every defence from this position allows an immediate mate. */
export function isMateInOneFor(state: GameState, attacker: "w" | "b"): boolean {
  if (state.turn === attacker) {
    return generateLegalMoves(state, attacker).some((m) => {
      const next = makeMove(state, m, { noRecord: true, sanBase: "" });
      return next.status.type === "checkmate" && next.status.winner === attacker;
    });
  }
  const defenses = generateLegalMoves(state, state.turn);
  if (!defenses.length) return false;
  const keep = state.turn;
  for (const d of defenses) {
    const afterDef = makeMove(state, d, { noRecord: true, sanBase: "" });
    if (afterDef.turn !== attacker) continue;
    const mates = generateLegalMoves(afterDef, attacker).some((m) => {
      const after = makeMove(afterDef, m, { noRecord: true, sanBase: "" });
      return after.status.type === "checkmate" && after.status.winner === attacker;
    });
    if (!mates) return false;
    void keep;
  }
  return true;
}

/** Search for a forced mate for the side to move in `moves` moves. */
export function findForcedMate(
  state: GameState,
  moves: number,
  deadline = Date.now() + 8000,
): Move | null {
  const attacker = state.turn;

  function allDefensesMated(pos: GameState, remaining: number): boolean {
    const defenses = generateLegalMoves(pos, pos.turn);
    if (!defenses.length) return false;
    if (remaining <= 1) return false;
    for (const d of defenses) {
      const after = makeMove(pos, d, { noRecord: true, sanBase: "" });
      if (!attackMates(after, remaining)) return false;
    }
    return true;
  }

  function attackMates(pos: GameState, remaining: number): boolean {
    if (Date.now() > deadline) return false;
    const tries = generateLegalMoves(pos, attacker)
      .map((m) => ({ m, s: moveOrderScore(pos, m, { ...FAST_BOT }) }))
      .sort((a, b) => b.s - a.s)
      .map((x) => x.m);
    for (const m of tries) {
      const after = makeMove(pos, m, { noRecord: true, sanBase: "" });
      if (after.status.type === "checkmate" && after.status.winner === attacker) return true;
      if (remaining >= 2 && allDefensesMated(after, remaining)) return true;
    }
    return false;
  }

  const tries = generateLegalMoves(state, attacker);
  tries.sort((a, b) => moveOrderScore(state, b, FAST_BOT) - moveOrderScore(state, a, FAST_BOT));
  for (const m of tries) {
    const after = makeMove(state, m, { noRecord: true, sanBase: "" });
    if (after.status.type === "checkmate" && after.status.winner === attacker) {
      return moves === 1 ? m : null;
    }
    if (moves >= 2 && allDefensesMated(after, moves)) return m;
  }
  return null;
}

const FAST_BOT: BotProfile = {
  id: "solver",
  name: "Solver",
  image: "",
  persona: "",
  elo: 0,
  title: "",
  blurb: "",
  depth: 1,
  timeMs: 100,
  randomness: 0,
  captureBias: 0,
  centerBias: 0,
  hazardBias: 0,
  synergyBias: 0,
  blunder: 0,
  accent: "#fff",
};
