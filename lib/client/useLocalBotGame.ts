"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyLegalMove,
  createState,
  drawState,
  materialScore,
  resolveMutation,
  resignState,
  timeoutState,
} from "../engine/engine";
import { GameState, Mode, Move, isMutantMode } from "../engine/types";
import { BOTS, TimeControl, botById, timeControlById } from "../ai/bots";
import { api } from "./api";
import { EloChange, GameView } from "./types";
import { GameController } from "./gameController";
import { useAiWorker } from "./useAiWorker";
import { playSound } from "./sound";
import { recordQuest } from "./quests";
import { recordRivalry } from "./rivalry";
import {
  BotLiveData,
  botLiveKey,
  botLiveUrl,
  clearBotLive,
  readBotLive,
  writeBotLive,
} from "./liveGame";

type LocalData = BotLiveData;

export function useLocalBotGame({
  botId,
  mode,
  tcId,
  playerColor,
  playerName,
  playerCountry,
  playerRating,
  playerAvatar,
}: {
  botId: string;
  mode: Mode;
  tcId: string;
  playerColor: "w" | "b";
  playerName: string;
  playerCountry: string;
  playerRating: number;
  playerAvatar?: string | null;
}): GameController {
  const bot = useMemo(() => botById(botId), [botId]);
  const tc: TimeControl = useMemo(() => timeControlById(tcId), [tcId]);
  const botColor = playerColor === "w" ? "b" : "w";
  const botCountry = LOCAL_BOT_COUNTRIES[bot.id] ?? "US";
  const choose = useAiWorker();

  const makeInitial = useCallback((): LocalData => {
    const ms = tc.initial * 1000;
    const state = createState(mode);
    return { state, clocks: { w: ms, b: ms }, lastAt: Date.now(), frames: [state] };
  }, [mode, tc.initial]);

  const [data, setData] = useState<LocalData>(makeInitial);
  const dataRef = useRef(data);
  dataRef.current = data;

  const [thinking, setThinking] = useState(false);
  const [elo, setElo] = useState<EloChange | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resultReason, setResultReason] = useState<string | null>(null);
  const reportedRef = useRef(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const resultIdRef = useRef<string | null>(null);
  const mutationChoicesRef = useRef<{ after: number; choice: "keep" | "replace" }[]>([]);
  const [sessionKey, setSessionKey] = useState(0);
  const sessionRef = useRef(0);
  sessionRef.current = sessionKey;
  const [noticeClear, setNoticeClear] = useState<number | null>(null);
  const [emote, setEmote] = useState<{ color: "w" | "b"; id: string; at: number } | null>(null);
  const [takebacksLeft, setTakebacksLeft] = useState(3);
  const [replayId, setReplayId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const botEmoteTimer = useRef<number | null>(null);
  const liveKey = botLiveKey(bot.id, mode, tc.id, playerColor);
  const liveUrl = botLiveUrl(bot.id, mode, tc.id, playerColor);

  // A refresh on this page brings back the game in progress.
  useEffect(() => {
    const saved = readBotLive();
    if (saved && saved.key === liveKey && !saved.data.state.status.over) {
      setData({ ...saved.data, lastAt: Date.now() });
      if (Number.isFinite(saved.takebacksLeft)) setTakebacksLeft(saved.takebacksLeft);
    }
    setReady(true);
  }, [liveKey]);

  // Keep the snapshot current. A finished game clears it.
  useEffect(() => {
    if (!ready) return;
    if (data.state.status.over) {
      clearBotLive();
      return;
    }
    writeBotLive({ key: liveKey, url: liveUrl, data, takebacksLeft, savedAt: Date.now() });
  }, [data, liveKey, liveUrl, ready, takebacksLeft]);

  // The save is what moves the rating, so it gets a few tries. One result id
  // per game means a retry can never add the same result twice.
  const saveResult = useCallback(
    async (finalState: GameState, attempt = 0, forcedId?: string) => {
      const id =
        forcedId ??
        resultIdRef.current ??
        (typeof crypto !== "undefined" && "randomUUID" in crypto
          ? `local_${crypto.randomUUID().replace(/-/g, "")}`
          : `local_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);
      resultIdRef.current = id;
      const session = sessionRef.current;
      setSaveState("saving");
      try {
        const res = await api<{ elo: EloChange; rated: boolean; gameId: string }>("/api/local/result", {
          method: "POST",
          body: JSON.stringify({
            mode,
            tcId,
            botId: bot.id,
            playerColor,
            resultId: id,
            state: finalState,
            mutations: mutationChoicesRef.current,
          }),
        });
        if (session !== sessionRef.current) return;
        if (res.rated) setElo(res.elo);
        setReplayId(res.gameId);
        setError(null);
        setSaveState("saved");
      } catch {
        if (session !== sessionRef.current) return;
        if (attempt < 2) {
          window.setTimeout(
            () => void saveResult(finalState, attempt + 1, id),
            attempt === 0 ? 800 : 2000,
          );
          return;
        }
        setSaveState("failed");
        setError("Could not save this game. Your rating did not change.");
      }
    },
    [bot.id, mode, playerColor, tcId],
  );

  const finalize = useCallback(
    (finalState: GameState) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      setResultReason(null);
      const winner = finalState.status.winner;
      try {
        recordRivalry(bot.id, winner === playerColor ? "win" : winner === null ? "draw" : "loss");
        if (winner === playerColor) playSound("win");
        else if (winner === null) playSound("draw");
        else playSound("lose");
        recordQuest({ play: true, bot: true, win: winner === playerColor });
      } catch {
        // A blocked sound or storage must never cost the rating.
      }
      void saveResult(finalState);
    },
    [bot.id, playerColor, saveResult],
  );

  const retrySave = useCallback(() => {
    const state = dataRef.current.state;
    if (!state.status.over || saveState === "saving") return;
    void saveResult(state);
  }, [saveResult, saveState]);

  const commit = useCallback(
    (nextState: GameState, mover: "w" | "b", spent: number, replaceLast = false) => {
      const now = Date.now();
      setData((prev) => {
        const clocks = { ...prev.clocks };
        if (tc.initial > 0) {
          clocks[mover] = Math.max(0, clocks[mover] - spent) + tc.increment * 1000;
        }
        const frames = replaceLast
          ? [...prev.frames.slice(0, -1), nextState]
          : [...prev.frames, nextState];
        return { state: nextState, clocks, lastAt: now, frames };
      });
      if (nextState.status.over) {
        window.setTimeout(() => finalize(nextState), 60);
      }
    },
    [finalize, tc.increment, tc.initial],
  );

  const playMove = useCallback(
    (move: Move) => {
      const d = dataRef.current;
      if (d.state.status.over || d.state.turn !== playerColor) return;
      const res = applyLegalMove(d.state, move);
      if (!res) return;
      const spent = Date.now() - d.lastAt;
      if (tc.initial > 0 && d.clocks[playerColor] - spent <= 0) return;
      playSound(res.record.captured ? "capture" : "move");
      if (res.record.move.promo) playSound("promote");
      if (res.record.absorbed) playSound("mutate");
      if (res.state.events?.collapse) playSound("collapse");
      if (res.record.check && !res.record.mate) playSound("check");
      commit(res.state, playerColor, spent);
    },
    [commit, playerColor, tc.initial],
  );

  const chooseMutation = useCallback(
    (choice: "keep" | "replace") => {
      const d = dataRef.current;
      if (!d.state.pending) return;
      mutationChoicesRef.current = [
        ...mutationChoicesRef.current,
        { after: d.state.moves.length, choice },
      ];
      const next = resolveMutation(d.state, choice);
      playSound(choice === "replace" ? "mutate" : "notify");
      commit(next, d.state.pending.color, Date.now() - d.lastAt, true);
    },
    [commit],
  );

  const resign = useCallback(() => {
    const d = dataRef.current;
    if (d.state.status.over) return;
    const next = resignState(d.state, playerColor);
    commit(next, playerColor, 0);
  }, [commit, playerColor]);

  const offerDraw = useCallback(() => {
    const d = dataRef.current;
    if (d.state.status.over) return;
    const myMaterial = materialScore(d.state, playerColor);
    const theirMaterial = materialScore(d.state, botColor);
    if (theirMaterial <= myMaterial + 60 && theirMaterial >= myMaterial - 60) {
      const next = drawState(d.state, "agreement");
      setNotice(`${bot.name} accepts the draw.`);
      commit(next, playerColor, 0);
    } else {
      setNotice(`${bot.name} declines the draw. Keep playing.`);
      const id = window.setTimeout(() => setNotice(null), 3200);
      setNoticeClear(id);
    }
  }, [bot.name, botColor, commit, playerColor]);

  const hint = useCallback(async () => {
    const d = dataRef.current;
    if (d.state.status.over || d.state.turn !== playerColor) return null;
    return choose(d.state, "tara", 900);
  }, [choose, playerColor]);

  const rematch = useCallback(() => {
    reportedRef.current = false;
    resultIdRef.current = null;
    mutationChoicesRef.current = [];
    setSaveState("idle");
    setElo(null);
    setResultReason(null);
    setNotice(null);
    setEmote(null);
    setTakebacksLeft(3);
    setReplayId(null);
    if (noticeClear) window.clearTimeout(noticeClear);
    if (botEmoteTimer.current) window.clearTimeout(botEmoteTimer.current);
    setThinking(false);
    setError(null);
    clearBotLive();
    setData(makeInitial());
    setSessionKey((k) => k + 1);
  }, [makeInitial]);

  const takeback = useCallback(() => {
    const d = dataRef.current;
    if (d.state.status.over || takebacksLeft <= 0) return;
    let idx = -1;
    for (let i = d.state.moves.length - 1; i >= 0; i--) {
      if (d.state.moves[i].color === playerColor) {
        idx = i;
        break;
      }
    }
    if (idx < 0) return;
    const target = d.frames[idx];
    if (!target) return;
    mutationChoicesRef.current = mutationChoicesRef.current.filter(
      (m) => m.after <= target.moves.length,
    );
    setData((prev) => ({
      ...prev,
      state: target,
      frames: prev.frames.slice(0, idx + 1),
      lastAt: Date.now(),
    }));
    setTakebacksLeft((n) => n - 1);
    setEmote(null);
    setNotice(`Move taken back. ${takebacksLeft - 1} left.`);
    if (noticeClear) window.clearTimeout(noticeClear);
    setNoticeClear(window.setTimeout(() => setNotice(null), 2800));
    playSound("takeback");
  }, [noticeClear, playerColor, takebacksLeft]);

  const sendEmote = useCallback(
    (id: string) => {
      setEmote({ color: playerColor, id, at: Date.now() });
      playSound("reaction");
      if (botEmoteTimer.current) window.clearTimeout(botEmoteTimer.current);
      botEmoteTimer.current = window.setTimeout(() => {
        const replies = ["gg", "nice", "wow", "think", "laugh"];
        setEmote({
          color: botColor,
          id: replies[Math.floor(Math.random() * replies.length)],
          at: Date.now(),
        });
        playSound("reaction");
      }, 1100);
    },
    [botColor, playerColor],
  );

  useEffect(
    () => () => {
      if (botEmoteTimer.current) window.clearTimeout(botEmoteTimer.current);
    },
    [],
  );

  // Clock timeout.
  useEffect(() => {
    if (tc.initial <= 0) return;
    const id = window.setInterval(() => {
      const d = dataRef.current;
      if (d.state.status.over) return;
      const turn = d.state.turn;
      if (d.clocks[turn] - (Date.now() - d.lastAt) > 0) return;
      const clocks = { ...d.clocks, [turn]: 0 };
      const state = timeoutState(d.state, turn);
      setData((prev) => ({ ...prev, clocks, state, frames: [...prev.frames, state] }));
      playSound("lose");
      window.setTimeout(() => finalize(state), 40);
    }, 250);
    return () => window.clearInterval(id);
  }, [finalize, sessionKey, tc.initial]);

  // Bot turn. Wait for any human mutation choice before replying.
  useEffect(() => {
    if (data.state.status.over || data.state.turn !== botColor || data.state.pending) {
      setThinking(false);
      return;
    }
    let cancelled = false;
    setThinking(true);
    const timer = window.setTimeout(async () => {
      const snapshot = dataRef.current;
      const remaining = snapshot.clocks[botColor];
      const budget = Math.min(bot.timeMs, Math.max(250, remaining * 0.12));
      const move = await choose(snapshot.state, bot.id, budget);
      if (cancelled) return;
      setThinking(false);
      const current = dataRef.current;
      if (current.state.status.over || current.state.turn !== botColor) return;
      if (!move) {
        setError("The bot could not find a move. Try again.");
        return;
      }
      const res = applyLegalMove(current.state, move);
      if (!res) return;
      let next = res.state;
      if (next.pending && next.pending.color === botColor) {
        next = resolveMutation(next, "keep");
      }
      playSound(res.record.captured ? "capture" : "move");
      if (res.record.move.promo) playSound("promote");
      if (res.record.absorbed) playSound("mutate");
      if (next.events?.collapse) playSound("collapse");
      if (res.record.check && !res.record.mate) playSound("check");
      commit(next, botColor, Date.now() - current.lastAt);
    }, 420);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [bot.id, bot.timeMs, botColor, choose, commit, data.state, sessionKey]);

  const view: GameView = useMemo(() => {
    const over = data.state.status.over;
    return {
      id: `local-${bot.id}`,
      mode,
      tcId: tc.id,
      initial: tc.initial,
      increment: tc.increment,
      rated: tc.initial > 0,
      source: "bot",
      status: over ? "over" : "active",
      state: data.state,
      clocks: data.clocks,
      lastAt: data.lastAt,
      createdAt: data.lastAt,
      drawOffer: null,
      result: over
        ? {
            winner: data.state.status.winner,
            reason: data.state.status.reason ?? "game over",
            elo: elo ? { [playerColor]: elo } : undefined,
          }
        : null,
      you: playerColor,
      serverTime: Date.now(),
      emote,
      rematchOffer: null,
      rematchId: null,
      players: {
        w:
          playerColor === "w"
            ? { name: playerName, country: playerCountry, rating: playerRating, kind: "guest", avatar: playerAvatar ?? null }
            : { name: bot.name, country: botCountry, rating: bot.elo, kind: "bot" },
        b:
          playerColor === "b"
            ? { name: playerName, country: playerCountry, rating: playerRating, kind: "guest", avatar: playerAvatar ?? null }
            : { name: bot.name, country: botCountry, rating: bot.elo, kind: "bot" },
      },
    };
  }, [bot.elo, bot.id, bot.name, botCountry, data, elo, emote, mode, playerColor, playerAvatar, playerCountry, playerName, playerRating, tc]);

  return {
    game: view,
    frames: data.frames,
    loading: false,
    error,
    thinking,
    busy: false,
    notice,
    eloOutcome: elo,
    saveState,
    retrySave,
    playMove,
    chooseMutation,
    resign,
    offerDraw,
    acceptDraw: () => undefined,
    declineDraw: () => undefined,
    rematch,
    takeback,
    takebacksLeft,
    sendEmote,
    hint,
    replayId,
    clearNotice: () => setNotice(null),
  };
}

export const LOCAL_BOT_COUNTRIES: Record<string, string> = BOTS.reduce(
  (acc, b) => ({
    ...acc,
    [b.id]: b.id === "magnus" ? "NO" : b.id === "greg" ? "RU" : b.id === "carl" ? "GB" : "US",
  }),
  {},
);
