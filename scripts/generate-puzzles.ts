import {
  addPiece,
  applyLegalMove,
  emptyState,
  findKing,
  generateLegalMoves,
  isInCheck,
  makeMove,
  parseSquare,
  squareName,
} from "../lib/engine/engine";
import { Atom, Color, GameState, Mode, Move, PieceKind } from "../lib/engine/types";
import { findForcedMate, isMateInOneFor } from "../lib/ai/ai";

const FILES = "abcdefghij";

function build(
  mode: Mode,
  turn: Color,
  pieces: { sq: string; color: Color; kind: PieceKind; muts?: Atom[][] }[],
  voids: string[] = [],
): GameState {
  const state = emptyState(mode, turn);
  for (const p of pieces) addPiece(state, parseSquare(p.sq, state.size), p.color, p.kind, p.muts ?? []);
  for (const v of voids) state.voids[parseSquare(v, state.size)] = true;
  return state;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function coord(move: Move, size: number) {
  return {
    from: squareName(move.from, size),
    to: squareName(move.to, size),
    ...(move.promo ? { promo: move.promo } : {}),
  };
}

function findMateMove(state: GameState, attacker: Color): Move | null {
  const moves = generateLegalMoves(state, attacker);
  for (const m of moves) {
    const next = makeMove(state, m, { noRecord: true, sanBase: "" });
    if (next.status.type === "checkmate" && next.status.winner === attacker) return m;
  }
  return null;
}

function solveLine(initial: GameState) {
  if (findForcedMate(initial, 1)) return null;
  const key = findForcedMate(initial, 2);
  if (!key) return null;
  const afterKey = makeMove(initial, key, { noRecord: true, sanBase: "" });
  if (afterKey.status.type === "checkmate") return null;
  if (!isMateInOneFor(afterKey, "w")) return null;
  const defenses = generateLegalMoves(afterKey, afterKey.turn);
  // Prefer the defence that keeps the most material / longest.
  defenses.sort((a, b) => {
    const ca = afterKey.board[a.to] ? 1 : 0;
    const cb = afterKey.board[b.to] ? 1 : 0;
    return cb - ca;
  });
  for (const defense of defenses) {
    const afterDef = makeMove(afterKey, defense, { noRecord: true, sanBase: "" });
    const mate = findMateMove(afterDef, "w");
    if (mate) {
      return { key, defense, mate, afterKey, afterDef };
    }
  }
  return null;
}

function randomMutatePosition(): GameState | null {
  const state = emptyState("mutate", "w");
  const size = 8;
  const files = [3, 4, 5, 6, 7];
  const ranks = [3, 4, 5, 6, 7];
  const bkFile = pick(files);
  const bkRank = pick(ranks);
  const bkSq = bkRank * size + bkFile;
  const wkFile = pick([0, 1, 2, 3, 4]);
  const wkRank = pick([0, 1, 2, 3]);
  const wkSq = wkRank * size + wkFile;
  if (Math.abs(bkFile - wkFile) <= 1 && Math.abs(bkRank - wkRank) <= 1) return null;

  addPiece(state, bkSq, "b", "k");
  addPiece(state, wkSq, "w", "k");

  const queenCandidates: number[] = [];
  for (let dr = -3; dr <= 3; dr++) {
    for (let df = -3; df <= 3; df++) {
      if (!dr && !df) continue;
      const f = bkFile + df;
      const r = bkRank + dr;
      if (f < 0 || f > 7 || r < 0 || r > 7) continue;
      const sq = r * size + f;
      if (state.board[sq]) continue;
      if (Math.abs(f - wkFile) <= 1 && Math.abs(r - wkRank) <= 1) continue;
      queenCandidates.push(sq);
    }
  }
  if (!queenCandidates.length) return null;
  addPiece(state, pick(queenCandidates), "w", "q");

  // A mutated rook: rook movement plus a knight hop.
  const rookMuts: Atom[][] =
    Math.random() < 0.5 ? [["N"]] : [["N"], ["P"]];
  const helpers = queenCandidates.filter((sq) => !state.board[sq]);
  if (helpers.length) addPiece(state, pick(helpers), "w", "r", rookMuts);

  // One black blocker sometimes, to make the position less sterile.
  if (Math.random() < 0.6) {
    const blackSpots: number[] = [];
    for (let sq = 0; sq < 64; sq++) {
      if (state.board[sq]) continue;
      const f = sq % size;
      const r = Math.floor(sq / size);
      if (Math.abs(f - bkFile) + Math.abs(r - bkRank) <= 1) continue;
      if (Math.abs(f - wkFile) + Math.abs(r - wkRank) <= 1) continue;
      blackSpots.push(sq);
    }
    if (blackSpots.length) addPiece(state, pick(blackSpots), "b", Math.random() < 0.5 ? "p" : "n");
  }

  if (isInCheck(state, "w")) return null;
  if (isInCheck(state, "b")) return null;
  return state;
}

function shrinkPuzzles(): { state: GameState; name: string }[] {
  const configs: { pieces: { sq: string; color: Color; kind: PieceKind; muts?: Atom[][] }[]; voids: string[]; name: string }[] = [
    {
      name: "Collapsing Corner",
      voids: ["a1", "b1", "c1", "d1", "e1", "f1", "g1", "h1", "i1", "j1", "a2", "j2", "a3", "j3", "a4", "j4", "a5", "j5", "a6", "j6", "a7", "j7", "a8", "j8", "a9", "j9", "a10", "b10", "c10", "d10", "e10", "f10", "g10", "h10", "i10", "j10"],
      pieces: [
        { sq: "h9", color: "b", kind: "k" },
        { sq: "e6", color: "w", kind: "k" },
        { sq: "f8", color: "w", kind: "q" },
        { sq: "g4", color: "w", kind: "r", muts: [["N"]] },
        { sq: "i8", color: "b", kind: "p" },
      ],
    },
    {
      name: "Rook Lift",
      voids: ["a1", "b1", "c1", "d1", "e1", "f1", "g1", "h1", "i1", "j1", "a2", "j2", "a3", "j3", "a4", "j4", "a5", "j5", "a6", "j6", "a7", "j7", "a8", "j8", "a9", "j9", "a10", "b10", "c10", "d10", "e10", "f10", "g10", "h10", "i10", "j10"],
      pieces: [
        { sq: "g8", color: "b", kind: "k" },
        { sq: "d4", color: "w", kind: "k" },
        { sq: "d8", color: "w", kind: "q" },
        { sq: "b7", color: "w", kind: "r", muts: [["N"], ["B"]] },
        { sq: "h7", color: "b", kind: "p" },
        { sq: "f9", color: "b", kind: "p" },
      ],
    },
  ];

  const out: { state: GameState; name: string }[] = [];
  for (const config of configs) {
    const state = build("shrink", "w", config.pieces, config.voids);
    state.half = 0;
    state.shrink.ring = 1;
    state.pairs = 4;
    out.push({ state, name: config.name });
  }
  return out;
}

const puzzles: {
  mode: Mode;
  name: string;
  subtitle: string;
  pieces: { sq: string; color: Color; kind: PieceKind; muts?: Atom[][] }[];
  voids: string[];
  key: ReturnType<typeof coord>;
  defense: ReturnType<typeof coord>;
  mate: ReturnType<typeof coord>;
}[] = [];

const seen = new Set<string>();
const deadline = Date.now() + 1000 * 240;
let attempts = 0;
const generatedStates: { state: GameState; pieces: any[]; key: any; defense: any; mate: any }[] = [];
while (puzzles.length < 6 && Date.now() < deadline && attempts < 900) {
  attempts++;
  const state = randomMutatePosition();
  if (!state) continue;
  const signature = state.board.map((p) => (p ? `${p.color}${p.kind}` : "")).join(",");
  void signature;
  const pieces = state.board
    .map((p, sq) =>
      p ? { sq: squareName(sq, state.size), color: p.color, kind: p.kind, muts: p.muts } : null,
    )
    .filter(Boolean) as { sq: string; color: Color; kind: PieceKind; muts: Atom[][] }[];
  const key = JSON.stringify(pieces.map((p) => `${p.sq}${p.color}${p.kind}`));
  if (seen.has(key)) continue;
  const line = solveLine(state);
  if (!line) continue;
  seen.add(key);
  const entry = {
    mode: "mutate" as Mode,
    name: ["Fusion Mate", "Mutant Fork", "Knighted Tower", "Absorb and Mate", "Creeping Rook", "Overloaded Bishop"][puzzles.length % 6],
    subtitle: "White to move · mate in 2",
    pieces,
    voids: [] as string[],
    key: coord(line.key, state.size),
    defense: coord(line.defense, state.size),
    mate: coord(line.mate, state.size),
  };
  puzzles.push(entry);
  generatedStates.push({ state, pieces, key: entry.key, defense: entry.defense, mate: entry.mate });
  console.log(`found ${puzzles.length} at attempt ${attempts}`);
}

function liftToShrink(state: GameState): GameState {
  const size = 10;
  const s = emptyState("shrink", "w");
  for (let sq = 0; sq < 64; sq++) {
    const p = state.board[sq];
    if (!p) continue;
    const f = sq % 8;
    const r = Math.floor(sq / 8);
    addPiece(s, (r + 1) * size + (f + 1), p.color, p.kind, p.muts);
  }
  for (let f = 0; f < size; f++) {
    s.voids[f] = true;
    s.voids[(size - 1) * size + f] = true;
  }
  for (let r = 0; r < size; r++) {
    s.voids[r * size] = true;
    s.voids[r * size + size - 1] = true;
  }
  s.pairs = 4;
  s.shrink.ring = 1;
  s.shrink.warned = false;
  return s;
}

for (const src of generatedStates.slice(-2)) {
  const lifted = liftToShrink(src.state);
  const line = solveLine(lifted);
  if (!line) {
    console.error("shrink lift failed");
    continue;
  }
  const pieces = lifted.board
    .map((p, sq) =>
      p ? { sq: squareName(sq, lifted.size), color: p.color, kind: p.kind, muts: p.muts } : null,
    )
    .filter(Boolean) as { sq: string; color: Color; kind: PieceKind; muts: Atom[][] }[];
  const voids = lifted.voids
    .map((v, sq) => (v ? squareName(sq, lifted.size) : null))
    .filter(Boolean) as string[];
  puzzles.push({
    mode: "shrink",
    name: ["Sector Nine", "Rim Collapse"][puzzles.length % 2],
    subtitle: "White to move · mate in 2 · shrinking 10×10 board",
    pieces,
    voids,
    key: coord(line.key, lifted.size),
    defense: coord(line.defense, lifted.size),
    mate: coord(line.mate, lifted.size),
  });
  console.log("added lifted shrink puzzle");
}

for (const s of shrinkPuzzles()) {
  const line = solveLine(s.state);
  if (!line) {
    console.error(`shrink puzzle failed: ${s.name}`);
    continue;
  }
  const pieces = s.state.board
    .map((p, sq) =>
      p ? { sq: squareName(sq, s.state.size), color: p.color, kind: p.kind, muts: p.muts } : null,
    )
    .filter(Boolean) as { sq: string; color: Color; kind: PieceKind; muts: Atom[][] }[];
  const voids = s.state.voids
    .map((v, sq) => (v ? squareName(sq, s.state.size) : null))
    .filter(Boolean) as string[];
  puzzles.push({
    mode: "shrink",
    name: s.name,
    subtitle: "White to move · mate in 2 · shrinking board",
    pieces,
    voids,
    key: coord(line.key, s.state.size),
    defense: coord(line.defense, s.state.size),
    mate: coord(line.mate, s.state.size),
  });
}

if (puzzles.length < 3) {
  console.error("Not enough puzzles generated.");
  process.exit(1);
}

console.log("\n=== JSON ===");
console.log(
  JSON.stringify(
    puzzles.map((p, i) => ({
      id: i + 1,
      ...p,
      hint: p.key.from,
      shareTag: p.mode === "shrink" ? "Shrink-Zone Daily" : "Mutant Chess Daily",
    })),
    null,
    2,
  ),
);
