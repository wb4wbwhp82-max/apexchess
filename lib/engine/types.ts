export type Color = "w" | "b";
export type PieceKind = "p" | "n" | "b" | "r" | "q" | "k";
/** Movement atoms: Pawn, kNight, Bishop, Rook. Kings never absorb. */
export type Atom = "P" | "N" | "B" | "R";
export type Mode = "standard" | "mutate" | "shrink" | "royale";
/** Rated clock groups. Unlimited games have no rating. */
export type RatingCategory = "bullet" | "blitz" | "rapid";

export interface Piece {
  id: string;
  color: Color;
  kind: PieceKind;
  /** Absorbed movement groups, oldest first. Maximum 2 groups. */
  muts: Atom[][];
}

export interface Move {
  from: number;
  to: number;
  promo?: PieceKind;
  ep?: boolean;
  castle?: "k" | "q";
}

export type WinReason =
  | "checkmate"
  | "resign"
  | "timeout"
  | "disconnect"
  | "abandon"
  | "agreement"
  | "insufficient"
  | "stalemate"
  | "fifty"
  | "repetition";

export interface GameStatus {
  over: boolean;
  type: "playing" | "checkmate" | "stalemate" | "draw" | "timeout" | "resign" | "disconnect" | "abandon";
  winner: Color | null;
  reason: WinReason | null;
}

export interface PendingMutation {
  pieceId: string;
  color: Color;
  group: Atom[];
  offeredAt?: number;
}

export interface MoveRecord {
  move: Move;
  san: string;
  color: Color;
  /** Base kind of the captured piece, for UI badges. */
  captured?: PieceKind;
  /** Movement group the capturing piece absorbed. */
  absorbed?: Atom[];
  /** True when the absorbing piece already had two mutation groups. */
  offeredSwap?: boolean;
  check?: boolean;
  mate?: boolean;
  /** Number of ring squares destroyed by this move (shrink modes). */
  collapsed?: number;
  /** Piece ids destroyed by the collapse. */
  destroyed?: string[];
}

export interface GameState {
  mode: Mode;
  size: number;
  board: (Piece | null)[];
  voids: boolean[];
  turn: Color;
  castle: Record<Color, { k: boolean; q: boolean }>;
  ep: number | null;
  half: number;
  /** Completed full move pairs. */
  pairs: number;
  shrink: {
    /** Index of the next ring to collapse (0 = outer ring). */
    ring: number;
    warned: boolean;
    last: number[];
  };
  moves: MoveRecord[];
  repetition: Record<string, number>;
  status: GameStatus;
  pending?: PendingMutation;
  /** Filled on the move that caused it, for UI effects. */
  events?: {
    mutation?: { square: number; atoms: Atom[] };
    collapse?: number[];
    check?: boolean;
  };
}

export const ATOM_LABEL: Record<Atom, string> = {
  P: "Pawn",
  N: "Knight",
  B: "Bishop",
  R: "Rook",
};

export const KIND_LABEL: Record<PieceKind, string> = {
  p: "Pawn",
  n: "Knight",
  b: "Bishop",
  r: "Rook",
  q: "Queen",
  k: "King",
};

export const KIND_ATOMS: Record<PieceKind, Atom[]> = {
  p: ["P"],
  n: ["N"],
  b: ["B"],
  r: ["R"],
  q: ["B", "R"],
  k: [],
};

export const PIECE_VALUE: Record<PieceKind, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

export function isMutantMode(mode: Mode): boolean {
  return mode === "mutate" || mode === "royale";
}

export function isShrinkMode(mode: Mode): boolean {
  return mode === "shrink" || mode === "royale";
}
