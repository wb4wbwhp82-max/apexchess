"use client";

import React, { useEffect, useRef } from "react";
import { PieceSvg } from "./Pieces";

const COLORS = ["#81b64c", "#e6b450", "#eae9d2", "#95cc5c", "#c8a165"];

function CrownIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"
        fill="rgba(129,182,76,.22)"
        stroke="#95cc5c"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="3" cy="7" r="1.2" fill="#95cc5c" />
      <circle cx="12" cy="3" r="1.2" fill="#95cc5c" />
      <circle cx="21" cy="7" r="1.2" fill="#95cc5c" />
    </svg>
  );
}

export function CheckmateFx({
  outcome,
  onDone,
}: {
  outcome: "win" | "loss" | null;
  onDone: () => void;
}) {
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!outcome) return;
    const timer = window.setTimeout(() => done.current(), 3600);
    return () => window.clearTimeout(timer);
  }, [outcome]);

  if (!outcome) return null;
  const win = outcome === "win";

  return (
    <div className={`mate-fx ${win ? "win" : "loss"}`} role="status" aria-live="polite">
      <div className="mate-flash" />
      <div className="mate-ray" aria-hidden="true" />
      {win && (
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 60 }).map((_, i) => {
            const thin = i % 3 === 0;
            return (
              <i
                key={i}
                style={
                  {
                    "--left": `${(i * 41) % 100}%`,
                    "--delay": `${((i * 7) % 23) / 10}s`,
                    "--dur": `${2 + ((i * 3) % 9) / 5}s`,
                    "--drift": `${((i * 17) % 130) - 65}px`,
                    "--spin": `${360 + ((i * 53) % 540)}deg`,
                    "--col": COLORS[i % COLORS.length],
                    width: thin ? 6 : 9,
                    height: thin ? 16 : 11,
                    borderRadius: thin ? 2 : 1,
                  } as React.CSSProperties
                }
              />
            );
          })}
        </div>
      )}
      {!win && (
        <div className="mate-cracks" aria-hidden="true">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M52 0 L48 22 L55 31 L44 47 L50 58 L41 76 L45 100" />
            <path d="M48 22 L34 30 M55 31 L69 27 M44 47 L28 52 M50 58 L64 66 M41 76 L27 82" />
          </svg>
        </div>
      )}
      <div className="mate-banner">
        <div className="mate-medal">{win ? <CrownIcon /> : <PieceSvg kind="k" color="b" />}</div>
        <div className="mate-kicker">Checkmate</div>
        <h2 className="mate-title">{win ? "Victory" : "Defeat"}</h2>
        <p className="mate-sub">
          {win ? "The king is trapped. The board is yours." : "Your king is trapped. Take the rematch."}
        </p>
      </div>
    </div>
  );
}
