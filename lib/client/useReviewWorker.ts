"use client";

import { useCallback, useEffect, useRef } from "react";
import { GameState, Move } from "../engine/types";

export interface EngineReview {
  bestMove: Move;
  bestSan: string;
  playedSan: string;
  /** Centipawns given up by the played move. */
  loss: number;
  score: number;
}

interface Pending {
  resolve: (value: EngineReview | null) => void;
  timer: number;
}

/**
 * Runs the review engine away from the main thread. Every failure returns
 * null, so a blocked or missing worker never stops the game page.
 */
export function useReviewWorker() {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef(new Map<number, Pending>());
  const seq = useRef(1);

  useEffect(() => {
    let worker: Worker | null = null;
    let stopped = false;
    const failAll = () => {
      for (const pending of pendingRef.current.values()) {
        window.clearTimeout(pending.timer);
        pending.resolve(null);
      }
      pendingRef.current.clear();
    };
    try {
      worker = new Worker("/review.worker.js", { type: "module" });
      worker.onmessage = (
        event: MessageEvent<
          Partial<EngineReview> & { id: number; bestMove?: Move | null; error?: string }
        >,
      ) => {
        const data = event.data;
        if (!data) return;
        const pending = pendingRef.current.get(data.id);
        if (!pending) return;
        window.clearTimeout(pending.timer);
        pendingRef.current.delete(data.id);
        if (data.error || !data.bestMove) {
          pending.resolve(null);
          return;
        }
        pending.resolve({
          bestMove: data.bestMove,
          bestSan: data.bestSan ?? "",
          playedSan: data.playedSan ?? "",
          loss: Number.isFinite(data.loss) ? Number(data.loss) : 0,
          score: Number.isFinite(data.score) ? Number(data.score) : 0,
        });
      };
      worker.onerror = () => {
        if (stopped) return;
        workerRef.current = null;
        failAll();
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }

    return () => {
      stopped = true;
      worker?.terminate();
      workerRef.current = null;
      failAll();
    };
  }, []);

  return useCallback(
    (state: GameState, played: Move, timeMs = 350): Promise<EngineReview | null> => {
      return new Promise((resolve) => {
        const worker = workerRef.current;
        if (!worker) {
          resolve(null);
          return;
        }
        const id = seq.current++;
        const timer = window.setTimeout(() => {
          const pending = pendingRef.current.get(id);
          if (!pending) return;
          pendingRef.current.delete(id);
          pending.resolve(null);
        }, 12_000);
        pendingRef.current.set(id, { resolve, timer });
        try {
          worker.postMessage({ id, type: "review", state, played, timeMs });
        } catch {
          window.clearTimeout(timer);
          pendingRef.current.delete(id);
          resolve(null);
        }
      });
    },
    [],
  );
}
