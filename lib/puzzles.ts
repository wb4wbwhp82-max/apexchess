import data from "./puzzles-data.json";
import { stateFromFENish } from "./engine/engine";
import { Atom, Color, GameState, Mode, Move, PieceKind } from "./engine/types";

export interface PuzzleMove {
  from: string;
  to: string;
  promo?: PieceKind;
}

export interface Puzzle {
  id: number;
  mode: Mode;
  name: string;
  subtitle: string;
  pieces: { sq: string; color: Color; kind: PieceKind; muts: Atom[][] }[];
  voids: string[];
  key: PuzzleMove;
  defense: PuzzleMove;
  mate: PuzzleMove;
  hint: string;
  shareTag: string;
}

export const PUZZLES: Puzzle[] = data as unknown as Puzzle[];

const EPOCH = Date.UTC(2026, 0, 1);

export function puzzleNumberForDate(date = new Date()): number {
  const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.max(1, Math.floor((day - EPOCH) / 86_400_000) + 1);
}

export function puzzleNumberForToday(): number {
  return puzzleNumberForDate();
}

export function puzzleForNumber(n: number): Puzzle {
  if (PUZZLES.length === 0) throw new Error("No puzzles configured");
  return PUZZLES[((n - 1) % PUZZLES.length + PUZZLES.length) % PUZZLES.length];
}

export function dailyPuzzle(): Puzzle {
  return puzzleForNumber(puzzleNumberForToday());
}

export function buildPuzzleState(puzzle: Puzzle): GameState {
  const state = stateFromFENish({
    mode: puzzle.mode,
    turn: "w",
    pieces: puzzle.pieces,
    voids: puzzle.voids,
  });
  state.castle = { w: { k: false, q: false }, b: { k: false, q: false } };
  return state;
}

export function puzzleMove(p: PuzzleMove, size: number): Move {
  const files = "abcdefghij";
  const from = (parseInt(p.from.slice(1), 10) - 1) * size + files.indexOf(p.from[0]);
  const to = (parseInt(p.to.slice(1), 10) - 1) * size + files.indexOf(p.to[0]);
  return { from, to, promo: p.promo };
}
