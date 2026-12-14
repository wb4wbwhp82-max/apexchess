import { searchRoot } from "./ai";
import { botById, BotProfile } from "./bots";
import { applyLegalMove } from "../engine/engine";
import { GameState, Move } from "../engine/types";

type ReviewRequest = {
  id: number;
  type: "review";
  state: GameState;
  played: Move;
  timeMs?: number;
};

type ReviewReply = {
  id: number;
  bestMove: Move | null;
  bestSan: string;
  playedSan: string;
  loss: number;
  score: number;
  error?: string;
};

/**
 * A neutral opponent for review. It has no randomness and no deliberate
 * mistakes, so the same position gives the same answer every time.
 */
const base = botById("carl");
const REVIEW_BOT: BotProfile = {
  ...base,
  id: "review",
  name: "Review",
  image: "",
  persona: "",
  elo: 0,
  title: "",
  blurb: "",
  depth: 2,
  timeMs: 350,
  randomness: 0,
  blunder: 0,
  captureBias: 0,
  centerBias: 0.5,
  hazardBias: 0.5,
  synergyBias: 40,
};

function sameMove(a: Move, b: Move): boolean {
  return (
    a.from === b.from &&
    a.to === b.to &&
    (a.promo ?? "") === (b.promo ?? "")
  );
}

function sanFor(state: GameState, move: Move): string {
  const applied = applyLegalMove(state, move);
  return applied?.record.san ?? "";
}

function reply(payload: ReviewReply) {
  (self as unknown as Worker).postMessage(payload);
}

self.onmessage = (event: MessageEvent<ReviewRequest>) => {
  const msg = event.data;
  if (!msg || msg.type !== "review") return;

  if (msg.state.status.over) {
    reply({
      id: msg.id,
      bestMove: null,
      bestSan: "",
      playedSan: "",
      loss: 0,
      score: 0,
      error: "The game was already over.",
    });
    return;
  }

  try {
    const budget = Math.max(120, Math.min(900, msg.timeMs ?? 350));
    const ranked = searchRoot(msg.state, REVIEW_BOT, budget);
    if (!ranked.length) {
      reply({
        id: msg.id,
        bestMove: null,
        bestSan: "",
        playedSan: "",
        loss: 0,
        score: 0,
        error: "No legal moves in this position.",
      });
      return;
    }

    const best = ranked[0];
    const played = ranked.find((item) => sameMove(item.move, msg.played)) ?? null;
    const bestSan = sanFor(msg.state, best.move);
    const playedSan = sanFor(msg.state, msg.played);
    const loss = played ? Math.max(0, best.score - played.score) : 0;

    reply({
      id: msg.id,
      bestMove: best.move,
      bestSan,
      playedSan,
      loss,
      score: best.score,
    });
  } catch (err) {
    reply({
      id: msg.id,
      bestMove: null,
      bestSan: "",
      playedSan: "",
      loss: 0,
      score: 0,
      error: err instanceof Error ? err.message : "The review failed.",
    });
  }
};
