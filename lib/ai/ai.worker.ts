import { chooseMove } from "../ai/ai";
import { botById } from "../ai/bots";
import { GameState } from "../engine/types";

type SearchRequest = {
  id: number;
  type: "search";
  state: GameState;
  botId: string;
  timeMs?: number;
};

self.onmessage = (event: MessageEvent<SearchRequest>) => {
  const msg = event.data;
  if (!msg || msg.type !== "search") return;
  try {
    const bot = botById(msg.botId);
    const move = chooseMove(msg.state, bot, msg.timeMs);
    (self as unknown as Worker).postMessage({ id: msg.id, move });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id: msg.id, move: null, error: String(err) });
  }
};
