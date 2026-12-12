import { applyLegalMove, createState, resolveMutation } from "@/lib/engine/engine";
import { GameState } from "@/lib/engine/types";
import { GameView } from "./types";

/**
 * Rebuild board positions from a stored move list. Exact for standard and
 * shrink games; mutation choices are not stored, so mutant games keep only
 * the final position.
 */
export function replayFrames(game: GameView): GameState[] {
  if (game.mode === "mutate" || game.mode === "royale") return [game.state];
  let state = createState(game.mode);
  const frames: GameState[] = [state];
  for (const record of game.state.moves) {
    const applied = applyLegalMove(state, record.move);
    if (!applied) return [game.state];
    state = applied.state;
    if (state.pending) state = resolveMutation(state, "keep");
    frames.push(state);
  }
  if (frames.length !== game.state.moves.length + 1) return [game.state];
  return frames;
}
