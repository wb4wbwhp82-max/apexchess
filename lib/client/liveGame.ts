import { GameState } from "../engine/types";

/** Saved state for a bot game that is still in progress. */
export const BOT_LIVE_KEY = "apex.live.bot.v1";

export interface BotLiveData {
  state: GameState;
  clocks: { w: number; b: number };
  lastAt: number;
  frames: GameState[];
}

export interface BotLiveSnapshot {
  key: string;
  url: string;
  data: BotLiveData;
  takebacksLeft: number;
  savedAt: number;
}

export function botLiveKey(
  botId: string,
  mode: string,
  tcId: string,
  color: "w" | "b",
): string {
  return `${botId}|${mode}|${tcId}|${color}`;
}

export function botLiveUrl(
  botId: string,
  mode: string,
  tcId: string,
  color: "w" | "b",
): string {
  const query = new URLSearchParams({ mode, tc: tcId, color });
  return `/bot/${botId}?${query.toString()}`;
}

/** Read the saved bot game. A broken or finished snapshot returns null. */
export function readBotLive(): BotLiveSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BOT_LIVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BotLiveSnapshot>;
    if (!parsed.key || !parsed.url || !parsed.data?.state || parsed.data.state.status.over) {
      return null;
    }
    if (!parsed.data.clocks || !Array.isArray(parsed.data.frames)) return null;
    return {
      key: parsed.key,
      url: parsed.url,
      data: parsed.data as BotLiveData,
      takebacksLeft: Number(parsed.takebacksLeft ?? 3),
      savedAt: Number(parsed.savedAt ?? Date.now()),
    };
  } catch {
    return null;
  }
}

export function writeBotLive(snapshot: BotLiveSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BOT_LIVE_KEY, JSON.stringify(snapshot));
  } catch {
    // A full or blocked storage must not stop the game.
  }
}

export function clearBotLive(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(BOT_LIVE_KEY);
  } catch {
    // ignore
  }
}
