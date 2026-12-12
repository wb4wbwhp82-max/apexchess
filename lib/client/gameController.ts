import { GameState, Move } from "../engine/types";
import { GameView, EloChange } from "./types";

export interface GameController {
  game: GameView;
  frames: GameState[];
  loading: boolean;
  error: string | null;
  thinking: boolean;
  busy: boolean;
  notice: string | null;
  eloOutcome: EloChange | null;
  playMove: (move: Move) => void;
  chooseMutation: (choice: "keep" | "replace") => void;
  resign: () => void;
  offerDraw: () => void;
  acceptDraw: () => void;
  declineDraw: () => void;
  rematch?: () => void;
  clearNotice?: () => void;
  /** Bot games can undo your last move and the reply. */
  takeback?: () => void;
  takebacksLeft?: number;
  /** Quick reactions during a game. */
  sendEmote?: (id: string) => void;
  /** Server game id for saved replay links. */
  replayId?: string | null;
  /** Local games send the result after the game ends. The panel shows its progress. */
  saveState?: "idle" | "saving" | "saved" | "failed";
  retrySave?: () => void;
  /** A suggested move. Only practice games offer this. */
  hint?: () => Promise<Move | null>;
}
