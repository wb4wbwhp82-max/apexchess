"use client";

import { useEffect, useRef, useState } from "react";

export function formatClock(ms: number, initial: number, withTenths: boolean): string {
  if (initial <= 0) return "∞";
  const total = Math.max(0, ms);
  const s = total / 1000;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  if (withTenths && s < 10) {
    return `0:0${Math.floor(s)}.${Math.floor((s % 1) * 10)}`;
  }
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export function Clock({
  ms,
  active,
  running,
  initial,
  lastAt,
  serverOffset = 0,
}: {
  ms: number;
  active: boolean;
  running: boolean;
  initial: number;
  lastAt: number;
  serverOffset?: number;
}) {
  const [display, setDisplay] = useState(ms);
  const anchor = useRef({ ms, at: Date.now() + serverOffset });

  useEffect(() => {
    anchor.current = { ms, at: Date.now() + serverOffset };
    setDisplay(ms);
  }, [ms, lastAt, serverOffset]);

  useEffect(() => {
    if (!running || initial <= 0) {
      setDisplay(ms);
      return;
    }
    setDisplay(Math.max(0, anchor.current.ms - (Date.now() + serverOffset - anchor.current.at)));
    const id = window.setInterval(() => {
      setDisplay(Math.max(0, anchor.current.ms - (Date.now() + serverOffset - anchor.current.at)));
    }, 100);
    return () => window.clearInterval(id);
  }, [running, initial, serverOffset, ms, lastAt]);

  const showTenths = display < 10000 && initial > 0;
  const fraction = initial > 0 ? Math.max(0, Math.min(1, display / initial)) : 1;
  const ringRed = initial > 0 && display < 30000;
  return (
    <div className={`clock${active ? " active" : ""}${display < 10000 && initial > 0 ? " low" : ""}`}>
      {initial > 0 && (
        <svg
          className={`clock-ring${ringRed ? " red" : ""}`}
          viewBox="0 0 100 46"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <rect className="track" x="1" y="1" width="98" height="44" rx="5" pathLength={100} />
          <rect
            className="fill"
            x="1"
            y="1"
            width="98"
            height="44"
            rx="5"
            pathLength={100}
            strokeDasharray={`${fraction * 100} 100`}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}
      {formatClock(display, initial, showTenths)}
    </div>
  );
}
