"use client";

import { useEffect, useRef, useState } from "react";
import { EloChange } from "@/lib/client/types";

/** Counts from the old rating to the new one after a game. */
export function AnimatedElo({ elo }: { elo: EloChange }) {
  const [value, setValue] = useState(elo.before);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const from = elo.before;
    const to = elo.after;
    const duration = 900;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(from + (to - from) * eased));
      if (p < 1) frame.current = window.requestAnimationFrame(tick);
    };
    frame.current = window.requestAnimationFrame(tick);
    return () => {
      if (frame.current) window.cancelAnimationFrame(frame.current);
    };
  }, [elo.after, elo.before]);

  return (
    <span className={`elo-delta ${elo.delta > 0 ? "up" : elo.delta < 0 ? "down" : "flat"} rolling`}>
      <span className="elo-roll">{value}</span>
      <span className="elo-diff">
        {elo.delta === 0 ? "±0" : `${elo.delta > 0 ? "+" : ""}${elo.delta}`}
      </span>
    </span>
  );
}
