"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameState, Move } from "../engine/types";
import { applyLegalMove } from "../engine/engine";
import { api, getGuestId } from "./api";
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

  // Tell the server we are still here. An open tab keeps the player online,
  // even in the background. A friend game ends after 15 minutes of silence.
  // The server keeps a ping fresh for 60s, so a ping every 25s is enough.
  useEffect(() => {
    if (!game?.you || game.status !== "active") return;
    let stopped = false;
    const ping = () => {
      if (stopped) return;
      void api(`/api/games/${gameId}/action`, {
        method: "POST",
        body: JSON.stringify({ type: "ping" }),
      }).catch(() => undefined);
    };
    ping();
    const id = window.setInterval(ping, 25_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") ping();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", ping);
    window.addEventListener("pageshow", ping);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", ping);
      window.removeEventListener("pageshow", ping);
    };
  }, [game?.status, game?.you, gameId]);

  // Live updates arrive on one server stream. If the stream cannot start or
  // drops, the same loop falls back to a slow HTTP poll, so the board never
  // freezes. A hidden tab keeps no connection open.
  useEffect(() => {
    let stopped = false;
    let source: EventSource | null = null;
    let pollTimer: number | null = null;
    let retryTimer: number | null = null;
    let fetching = false;
    let misses = 0;

    const stopPolling = () => {
      if (pollTimer) window.clearTimeout(pollTimer);
      pollTimer = null;
    };

    const poll = async () => {
      if (stopped || fetching) return;
      if (document.visibilityState === "hidden") {
        stopPolling();
        return;
      }
      fetching = true;
      const data = await refreshGame();
      fetching = false;
      if (stopped) return;
      pollTimer = window.setTimeout(poll, data?.status === "over" ? 3000 : 1000);
    };

    const startPolling = () => {
      if (stopped || pollTimer || document.visibilityState === "hidden") return;
      void poll();
    };

    const closeStream = () => {
      source?.close();
      source = null;
    };

    const connect = () => {
      if (stopped || source || typeof EventSource === "undefined") return;
      if (document.visibilityState === "hidden") return;
      if (misses >= 3) {
        // The stream failed again and again. The poll keeps the game live
        // until the player leaves and comes back to the tab.
        startPolling();
        return;
      }
      const gid = getGuestId();
      const es = new EventSource(
        `/api/games/${encodeURIComponent(gameId)}/stream?gid=${encodeURIComponent(gid)}`,
      );
      source = es;
      let heard = false;
      const watchdog = window.setTimeout(() => {
        if (!heard) startPolling();
      }, 2500);
      es.addEventListener("game", (event) => {
        heard = true;
        misses = 0;
        window.clearTimeout(watchdog);
        stopPolling();
        try {
          const data = JSON.parse((event as MessageEvent).data) as GameView;
          if (stopped) return;
          applyGame(data, true);
          setError(null);
          setLoading(false);
        } catch {
          // Skip one broken frame. The next frame brings the full board.
        }
      });
      es.addEventListener("gone", () => {
        window.clearTimeout(watchdog);
        closeStream();
        if (stopped) return;
        setLoading(false);
        setError("This game may have expired.");
        void refreshGame();
      });
      es.addEventListener("error", () => {
        window.clearTimeout(watchdog);
        closeStream();
        if (stopped) return;
        if (!heard) {
          misses += 1;
          startPolling();
        }
        const wait = heard ? 300 : Math.min(15_000, 800 * 2 ** Math.min(misses, 4));
        retryTimer = window.setTimeout(() => {
          retryTimer = null;
          connect();
        }, wait);
      });
    };

    const onVisible = () => {
      if (document.visibilityState === "hidden") {
        stopPolling();
        closeStream();
        return;
      }
      misses = 0;
      void refreshGame();
      connect();
    };

    void refreshGame();
    if (typeof EventSource === "undefined") startPolling();
    else connect();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      stopPolling();
      if (retryTimer) window.clearTimeout(retryTimer);
      closeStream();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [applyGame, gameId, refreshGame]);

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
      if (!game || !game.you) return;
      if (game.state.turn !== game.you) {
        setNotice("Wait for your turn.");
        return;
      }
      const applied = applyLegalMove(game.state, move);
      if (!applied) return;
      // Show the move and play its sound before the server answers. If the
      // server rejects it, the refresh below puts the true board back.
      const now = Date.now();
      const sinceView = Math.max(0, now - game.serverTime);
      const myClock = Math.max(0, game.clocks[game.you] - sinceView) + game.increment * 1000;
      applyGame(
        {
          ...game,
          state: applied.state,
          clocks: game.initial > 0 ? { ...game.clocks, [game.you]: myClock } : game.clocks,
          lastAt: now,
          serverTime: now,
          drawOffer: null,
        },
        true,
      );
      void action({ type: "move", from: move.from, to: move.to, promo: move.promo });
    },
    [action, applyGame, busy, game],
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
