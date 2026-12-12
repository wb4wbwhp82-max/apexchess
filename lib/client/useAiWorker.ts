"use client";

import { useCallback, useEffect, useRef } from "react";
import { GameState, Move } from "../engine/types";

interface Pending {
  resolve: (move: Move | null) => void;
  timer: number;
}

export function useAiWorker() {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef(new Map<number, Pending>());
  const seq = useRef(1);

  useEffect(() => {
    let worker: Worker | null = null;
    try {
      worker = new Worker("/ai.worker.js", { type: "module" });
      worker.onmessage = (event: MessageEvent<{ id: number; move: Move | null }>) => {
        const { id, move } = event.data ?? {};
        const pending = pendingRef.current.get(id);
        if (pending) {
          window.clearTimeout(pending.timer);
          pending.resolve(move ?? null);
          pendingRef.current.delete(id);
        }
      };
      worker.onerror = () => {
        workerRef.current = null;
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }
    return () => {
      worker?.terminate();
      workerRef.current = null;
      for (const [, p] of pendingRef.current) {
        window.clearTimeout(p.timer);
        p.resolve(null);
      }
      pendingRef.current.clear();
    };
  }, []);

  const choose = useCallback((state: GameState, botId: string, timeMs?: number): Promise<Move | null> => {
    return new Promise((resolve) => {
      const id = seq.current++;
      const timer = window.setTimeout(() => {
        const p = pendingRef.current.get(id);
        if (p) {
          p.resolve(null);
          pendingRef.current.delete(id);
        }
      }, 9000);
      const worker = workerRef.current;
      if (worker) {
        pendingRef.current.set(id, { resolve, timer });
        worker.postMessage({
          id,
          type: "search",
          state,
          botId,
          timeMs,
        });
        return;
      }
      window.setTimeout(() => {
        Promise.all([import("../ai/ai"), import("../ai/bots")])
          .then(([ai, bots]) => {
            const move = ai.chooseMove(state, bots.botById(botId), timeMs ?? 700);
            window.clearTimeout(timer);
            resolve(move);
          })
          .catch(() => {
            window.clearTimeout(timer);
            resolve(null);
          });
      }, 30);
    });
  }, []);

  return choose;
}
