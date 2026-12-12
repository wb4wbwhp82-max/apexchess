import { stateFromFENish } from "./engine/engine";
import { Color, GameState, PieceKind } from "./engine/types";

export interface EndgamePiece {
  sq: string;
  color: Color;
  kind: PieceKind;
}

export interface EndgameTask {
  prompt: string;
  from?: string;
  to?: string;
  /** The promotion piece the player must choose. */
  promo?: PieceKind;
  /** The task is complete when the move gives checkmate. */
  mate?: boolean;
  success: string;
  fail: string;
}

export interface EndgameDrill {
  id: string;
  title: string;
  kicker: string;
  body: string;
  tip: string;
  task: EndgameTask;
  build: () => GameState;
}

function board(pieces: EndgamePiece[]): GameState {
  const state = stateFromFENish({ mode: "standard", turn: "w", pieces });
  state.castle = { w: { k: false, q: false }, b: { k: false, q: false } };
  return state;
}

export const ENDGAMES: EndgameDrill[] = [
  {
    id: "queen-mate",
    title: "Queen mate",
    kicker: "Mate",
    body: "Your queen is close to the black king. Your own king protects her. Find the mate in one.",
    tip: "The queen on g7 is protected by your king on f6. The black king has no escape.",
    build: () =>
      board([
        { sq: "f6", color: "w", kind: "k" },
        { sq: "g6", color: "w", kind: "q" },
        { sq: "h8", color: "b", kind: "k" },
      ]),
    task: {
      mate: true,
      prompt: "Find checkmate in one with your queen.",
      success: "Qg7 is mate. The queen is protected, and the black king cannot escape.",
      fail: "That is not mate. Find the queen move that covers every escape square.",
    },
  },
  {
    id: "rook-cutoff",
    title: "Cut off the king",
    kicker: "Technique",
    body: "A rook on the 7th rank takes away a whole row. The enemy king cannot come down.",
    tip: "Put the rook on a7. It covers the 7th rank from a7 to h7.",
    build: () =>
      board([
        { sq: "e5", color: "w", kind: "k" },
        { sq: "a1", color: "w", kind: "r" },
        { sq: "h8", color: "b", kind: "k" },
      ]),
    task: {
      from: "a1",
      to: "a7",
      prompt: "Move your rook from a1 to a7.",
      success: "Correct. The rook cuts off the 7th rank. The black king cannot come down.",
      fail: "Move the rook straight up to a7.",
    },
  },
  {
    id: "promotion",
    title: "Promote the pawn",
    kicker: "Pawn",
    body: "A pawn that reaches the last rank becomes a queen. The new queen is very strong.",
    tip: "Move the pawn to e8. When the board asks, choose the queen.",
    build: () =>
      board([
        { sq: "e6", color: "w", kind: "k" },
        { sq: "e7", color: "w", kind: "p" },
        { sq: "a8", color: "b", kind: "k" },
      ]),
    task: {
      from: "e7",
      to: "e8",
      promo: "q",
      prompt: "Move your pawn to e8. Choose a queen.",
      success: "Correct. Your pawn is now a queen.",
      fail: "Push the pawn to e8. When the board asks, choose the queen.",
    },
  },
  {
    id: "back-rank",
    title: "Back-rank mate",
    kicker: "Mate",
    body: "The black king is trapped behind its own pawns. Your rook can finish the game.",
    tip: "The rook on e1 can go to e8. The pawns on f7, g7 and h7 block the king.",
    build: () =>
      board([
        { sq: "a1", color: "w", kind: "k" },
        { sq: "e1", color: "w", kind: "r" },
        { sq: "g8", color: "b", kind: "k" },
        { sq: "f7", color: "b", kind: "p" },
        { sq: "g7", color: "b", kind: "p" },
        { sq: "h7", color: "b", kind: "p" },
      ]),
    task: {
      mate: true,
      prompt: "Find checkmate in one with your rook.",
      success: "Re8 is mate. The pawns block the king, and the rook covers the back rank.",
      fail: "That is not mate. Use the rook on the e-file.",
    },
  },
];
