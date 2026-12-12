import { applyLegalMove, createState, resolveMutation } from "@/lib/engine/engine";
import { Color, GameState, Mode } from "@/lib/engine/types";

export interface MutationChoice {
  /** Number of moves in the game when the choice was made. */
  after: number;
  choice: "keep" | "replace";
}

const MAX_PLIES = 600;

function sameBoard(a: GameState, b: GameState): boolean {
  if (a.mode !== b.mode || a.size !== b.size || a.turn !== b.turn) return false;
  if (a.board.length !== b.board.length) return false;
  for (let i = 0; i < a.board.length; i++) {
    const x = a.board[i];
    const y = b.board[i];
    if (!x || !y) {
      if (x !== y) return false;
      continue;
    }
    if (x.id !== y.id || x.color !== y.color || x.kind !== y.kind) return false;
    if (JSON.stringify(x.muts) !== JSON.stringify(y.muts)) return false;
  }
  return (
    JSON.stringify(a.voids) === JSON.stringify(b.voids) &&
    JSON.stringify(a.castle) === JSON.stringify(b.castle) &&
    a.ep === b.ep &&
    a.half === b.half &&
    a.pairs === b.pairs &&
    JSON.stringify(a.shrink) === JSON.stringify(b.shrink)
  );
}

function sameStatus(a: GameState["status"], b: GameState["status"]): boolean {
  return a.over === b.over && a.type === b.type && a.winner === b.winner && a.reason === b.reason;
}

/**
 * Replays a finished bot game from the start position. The client may not
 * choose the result: the board decides it. A resignation or a flag fall is
 * accepted only when it is consistent with the final position.
 */
export function verifyBotGame({
  mode,
  claimed,
  botColor,
  mutations,
}: {
  mode: Mode;
  claimed: GameState;
  botColor: Color;
  mutations: MutationChoice[];
}): { state: GameState } | { error: string } {
  if (claimed.mode !== mode) return { error: "The game mode does not match." };
  if (!Array.isArray(claimed.moves) || claimed.moves.length > MAX_PLIES) {
    return { error: "The game is too long." };
  }
  if (!claimed.status || claimed.status.over !== true) {
    return { error: "The game is not over." };
  }

  const choices = new Map<number, "keep" | "replace">();
  for (const item of Array.isArray(mutations) ? mutations : []) {
    if (!item || (item.choice !== "keep" && item.choice !== "replace")) continue;
    if (!Number.isInteger(item.after) || item.after < 1) continue;
    choices.set(item.after, item.choice);
  }

  let state = createState(mode);
  for (const record of claimed.moves) {
    const move = record?.move;
    if (
      !move ||
      !Number.isInteger(move.from) ||
      !Number.isInteger(move.to) ||
      move.from < 0 ||
      move.to < 0
    ) {
      return { error: "A move is corrupt." };
    }
    const applied = applyLegalMove(state, move);
    if (!applied) return { error: "An illegal move was played." };
    state = applied.state;
    if (state.pending) {
      const fallback = state.pending.color === botColor || state.status.over ? "keep" : undefined;
      const choice = choices.get(state.moves.length) ?? fallback;
      if (!choice) return { error: "A mutation choice is missing." };
      state = resolveMutation(state, choice);
    }
  }
  if (state.pending) {
    const fallback = state.pending.color === botColor || state.status.over ? "keep" : undefined;
    const choice = choices.get(state.moves.length) ?? fallback;
    if (!choice) return { error: "A mutation choice is missing." };
    state = resolveMutation(state, choice);
  }

  if (!sameBoard(state, claimed)) {
    return { error: "The final board does not match the moves." };
  }

  if (state.status.over) {
    if (!sameStatus(state.status, claimed.status)) {
      return { error: "The result does not match the board." };
    }
    return { state };
  }

  // The board is not final, so the game ended by resignation, a flag fall or
  // an agreement. Each one must at least fit the position and the rules.
  const reason = claimed.status.reason;
  const winner = claimed.status.winner;
  if (reason === "resign" || reason === "abandon") {
    if (!winner) return { error: "The result needs a winner." };
  } else if (reason === "timeout") {
    if (!winner || winner === state.turn) {
      return { error: "The flag fall does not match the side to move." };
    }
  } else if (reason === "agreement") {
    if (winner !== null) return { error: "A draw needs no winner." };
  } else {
    return { error: "Unknown result." };
  }

  return { state: { ...state, status: claimed.status } };
}
