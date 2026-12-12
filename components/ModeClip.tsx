"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Board } from "./Board";
import { Icon } from "./Icon";
import { useSettings } from "./Providers";
import { buildModeDemo } from "@/lib/client/modeDemos";
import { Mode } from "@/lib/engine/types";

const STEP_MS = 1500;

/**
 * An optional, short board clip. It starts paused, so only a player who asks
 * to see the rule gets the animation.
 */
export function ModeClip({ mode }: { mode: Mode }) {
  const { settings } = useSettings();
  const frames = useMemo(() => buildModeDemo(mode), [mode]);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    timer.current = window.setInterval(() => {
      setStep((current) => {
        if (current + 1 >= frames.length) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, STEP_MS);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
      timer.current = null;
    };
  }, [playing, frames.length]);

  useEffect(() => {
    setStep(0);
    setPlaying(false);
    setStarted(false);
  }, [mode]);

  const frame = frames[Math.min(step, frames.length - 1)];
  if (!frame) return null;
  const last = frame.state.moves[frame.state.moves.length - 1];
  const atEnd = step >= frames.length - 1 && !playing;

  const toggle = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    setStarted(true);
    if (step >= frames.length - 1) setStep(0);
    setPlaying(true);
  };

  const restart = () => {
    setStarted(true);
    setStep(0);
    setPlaying(true);
  };

  return (
    <div className="mode-clip">
      <div className="clip-stage">
        <div className="clip-board">
          <Board
            state={frame.state}
            orientation="w"
            movable={null}
            theme={settings.theme}
            showCoordinates={false}
            showLegal={false}
            animations={settings.animations}
            interactive={false}
            lastMove={last ? { from: last.move.from, to: last.move.to } : null}
          />
        </div>
        {!started && (
          <button className="clip-poster" onClick={toggle} aria-label="Play the clip">
            <span className="clip-play-ring">
              <Icon name="play" size={24} filled />
            </span>
            <span className="clip-poster-copy">
              <span className="clip-play-label">Watch how it works</span>
              <span className="clip-length">{frames.length} steps</span>
            </span>
          </button>
        )}
      </div>
      <p className="clip-caption" aria-live="polite">
        {frame.caption}
      </p>
      <div className="clip-controls">
        <button className="btn btn-secondary btn-sm" onClick={toggle}>
          <Icon name="play" size={12} filled={!playing} />
          {playing ? "Pause" : atEnd ? "Watch again" : "Play"}
        </button>
        <div className="clip-dots" aria-hidden="true">
          {frames.map((_, index) => (
            <i key={index} className={index <= step ? "on" : ""} />
          ))}
        </div>
        <span className="clip-count">
          {Math.min(step + 1, frames.length)} / {frames.length}
        </span>
        <button
          className="icon-btn"
          onClick={restart}
          aria-label="Restart the clip"
          title="Restart"
        >
          <Icon name="reset" size={14} />
        </button>
      </div>
    </div>
  );
}
