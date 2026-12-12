import {
  Atom,
  Color,
  GameState,
  GameStatus,
  KIND_ATOMS,
  KIND_LABEL,
  Mode,
  Move,
  MoveRecord,
  PIECE_VALUE,
  Piece,
  PieceKind,
  isMutantMode,
  isShrinkMode,
} from "./types";

export const FILES = "abcdefghij";
const KNIGHT_STEPS = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];
const KING_STEPS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
const DIAG = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const ORTHO = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export const other = (c: Color): Color => (c === "w" ? "b" : "w");

export function boardSize(mode: Mode): number {
  return mode === "shrink" || mode === "royale" ? 10 : 8;
}

export function fileOf(sq: number, size: number): number {
  return sq % size;
}
export function rankOf(sq: number, size: number): number {
  return Math.floor(sq / size);
}
export function idx(file: number, rank: number, size: number): number {
  return rank * size + file;
}
export function squareName(sq: number, size: number): string {
  return `${FILES[fileOf(sq, size)]}${rankOf(sq, size) + 1}`;
}
export function parseSquare(name: string, size: number): number {
  const f = FILES.indexOf(name[0]);
  const r = parseInt(name.slice(1), 10) - 1;
  if (f < 0 || f >= size || r < 0 || r >= size) return -1;
  return idx(f, r, size);
}

export interface CastleInfo {
  rank: number;
  kingFile: number;
  rookQ: number;
  rookK: number;
}
export function castleInfo(size: number, color: Color): CastleInfo {
  return {
    rank: color === "w" ? 0 : size - 1,
    kingFile: size === 8 ? 4 : 5,
    rookQ: size === 8 ? 0 : 1,
    rookK: size === 8 ? 7 : 8,
  };
}

function newPiece(color: Color, kind: PieceKind, sq: number): Piece {
  return {
    id: `${color}:${kind}:${squareName(sq, 10)}`,
    color,
    kind,
    muts: [],
  };
}

function newState(mode: Mode): GameState {
  const size = boardSize(mode);
  const emptyBoard = new Array<Piece | null>(size * size).fill(null);
  const state: GameState = {
    mode,
    size,
    board: emptyBoard,
    voids: new Array<boolean>(size * size).fill(false),
    turn: "w",
    castle: { w: { k: true, q: true }, b: { k: true, q: true } },
    ep: null,
    half: 0,
    pairs: 0,
    shrink: { ring: 0, warned: false, last: [] },
    moves: [],
    repetition: {},
    status: { over: false, type: "playing", winner: null, reason: null },
    events: {},
  };
  state.repetition[positionKey(state)] = 1;
  return state;
}

export function createState(mode: Mode): GameState {
  const state = newState(mode);
  const size = state.size;
  const backRank = size === 8 ? 0 : 0;
  const order: PieceKind[] = ["r", "n", "b", "q", "k", "b", "n", "r"];
  const files = size === 8 ? [0, 1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6, 7, 8];

  const place = (file: number, rank: number, color: Color, kind: PieceKind) => {
    const sq = idx(file, rank, size);
    const p = newPiece(color, kind, sq);
    p.id = `${color}:${kind}:${FILES[file]}${rank + 1}`;
    state.board[sq] = p;
  };

  files.forEach((f, i) => place(f, backRank, "w", order[i]));
  files.forEach((f, i) => place(f, backRank + 1, "w", "p"));
  files.forEach((f, i) => place(f, size - 1, "b", order[i]));
  files.forEach((f, i) => place(f, size - 2, "b", "p"));
  if (size === 10) {
    // Outer a/j files: 2 extra pawns and 2 outer guards per side (20 pieces).
    place(0, 0, "w", "r");
    place(9, 0, "w", "r");
    place(0, 1, "w", "p");
    place(9, 1, "w", "p");
    place(0, 9, "b", "r");
    place(9, 9, "b", "r");
    place(0, 8, "b", "p");
    place(9, 8, "b", "p");
  }
  state.repetition = { [positionKey(state)]: 1 };
  return state;
}

/** Empty board helper used by puzzles and tests. */
export function emptyState(mode: Mode, turn: Color = "w"): GameState {
  const state = newState(mode);
  state.turn = turn;
  state.repetition = { [positionKey(state)]: 1 };
  return state;
}

export function addPiece(
  state: GameState,
  sq: number,
  color: Color,
  kind: PieceKind,
  muts: Atom[][] = [],
): Piece {
  const p: Piece = {
    id: `${color}:${kind}:${sq}:${Math.random().toString(36).slice(2, 7)}`,
    color,
    kind,
    muts: muts.map((g) => [...g]),
  };
  state.board[sq] = p;
  return p;
}

export function atomsOf(p: Piece): Atom[] {
  if (p.kind === "k") return [];
  const set = new Set<Atom>(KIND_ATOMS[p.kind]);
  for (const g of p.muts) for (const a of g) set.add(a);
  return [...set];
}

export function mutationCount(p: Piece): number {
  return p.muts.length;
}

export function pieceLabel(p: Piece): string {
  const extras = p.muts.flat();
  if (!extras.length) return KIND_LABEL[p.kind];
  const uniq = [...new Set(extras)].map(
    (a) => ({ P: "Pawn", N: "Knight", B: "Bishop", R: "Rook" })[a],
  );
  return `${KIND_LABEL[p.kind]} + ${uniq.join(" + ")}`;
}

export function findKing(state: GameState, color: Color): number {
  for (let i = 0; i < state.board.length; i++) {
    const p = state.board[i];
    if (p && p.color === color && p.kind === "k") return i;
  }
  return -1;
}

function pushUnique(list: Move[], seen: Set<string>, move: Move) {
  const key = `${move.from}:${move.to}:${move.promo ?? ""}`;
  if (seen.has(key)) return;
  seen.add(key);
  list.push(move);
}

function pseudoForSquare(state: GameState, sq: number, color: Color): Move[] {
  const p = state.board[sq];
  if (!p || p.color !== color) return [];
  const size = state.size;
  const moves: Move[] = [];
  const seen = new Set<string>();
  const fromFile = fileOf(sq, size);
  const fromRank = rankOf(sq, size);
  const dir = color === "w" ? 1 : -1;
  const lastRank = color === "w" ? size - 1 : 0;

  const addIfTarget = (f: number, r: number) => {
    if (f < 0 || f >= size || r < 0 || r >= size) return;
    const to = idx(f, r, size);
    if (state.voids[to]) return;
    const target = state.board[to];
    if (target?.color === color) return;
    if (target?.kind === "k" && target.color !== color) return;
    pushUnique(moves, seen, { from: sq, to });
  };

  if (p.kind === "p") {
    const oneRank = fromRank + dir;
    if (oneRank >= 0 && oneRank < size) {
      const one = idx(fromFile, oneRank, size);
      if (!state.voids[one] && !state.board[one]) {
        if (oneRank === lastRank) {
          for (const promo of ["q", "r", "b", "n"] as PieceKind[])
            pushUnique(moves, seen, { from: sq, to: one, promo });
        } else {
          pushUnique(moves, seen, { from: sq, to: one });
          const startRank = color === "w" ? 1 : size - 2;
          const twoRank = fromRank + 2 * dir;
          if (fromRank === startRank && twoRank >= 0 && twoRank < size) {
            const two = idx(fromFile, twoRank, size);
            if (!state.voids[two] && !state.board[two]) {
              pushUnique(moves, seen, { from: sq, to: two });
            }
          }
        }
      }
      for (const df of [-1, 1]) {
        const f = fromFile + df;
        const r = oneRank;
        if (f < 0 || f >= size || r < 0 || r >= size) continue;
        const to = idx(f, r, size);
        if (state.voids[to]) continue;
        const target = state.board[to];
        if (target && target.color !== color && target.kind !== "k") {
          if (r === lastRank) {
            for (const promo of ["q", "r", "b", "n"] as PieceKind[])
              pushUnique(moves, seen, { from: sq, to, promo });
          } else {
            pushUnique(moves, seen, { from: sq, to });
          }
        } else if (!target && state.ep === to) {
          const capturedSq = to - dir * size;
          const captured = state.board[capturedSq];
          if (captured && captured.color !== color && captured.kind === "p") {
            pushUnique(moves, seen, { from: sq, to, ep: true });
          }
        }
      }
    }
    // Absorbed movement atoms for this pawn.
    for (const atom of p.muts.flat()) {
      if (atom === "N") addKnight(moves, seen, state, sq, color);
      if (atom === "B") addRays(moves, seen, state, sq, color, DIAG);
      if (atom === "R") addRays(moves, seen, state, sq, color, ORTHO);
    }
    return moves;
  }

  if (p.kind === "k") {
    for (const [df, dr] of KING_STEPS) addIfTarget(fromFile + df, fromRank + dr);
    // Castling
    for (const side of ["k", "q"] as const) {
      if (!state.castle[color][side]) continue;
      const ci = castleInfo(size, color);
      const kingSq = idx(ci.kingFile, ci.rank, size);
      if (sq !== kingSq) continue;
      const rookFile = side === "k" ? ci.rookK : ci.rookQ;
      const rookSq = idx(rookFile, ci.rank, size);
      const rook = state.board[rookSq];
      if (!rook || rook.kind !== "r" || rook.color !== color) continue;
      const step = side === "k" ? 1 : -1;
      let blocked = false;
      for (let f = ci.kingFile + step; f !== rookFile; f += step) {
        const s = idx(f, ci.rank, size);
        if (state.voids[s] || state.board[s]) {
          blocked = true;
          break;
        }
      }
      if (state.voids[rookSq]) blocked = true;
      if (blocked) continue;
      const destFile = ci.kingFile + 2 * step;
      if (destFile < 0 || destFile >= size) continue;
      const dest = idx(destFile, ci.rank, size);
      const transit = idx(ci.kingFile + step, ci.rank, size);
      if (state.voids[dest] || state.voids[transit]) continue;
      if (isSquareAttacked(state, kingSq, other(color))) continue;
      if (isSquareAttacked(state, transit, other(color))) continue;
      if (isSquareAttacked(state, dest, other(color))) continue;
      pushUnique(moves, seen, { from: sq, to: dest, castle: side });
    }
    return moves;
  }

  for (const atom of atomsOf(p)) {
    if (atom === "P") {
      // Base pawns returned above; only absorbed pawn movement reaches here.
      const r = fromRank + dir;
      if (r >= 0 && r < size) {
        const to = idx(fromFile, r, size);
        if (!state.voids[to] && !state.board[to]) pushUnique(moves, seen, { from: sq, to });
        for (const df of [-1, 1]) {
          const cf = fromFile + df;
          if (cf < 0 || cf >= size) continue;
          const cap = idx(cf, r, size);
          if (state.voids[cap]) continue;
          const t = state.board[cap];
          if (t && t.color !== color && t.kind !== "k") pushUnique(moves, seen, { from: sq, to: cap });
        }
      }
    }
    if (atom === "N") addKnight(moves, seen, state, sq, color);
    if (atom === "B") addRays(moves, seen, state, sq, color, DIAG);
    if (atom === "R") addRays(moves, seen, state, sq, color, ORTHO);
  }
  return moves;
}

function addKnight(moves: Move[], seen: Set<string>, state: GameState, sq: number, color: Color) {
  const size = state.size;
  const f0 = fileOf(sq, size);
  const r0 = rankOf(sq, size);
  for (const [df, dr] of KNIGHT_STEPS) {
    const f = f0 + df;
    const r = r0 + dr;
    if (f < 0 || f >= size || r < 0 || r >= size) continue;
    const to = idx(f, r, size);
    if (state.voids[to]) continue;
    const target = state.board[to];
    if (target?.color === color) continue;
    if (target?.kind === "k" && target.color !== color) continue;
    pushUnique(moves, seen, { from: sq, to });
  }
}

function addRays(
  moves: Move[],
  seen: Set<string>,
  state: GameState,
  sq: number,
  color: Color,
  dirs: number[][],
) {
  const size = state.size;
  const f0 = fileOf(sq, size);
  const r0 = rankOf(sq, size);
  for (const [df, dr] of dirs) {
    let f = f0 + df;
    let r = r0 + dr;
    while (f >= 0 && f < size && r >= 0 && r < size) {
      const to = idx(f, r, size);
      if (state.voids[to]) break;
      const target = state.board[to];
      if (!target) {
        pushUnique(moves, seen, { from: sq, to });
      } else {
        if (target.color !== color && target.kind !== "k") pushUnique(moves, seen, { from: sq, to });
        break;
      }
      f += df;
      r += dr;
    }
  }
}

/** True when `by` attacks `sq` on this board. Voids block rays. */
export function isBoardAttacked(
  board: (Piece | null)[],
  voids: boolean[],
  size: number,
  sq: number,
  by: Color,
): boolean {
  const targetFile = fileOf(sq, size);
  const targetRank = rankOf(sq, size);
  for (let i = 0; i < board.length; i++) {
    const p = board[i];
    if (!p || p.color !== by) continue;
    const pf = fileOf(i, size);
    const pr = rankOf(i, size);
    if (p.kind === "p") {
      const dir = by === "w" ? 1 : -1;
      if (pr + dir === targetRank && Math.abs(pf - targetFile) === 1) return true;
    }
    if (p.kind === "k") {
      if (Math.max(Math.abs(pf - targetFile), Math.abs(pr - targetRank)) === 1) return true;
      continue;
    }
    const atoms = atomsOf(p);
    if (atoms.includes("P") && p.kind !== "p") {
      const dir = by === "w" ? 1 : -1;
      if (pr + dir === targetRank && Math.abs(pf - targetFile) === 1) return true;
    }
    if (atoms.includes("N")) {
      const df = Math.abs(pf - targetFile);
      const dr = Math.abs(pr - targetRank);
      if ((df === 1 && dr === 2) || (df === 2 && dr === 1)) return true;
    }
    if (atoms.includes("B") || atoms.includes("R")) {
      const df = targetFile - pf;
      const dr = targetRank - pr;
      const diagonal = Math.abs(df) === Math.abs(dr) && df !== 0;
      const straight = (df === 0) !== (dr === 0);
      if ((diagonal && atoms.includes("B")) || (straight && atoms.includes("R"))) {
        const stepF = Math.sign(df);
        const stepR = Math.sign(dr);
        let f = pf + stepF;
        let r = pr + stepR;
        let blocked = false;
        while (f !== targetFile || r !== targetRank) {
          const s = idx(f, r, size);
          if (voids[s] || board[s]) {
            blocked = true;
            break;
          }
          f += stepF;
          r += stepR;
        }
        if (!blocked) return true;
      }
    }
  }
  return false;
}

export function isSquareAttacked(state: GameState, sq: number, by: Color): boolean {
  return isBoardAttacked(state.board, state.voids, state.size, sq, by);
}

export function isInCheck(state: GameState, color: Color): boolean {
  const k = findKing(state, color);
  if (k < 0) return false;
  return isSquareAttacked(state, k, other(color));
}

function warnRingSquares(state: GameState): Set<number> {
  const out = new Set<number>();
  if (!isShrinkMode(state.mode) || !state.shrink.warned) return out;
  const ring = state.shrink.ring;
  const size = state.size;
  for (let i = 0; i < size * size; i++) {
    const f = fileOf(i, size);
    const r = rankOf(i, size);
    if (Math.min(f, r, size - 1 - f, size - 1 - r) === ring) out.add(i);
  }
  return out;
}

export function warningSquares(state: GameState): number[] {
  return [...warnRingSquares(state)];
}

function leavesKingSafe(state: GameState, move: Move, color: Color): boolean {
  const size = state.size;
  const board = state.board.slice();
  const piece = board[move.from];
  if (!piece) return true;
  const capturedSq = move.ep ? move.to - (color === "w" ? 1 : -1) * size : -1;
  board[move.from] = null;
  board[move.to] = piece;
  if (capturedSq >= 0) board[capturedSq] = null;
  if (move.castle) {
    const ci = castleInfo(size, color);
    const rookFrom = idx(move.castle === "k" ? ci.rookK : ci.rookQ, ci.rank, size);
    const rookTo = idx(ci.kingFile + (move.castle === "k" ? 1 : -1), ci.rank, size);
    const rook = board[rookFrom];
    board[rookFrom] = null;
    board[rookTo] = rook;
  }
  const kingSq = piece.kind === "k" ? move.to : findKingOn(board, color);
  if (kingSq < 0) return true;
  return !isBoardAttacked(board, state.voids, size, kingSq, other(color));
}

function findKingOn(board: (Piece | null)[], color: Color): number {
  for (let i = 0; i < board.length; i++) {
    const p = board[i];
    if (p && p.color === color && p.kind === "k") return i;
  }
  return -1;
}

export function generateLegalMoves(state: GameState, color: Color = state.turn): Move[] {
  if (state.status.over) return [];
  const warns = warnRingSquares(state);
  const out: Move[] = [];
  for (let sq = 0; sq < state.board.length; sq++) {
    const p = state.board[sq];
    if (!p || p.color !== color) continue;
    for (const move of pseudoForSquare(state, sq, color)) {
      // A King may not END its turn on a warning square during the collapse round.
      if (p.kind === "k" && warns.has(move.to)) continue;
      if (!leavesKingSafe(state, move, color)) continue;
      out.push(move);
    }
  }
  return out;
}

export function legalMovesFrom(state: GameState, sq: number): Move[] {
  return generateLegalMoves(state, state.turn).filter((m) => m.from === sq);
}

function positionKey(state: GameState): string {
  let key = `${state.turn}|`;
  for (let i = 0; i < state.board.length; i++) {
    const p = state.board[i];
    if (state.voids[i]) {
      key += "x";
    } else if (!p) {
      key += ".";
    } else {
      const muts = p.muts.flat().sort().join("");
      key += `${p.color}${p.kind}${muts}`;
    }
    key += ",";
  }
  key += `|${state.castle.w.k ? "K" : ""}${state.castle.w.q ? "Q" : ""}${
    state.castle.b.k ? "k" : ""
  }${state.castle.b.q ? "q" : ""}`;
  return key;
}

export function insufficientMaterial(state: GameState): boolean {
  const pieces: Piece[] = [];
  for (const p of state.board) if (p) pieces.push(p);
  if (isMutantMode(state.mode) && pieces.some((p) => p.muts.length > 0)) return false;
  const nonKings = pieces.filter((p) => p.kind !== "k");
  if (nonKings.some((p) => p.kind === "p" || p.kind === "r" || p.kind === "q")) return false;
  if (nonKings.length <= 1) return true;
  if (nonKings.length === 2 && nonKings.every((p) => p.kind === "b")) {
    const colors = nonKings.map((p) => {
      const sq = state.board.indexOf(p);
      return (fileOf(sq, state.size) + rankOf(sq, state.size)) % 2;
    });
    if (colors[0] !== colors[1]) return false;
    return new Set(nonKings.map((p) => p.color)).size === 2;
  }
  return false;
}

function statusFor(state: GameState): GameStatus {
  const moves = generateLegalMoves(state, state.turn);
  const check = isInCheck(state, state.turn);
  if (moves.length === 0) {
    if (check) {
      return {
        over: true,
        type: "checkmate",
        winner: other(state.turn),
        reason: "checkmate",
      };
    }
    return { over: true, type: "stalemate", winner: null, reason: "stalemate" };
  }
  if (state.half >= 100) {
    return { over: true, type: "draw", winner: null, reason: "fifty" };
  }
  if (insufficientMaterial(state)) {
    return { over: true, type: "draw", winner: null, reason: "insufficient" };
  }
  if ((state.repetition[positionKey(state)] ?? 0) >= 3) {
    return { over: true, type: "draw", winner: null, reason: "repetition" };
  }
  return { over: false, type: "playing", winner: null, reason: null };
}

export interface MoveOptions {
  skipStatus?: boolean;
  skipRepetition?: boolean;
  noRecord?: boolean;
  sanBase?: string;
}

/** Applies a move without legality checks. Returns a new state. */
export function makeMove(state: GameState, move: Move, opts: MoveOptions = {}): GameState {
  const size = state.size;
  const next: GameState = {
    ...state,
    board: state.board.slice(),
    voids: state.voids.slice(),
    castle: { w: { ...state.castle.w }, b: { ...state.castle.b } },
    shrink: { ...state.shrink, last: [] },
    moves: state.moves,
    repetition: opts.skipRepetition ? state.repetition : { ...state.repetition },
    status: state.status,
    pending: undefined,
    events: {},
  };

  const piece = state.board[move.from];
  if (!piece) return state;
  const color = piece.color;
  const moving: Piece = { ...piece, muts: piece.muts.map((g) => [...g]) };

  let captured: Piece | null = null;
  let capturedSq = -1;
  if (move.ep) {
    capturedSq = move.to - (color === "w" ? 1 : -1) * size;
    captured = next.board[capturedSq];
    next.board[capturedSq] = null;
  } else {
    captured = next.board[move.to];
  }
  next.board[move.from] = null;
  next.board[move.to] = moving;

  if (move.castle) {
    const ci = castleInfo(size, color);
    const rookFrom = idx(move.castle === "k" ? ci.rookK : ci.rookQ, ci.rank, size);
    const rookTo = idx(ci.kingFile + (move.castle === "k" ? 1 : -1), ci.rank, size);
    const rook = next.board[rookFrom];
    next.board[rookFrom] = null;
    next.board[rookTo] = rook;
  }

  let promoted = false;
  if (move.promo && piece.kind === "p") {
    moving.kind = move.promo;
    moving.muts = [];
    promoted = true;
  }
  next.board[move.to] = moving;

  const record: MoveRecord = {
    move,
    san: "",
    color,
    captured: captured?.kind,
  };

  // Last-move squares are derived from the record in the UI.

  if (isMutantMode(state.mode) && captured && moving.kind !== "k" && !promoted) {
    const group = KIND_ATOMS[captured.kind];
    const owned = new Set<Atom>(atomsOf(moving));
    const fresh = group.filter((a) => !owned.has(a));
    if (fresh.length) {
      record.absorbed = fresh;
      if (moving.muts.length < 2) {
        moving.muts = [...moving.muts, fresh];
        next.events = { mutation: { square: move.to, atoms: fresh } };
      } else {
        record.offeredSwap = true;
        next.pending = {
          pieceId: moving.id,
          color,
          group: fresh,
          offeredAt: Date.now(),
        };
        next.events = { mutation: { square: move.to, atoms: fresh } };
      }
    }
  }

  // Castling rights.
  const ci = castleInfo(size, color);
  const kingHome = idx(ci.kingFile, ci.rank, size);
  if (piece.kind === "k" && move.from === kingHome) {
    next.castle[color].k = false;
    next.castle[color].q = false;
  }
  for (const side of ["k", "q"] as const) {
    const ownRookHome = idx(side === "k" ? ci.rookK : ci.rookQ, ci.rank, size);
    if (move.from === ownRookHome || move.to === ownRookHome) {
      next.castle[color][side] = false;
    }
    const foeCI = castleInfo(size, other(color));
    const foeRookHome = idx(side === "k" ? foeCI.rookK : foeCI.rookQ, foeCI.rank, size);
    if (move.to === foeRookHome) next.castle[other(color)][side] = false;
  }

  // En passant target.
  next.ep = null;
  if (piece.kind === "p" && !move.ep && Math.abs(rankOf(move.to, size) - rankOf(move.from, size)) === 2) {
    next.ep = (move.from + move.to) / 2;
  }

  const wasCapture = !!captured;
  next.half = piece.kind === "p" || wasCapture ? 0 : state.half + 1;
  next.turn = other(state.turn);

  if (color === "b") {
    next.pairs = state.pairs + 1;
    next.shrink = { ...next.shrink };
    if (isShrinkMode(state.mode)) {
      const maxRing = (size - 4) / 2;
      if (next.pairs % 4 === 3 && next.shrink.ring < maxRing) {
        next.shrink.warned = true;
      }
      if (next.pairs % 4 === 0 && next.shrink.warned && next.shrink.ring < maxRing) {
        const ring = next.shrink.ring;
        const destroyed: string[] = [];
        const collapse: number[] = [];
        for (let i = 0; i < size * size; i++) {
          const f = fileOf(i, size);
          const r = rankOf(i, size);
          if (Math.min(f, r, size - 1 - f, size - 1 - r) !== ring) continue;
          collapse.push(i);
          const victim = next.board[i];
          if (victim && victim.kind !== "k") {
            destroyed.push(victim.id);
            next.board[i] = null;
          }
          if (victim?.kind === "k") {
            // Safety net: Kings are never destroyed. Pull the King to the
            // nearest safe square if it was caught on the ring. A friendly
            // piece on that square is lost in the collapse.
            const safe = nearestSafeSquare(next, i, ring, victim.color);
            if (safe >= 0) {
              const occupant = next.board[safe];
              if (occupant) destroyed.push(occupant.id);
              next.board[safe] = victim;
              next.board[i] = null;
              next.voids[i] = true;
            }
          } else {
            next.voids[i] = true;
          }
        }
        next.shrink.last = collapse;
        next.shrink.warned = false;
        next.shrink.ring = ring + 1;
        record.collapsed = collapse.length;
        record.destroyed = destroyed;
        next.events = { ...next.events, collapse };
      }
    }
  }

  if (!opts.skipStatus) {
    next.status = statusFor(next);
  } else {
    next.status = { over: false, type: "playing", winner: null, reason: null };
  }
  if (!opts.skipRepetition) {
    const key = positionKey(next);
    next.repetition[key] = (next.repetition[key] ?? 0) + 1;
  }

  const check = !opts.skipStatus ? isInCheck(next, next.turn) : false;
  record.check = check;
  record.mate = next.status.type === "checkmate";
  let suffix = "";
  if (check) suffix = "+";
  if (next.status.type === "checkmate") suffix = "#";

  const sanBase = opts.sanBase ?? sanBaseFor(state, move, color);
  record.san = sanBase + suffix;

  if (!opts.noRecord) next.moves = [...state.moves, record];
  return next;
}

function nearestSafeSquare(state: GameState, from: number, ring: number, color: Color): number {
  const size = state.size;
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < state.board.length; i++) {
    if (state.voids[i]) continue;
    const occupant = state.board[i];
    if (occupant && occupant.color !== color) continue;
    const f = fileOf(i, size);
    const r = rankOf(i, size);
    if (Math.min(f, r, size - 1 - f, size - 1 - r) <= ring) continue;
    const dist = Math.abs(f - fileOf(from, size)) + Math.abs(r - rankOf(from, size));
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

function sanBaseFor(state: GameState, move: Move, color: Color): string {
  const size = state.size;
  const piece = state.board[move.from];
  if (!piece) return "";
  if (move.castle) return move.castle === "k" ? "O-O" : "O-O-O";
  const target = state.board[move.to];
  const isCapture = !!target || !!move.ep;
  let san = "";
  const letter = piece.kind === "p" ? "" : piece.kind.toUpperCase();
  if (piece.kind === "p") {
    if (isCapture) san += FILES[fileOf(move.from, size)];
  } else {
    san += letter;
    const rivals = generateLegalMoves(state, color).filter(
      (m) =>
        m.to === move.to &&
        m.from !== move.from &&
        state.board[m.from]?.kind === piece.kind &&
        state.board[m.from]?.color === color,
    );
    if (rivals.length) {
      const sameFile = rivals.some((m) => fileOf(m.from, size) === fileOf(move.from, size));
      san += sameFile ? `${rankOf(move.from, size) + 1}` : FILES[fileOf(move.from, size)];
    }
  }
  if (isCapture) san += "x";
  san += squareName(move.to, size);
  if (move.promo) san += `=${move.promo.toUpperCase()}`;
  return san;
}

/** Validated move application used by UI and server. */
export function applyLegalMove(
  state: GameState,
  move: Move,
): { state: GameState; record: MoveRecord } | null {
  const legal = generateLegalMoves(state, state.turn);
  const found = legal.find(
    (m) =>
      m.from === move.from &&
      m.to === move.to &&
      (m.promo ?? "") === (move.promo ?? ""),
  );
  if (!found) return null;
  const sanBase = sanBaseFor(state, found, state.turn);
  const next = makeMove(state, found, { sanBase });
  return { state: next, record: next.moves[next.moves.length - 1] };
}

export function resolveMutation(
  state: GameState,
  choice: "keep" | "replace",
): GameState {
  if (!state.pending) return state;
  const next: GameState = {
    ...state,
    board: state.board.slice(),
    moves: state.moves,
    pending: undefined,
    status: state.status,
  };
  if (choice === "replace") {
    const sq = next.board.findIndex((p) => p?.id === state.pending!.pieceId);
    if (sq >= 0) {
      const p = next.board[sq]!;
      const groups = p.muts.map((g) => [...g]);
      if (groups.length >= 2) groups.shift();
      groups.push([...state.pending.group]);
      next.board[sq] = { ...p, muts: groups };
    }
  }
  if (!next.status.over) next.status = statusFor(next);
  return next;
}

export function resignState(state: GameState, color: Color): GameState {
  return {
    ...state,
    status: { over: true, type: "resign", winner: other(color), reason: "resign" },
  };
}

export function timeoutState(state: GameState, color: Color): GameState {
  return {
    ...state,
    status: { over: true, type: "timeout", winner: other(color), reason: "timeout" },
  };
}

export function drawState(state: GameState, reason: GameStatus["reason"] = "agreement"): GameState {
  return { ...state, status: { over: true, type: "draw", winner: null, reason } };
}

export function materialScore(state: GameState, color: Color): number {
  let score = 0;
  for (const p of state.board) {
    if (!p || p.color !== color || p.kind === "k") continue;
    score += PIECE_VALUE[p.kind];
    for (const g of p.muts) for (const a of g) score += a === "P" ? 20 : 90;
  }
  return score;
}

export function moveEquals(a: Move, b: Move): boolean {
  return a.from === b.from && a.to === b.to && (a.promo ?? "") === (b.promo ?? "");
}

export function stateFromFENish(setup: {
  mode: Mode;
  turn: Color;
  pieces: { sq: string; color: Color; kind: PieceKind; muts?: Atom[][] }[];
  voids?: string[];
  castle?: { w: { k: boolean; q: boolean }; b: { k: boolean; q: boolean } };
  ep?: string | null;
  half?: number;
  pairs?: number;
  shrinkRing?: number;
  warned?: boolean;
}): GameState {
  const state = emptyState(setup.mode, setup.turn);
  const size = state.size;
  for (const p of setup.pieces) {
    const sq = parseSquare(p.sq, size);
    if (sq >= 0) addPiece(state, sq, p.color, p.kind, p.muts ?? []);
  }
  for (const v of setup.voids ?? []) {
    const sq = parseSquare(v, size);
    if (sq >= 0) state.voids[sq] = true;
  }
  if (setup.castle) state.castle = setup.castle;
  if (setup.ep) state.ep = parseSquare(setup.ep, size);
  state.half = setup.half ?? 0;
  state.pairs = setup.pairs ?? 0;
  state.shrink.ring = setup.shrinkRing ?? 0;
  state.shrink.warned = setup.warned ?? false;
  state.repetition = { [positionKey(state)]: 1 };
  return state;
}

export function evaluateStatus(state: GameState): GameStatus {
  return statusFor(state);
}

export function withFreshStatus(state: GameState): GameState {
  return { ...state, status: statusFor(state) };
}

export { positionKey };
