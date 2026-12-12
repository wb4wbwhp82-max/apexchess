"use client";

import { useEffect, useState } from "react";

export interface QuestState {
  day: string;
  play: boolean;
  win: boolean;
  puzzle: boolean;
  bot: boolean;
}

export const QUEST_EVENT = "apex:quests";

function dayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function blank(day = dayKey()): QuestState {
  return { day, play: false, win: false, puzzle: false, bot: false };
}

export function readQuests(): QuestState {
  if (typeof window === "undefined") return blank();
  try {
    const raw = window.localStorage.getItem("apex.quests.v1");
    if (!raw) return blank();
    const parsed = JSON.parse(raw) as Partial<QuestState>;
    if (parsed.day !== dayKey()) return blank();
    return { ...blank(), ...parsed };
  } catch {
    return blank();
  }
}

export function recordQuest(patch: Partial<Omit<QuestState, "day">>) {
  if (typeof window === "undefined") return;
  const current = readQuests();
  const next: QuestState = { ...current, ...patch };
  if (
    next.play === current.play &&
    next.win === current.win &&
    next.puzzle === current.puzzle &&
    next.bot === current.bot
  ) {
    return;
  }
  try {
    window.localStorage.setItem("apex.quests.v1", JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(QUEST_EVENT));
  } catch {
    // ignore storage failures
  }
}

export function useQuests(): QuestState {
  const [quests, setQuests] = useState<QuestState>(() => blank());
  useEffect(() => {
    const sync = () => setQuests(readQuests());
    sync();
    window.addEventListener(QUEST_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(QUEST_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return quests;
}

export function questsDone(q: QuestState): number {
  return [q.play, q.win, q.puzzle].filter(Boolean).length;
}
