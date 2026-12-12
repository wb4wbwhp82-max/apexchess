import { addPiece, applyLegalMove, createState, emptyState } from "../engine/engine";
import { GameState, Mode } from "../engine/types";

export interface DemoFrame {
  state: GameState;
  caption: string;
}

/** Plays the moves in order and keeps every board. A broken move stops the clip. */
function chain(start: GameState, moves: [number, number][]): GameState[] {
  const states = [start];
  let current = start;
  for (const [from, to] of moves) {
    const applied = applyLegalMove(current, { from, to });
    if (!applied) break;
    current = applied.state;
    states.push(current);
  }
  return states;
}

function framesFor(states: GameState[], lines: [number, string][]): DemoFrame[] {
  const out: DemoFrame[] = [];
  for (const [index, caption] of lines) {
    const state = states[index];
    if (state) out.push({ state, caption });
  }
  return out;
}

/**
 * Short, legal board clips for the Modes page. Each one uses the real engine,
 * so the moves always match the rules of that mode.
 */
export function buildModeDemo(mode: Mode): DemoFrame[] {
  if (mode === "standard") {
    // e4, e5, Nf3
    const states = chain(createState("standard"), [
      [12, 28],
      [52, 36],
      [6, 21],
    ]);
    return framesFor(states, [
      [0, "Classic chess. No extra rules. You know this one."],
      [1, "White starts in the centre with e4."],
      [2, "Black answers with e5."],
      [3, "The knights come out. A normal game."],
    ]);
  }

  if (mode === "mutate") {
    // A pawn takes a knight, then uses the copied knight move.
    const start = emptyState("mutate");
    addPiece(start, 4, "w", "k"); // e1
    addPiece(start, 60, "b", "k"); // e8
    addPiece(start, 28, "w", "p"); // e4
    addPiece(start, 35, "b", "n"); // d5
    addPiece(start, 48, "b", "p"); // a7
    const states = chain(start, [
      [28, 35], // exd5
      [48, 40], // a6
      [35, 45], // Nf6+
    ]);
    return framesFor(states, [
      [0, "Mutate Chess. A capture copies the move of the piece you take."],
      [1, "The pawn takes the knight on d5."],
      [2, "Black moves a pawn. Look at the badges on your pawn."],
      [3, "It jumps like a knight and gives check. Two copies per piece."],
    ]);
  }

  if (mode === "shrink") {
    // Four rounds of king moves. The edge falls after the last one.
    const start = emptyState("shrink");
    addPiece(start, 24, "w", "k"); // e3
    addPiece(start, 74, "b", "k"); // e8
    addPiece(start, 0, "w", "p"); // a1
    addPiece(start, 9, "w", "p"); // j1
    addPiece(start, 90, "b", "p"); // a10
    addPiece(start, 99, "b", "p"); // j10
    const states = chain(start, [
      [24, 23],
      [74, 73],
      [23, 24],
      [73, 74],
      [24, 23],
      [74, 73],
      [23, 24],
      [73, 74],
    ]);
    return framesFor(states, [
      [0, "Shrink-Zone starts on a 10 × 10 board with 20 pieces per side."],
      [6, "The red edge is the next ring to fall."],
      [8, "The ring is gone, and so are the pawns on it."],
    ]);
  }

  // Mutant Royale: copy a move on the big board.
  const start = emptyState("royale");
  addPiece(start, 4, "w", "k"); // e1
  addPiece(start, 94, "b", "k"); // e10
  addPiece(start, 44, "w", "p"); // e5
  addPiece(start, 55, "b", "n"); // f6
  const states = chain(start, [
    [44, 55], // exf6
    [94, 93], // Kd10
    [55, 67], // Nh7
  ]);
  return framesFor(states, [
    [0, "Mutant Royale uses both rules at the same time."],
    [1, "The pawn takes the knight and learns its move."],
    [2, "Black moves. The board is still 10 × 10."],
    [3, "The pawn jumps like a knight. After four rounds, the edge falls."],
  ]);
}
