import { RivalryResult } from "./chatter";

const KEY = "apex.bot.rivalry.v1";

type Memory = Record<string, { result: RivalryResult; at: number }>;

function readAll(): Memory {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Memory) : {};
  } catch {
    return {};
  }
}

/** The result of the last finished game against this bot, from the player's side. */
export function readRivalry(botId: string): RivalryResult | null {
  const entry = readAll()[botId];
  return entry?.result ?? null;
}

export function recordRivalry(botId: string, result: RivalryResult): void {
  if (typeof window === "undefined") return;
  try {
    const all = readAll();
    all[botId] = { result, at: Date.now() };
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // A full or blocked storage must not stop the game.
  }
}
