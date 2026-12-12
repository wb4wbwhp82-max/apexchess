"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameState, Move } from "../engine/types";
import { api } from "./api";
import { EloChange, GameView } from "./types";
import { GameController } from "./gameController";
import { playSound } from "./sound";
import { recordQuest } from "./quests";
import { replayFrames } from "./replay";
import { useAiWorker } from "./useAiWorker";

export function useOnlineGame(gameId: string): {
  controller: GameController | null;
  loading: boolean;
  error: string | null;
} {
  const [game, setGame] = useState<GameView | null>(null);
  const [frames, setFrames] = useState<GameState[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const choose = useAiWorker();
  const prevStatus = useRef<string | null>(null);
  const soundMoveRef = useRef<number>(-1);
  const emoteSeen = useRef<number>(-1);

  const applyGame = useCallback((next: GameView, playAudio = false) => {
    setGame(next);
    setFrames((prev) => {
      const map = new Map<number, GameState>();
      for (const f of prev) map.set(f.moves.length, f);
      map.set(next.state.moves.length, next.state);
      if (next.status === "over" && next.state.moves.length > 1 && map.size <= 2) {
        const rebuilt = replayFrames(next);
        if (rebuilt.length > 1) return rebuilt;
      }
      return [...map.values()].sort((a, b) => a.moves.length - b.moves.length);
    });
    const last = next.state.moves[next.state.moves.length - 1];
    if (playAudio && last && next.state.moves.length > soundMoveRef.current) {
      if (soundMoveRef.current >= 0) {
        playSound(last.captured ? "capture" : "move");
        if (last.move.promo) playSound("promote");
        if (last.absorbed) playSound("mutate");
        if (last.collapsed) playSound("collapse");
        if (last.check && !last.mate) playSound("check");
      }
    }
    soundMoveRef.current = Math.max(soundMoveRef.current, next.state.moves.length);
  }, []);

  const refreshGame = useCallback(async () => {
    try {
      const data = await api<GameView>(`/api/games/${gameId}`);
      applyGame(data, true);
      setError(null);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this game.");
      return null;
    } finally {
      setLoading(false);
    }
  }, [applyGame, gameId]);

  // Tell the server we are still here. The other side wins after 60s of silence.
  useEffect(() => {
    if (!game?.you || game.status !== "active") return;
    let stopped = false;
    const ping = () => {
      if (stopped || document.visibilityState === "hidden") return;
      void api(`/api/games/${gameId}/action`, {
        method: "POST",
        body: JSON.stringify({ type: "ping" }),
      }).catch(() => undefined);
    };
    ping();
    const id = window.setInterval(ping, 20_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") ping();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [game?.status, game?.you, gameId]);

  // Poll the game at a calm pace. A hidden tab makes no requests, and a game
  // that is over only checks for a rematch offer now and then.
  useEffect(() => {
    let stopped = false;
    let timer: number | null = null;
    let fetching = false;
    const schedule = (ms: number) => {
      if (stopped) return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(tick, ms);
    };
    const tick = async () => {
      if (stopped || document.visibilityState === "hidden") return;
      if (fetching) return;
      fetching = true;
      const data = await refreshGame();
      fetching = false;
      if (stopped) return;
      schedule(data?.status === "over" ? 3000 : 1000);
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (timer) window.clearTimeout(timer);
      void tick();
    };
    void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refreshGame]);

  useEffect(() => {
    const at = game?.emote?.at;
    if (!at) return;
    if (emoteSeen.current < 0) {
      emoteSeen.current = at;
      return;
    }
    if (at > emoteSeen.current) {
      emoteSeen.current = at;
      playSound("reaction");
    }
  }, [game?.emote?.at]);

  useEffect(() => {
    if (!game) return;
    if (prevStatus.current === null) {
      prevStatus.current = game.status;
      return;
    }
    if (prevStatus.current !== "over" && game.status === "over") {
      const winner = game.result?.winner ?? null;
      if (winner === null) playSound("draw");
      else if (winner === game.you) playSound("win");
      else if (game.you) playSound("lose");
      if (game.you) recordQuest({ play: true, win: winner !== null && winner === game.you });
      // Tell an open leaderboard in another tab that a rated game was won.
      if (game.rated && winner !== null && winner === game.you) {
        try {
          window.localStorage.setItem("apex.win", String(Date.now()));
        } catch {
          // Private mode or no storage. The leaderboard still refreshes on focus.
        }
      }
    }
    prevStatus.current = game.status;
  }, [game]);

  const action = useCallback(
    async (body: Record<string, unknown>) => {
      setBusy(true);
      setNotice(null);
      try {
        const res = await api<{ game?: GameView; error?: string }>(
          `/api/games/${gameId}/action`,
          { method: "POST", body: JSON.stringify(body) },
        );
        if (res.game) applyGame(res.game, true);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Move rejected.";
        setNotice(message);
        await refreshGame();
      } finally {
        setBusy(false);
      }
    },
    [applyGame, gameId, refreshGame],
  );

  const playMove = useCallback(
    (move: Move) => {
      if (busy) return;
      if (game && game.state.turn !== game.you) {
        setNotice("Wait for your turn.");
        return;
      }
      void action({ type: "move", from: move.from, to: move.to, promo: move.promo });
    },
    [action, busy, game],
  );

  const chooseMutation = useCallback(
    (choice: "keep" | "replace") => {
      void action({ type: "mutation", choice });
    },
    [action],
  );

  const resign = useCallback(() => void action({ type: "resign" }), [action]);
  const offerDraw = useCallback(() => void action({ type: "drawOffer" }), [action]);
  const acceptDraw = useCallback(() => void action({ type: "drawAccept" }), [action]);
  const declineDraw = useCallback(() => void action({ type: "drawDecline" }), [action]);
  const rematch = useCallback(() => void action({ type: "rematchOffer" }), [action]);
  const sendEmote = useCallback((id: string) => void action({ type: "emote", emote: id }), [action]);

  const hint = useCallback(async () => {
    if (!game || game.rated || game.status !== "active" || !game.you) return null;
    if (game.state.turn !== game.you) return null;
    return choose(game.state, "tara", 900);
  }, [choose, game]);

  const controller = useMemo<GameController | null>(() => {
    if (!game) return null;
    const elo: EloChange | null =
      (game.you && game.result?.elo?.[game.you]) || null;
    return {
      game,
      frames,
      loading: false,
      error: null,
      thinking: false,
      busy,
      notice,
      eloOutcome: elo,
      playMove,
      chooseMutation,
      resign,
      offerDraw,
      acceptDraw,
      declineDraw,
      rematch,
      sendEmote,
      hint: game.rated ? undefined : hint,
      clearNotice: () => setNotice(null),
    };
  }, [
    acceptDraw,
    busy,
    chooseMutation,
    declineDraw,
    frames,
    game,
    hint,
    notice,
    offerDraw,
    playMove,
    rematch,
    resign,
    sendEmote,
  ]);

  return { controller, loading, error };
}
