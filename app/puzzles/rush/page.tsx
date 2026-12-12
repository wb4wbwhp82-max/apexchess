"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board } from "@/components/Board";
import { Icon } from "@/components/Icon";
import { useSettings } from "@/components/Providers";
import { applyLegalMove, generateLegalMoves, squareName } from "@/lib/engine/engine";
import { GameState, Move } from "@/lib/engine/types";
import { buildPuzzleState, PUZZLES, puzzleMove } from "@/lib/puzzles";
import { playSound } from "@/lib/client/sound";
import styles from "./rush.module.css";

const BEST_KEY = "apex.puzzle.rush.best";
const RUSH_SECONDS = 180;

type Phase = "ready" | "playing" | "done";
type Step = "key" | "reply" | "mate";
type Message = { tone: "ok" | "bad" | "info"; text: string } | null;

function shuffle<T>(items: T[]): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function clockLabel(seconds: number): string {
  const safe = Math.max(0, seconds);
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

export default function PuzzleRushPage() {
  const { settings } = useSettings();
  const [phase, setPhase] = useState<Phase>("ready");
  const [order, setOrder] = useState<number[]>(() => PUZZLES.map((_, i) => i));
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const [state, setState] = useState<GameState | null>(() =>
    PUZZLES.length ? buildPuzzleState(PUZZLES[0]) : null,
  );
  const [step, setStep] = useState<Step>("key");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [timeLeft, setTimeLeft] = useState(RUSH_SECONDS);
  const [message, setMessage] = useState<Message>(null);
  const [solved, setSolved] = useState(false);
  const [run, setRun] = useState(0);
  const runRef = useRef(1);
  const solvedRef = useRef(false);

  const puzzle = useMemo(
    () => (order.length ? PUZZLES[order[puzzleIndex % order.length]] : null),
    [order, puzzleIndex],
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BEST_KEY);
      const value = raw ? Number.parseInt(raw, 10) : 0;
      if (Number.isFinite(value) && value > 0) setBest(value);
    } catch {
      // Best score is optional.
    }
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    const end = Date.now() + timeLeft * 1000;
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setTimeLeft(left);
      if (left <= 0) {
        window.clearInterval(id);
        runRef.current += 1;
        setPhase("done");
        setSolved(true);
        playSound("lose");
      }
    }, 200);
    return () => window.clearInterval(id);
    // `run` restarts the countdown even when the phase stays "playing".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, run]);

  useEffect(() => {
    if (phase !== "done") return;
    setBest((prev) => {
      const next = Math.max(prev, score);
      try {
        window.localStorage.setItem(BEST_KEY, String(next));
      } catch {
        // Best score is optional.
      }
      return next;
    });
  }, [phase, score]);

  const start = useCallback(() => {
    if (!PUZZLES.length) return;
    runRef.current += 1;
    solvedRef.current = false;
    const nextOrder = shuffle(PUZZLES.map((_, i) => i));
    setOrder(nextOrder);
    setPuzzleIndex(0);
    setState(buildPuzzleState(PUZZLES[nextOrder[0]]));
    setStep("key");
    setScore(0);
    setTimeLeft(RUSH_SECONDS);
    setMessage(null);
    setSolved(false);
    setPhase("playing");
    setRun((n) => n + 1);
    playSound("start");
  }, []);

  const queueNextPuzzle = useCallback(() => {
    if (!PUZZLES.length) return;
    const next = puzzleIndex + 1;
    if (next >= order.length) {
      const nextOrder = shuffle(PUZZLES.map((_, i) => i));
      setOrder(nextOrder);
      setPuzzleIndex(0);
      setState(buildPuzzleState(PUZZLES[nextOrder[0]]));
    } else {
      setPuzzleIndex(next);
      setState(buildPuzzleState(PUZZLES[order[next]]));
    }
    setStep("key");
    setSolved(false);
    solvedRef.current = false;
    setMessage({ tone: "info", text: "Find the key move. Mate in 2." });
  }, [order, puzzleIndex]);

  const handleMove = (move: Move) => {
    if (phase !== "playing" || !state || !puzzle || solved || step === "reply") return;

    const expected = step === "key" ? puzzle.key : puzzle.mate;
    const right =
      squareName(move.from, state.size) === expected.from &&
      squareName(move.to, state.size) === expected.to;

    if (!right) {
      setMessage({
        tone: "bad",
        text: step === "key" ? "Not the key. Try again." : "Not mate. Find the finish.",
      });
      playSound("notify");
      return;
    }

    const applied = applyLegalMove(state, move);
    if (!applied) return;

    if (step === "key") {
      setState(applied.state);
      setStep("reply");
      setMessage({ tone: "info", text: "Key move found. The defender replies…" });
      const activeRun = runRef.current;
      window.setTimeout(() => {
        if (runRef.current !== activeRun) return;
        let defense = puzzleMove(puzzle.defense, applied.state.size);
        let reply = applyLegalMove(applied.state, defense);
        if (!reply) {
          const fallback = generateLegalMoves(applied.state, applied.state.turn)[0];
          if (!fallback) {
            setStep("mate");
            setMessage({ tone: "info", text: "Now deliver mate." });
            return;
          }
          defense = fallback;
          reply = applyLegalMove(applied.state, fallback);
        }
        if (reply) setState(reply.state);
        setStep("mate");
        setMessage({ tone: "info", text: "Now deliver mate." });
      }, 500);
      return;
    }

    if (applied.state.status.type !== "checkmate" || applied.state.status.winner !== "w") {
      setMessage({ tone: "bad", text: "Not mate. Find the finish." });
      playSound("notify");
      return;
    }

    if (solvedRef.current) return;
    solvedRef.current = true;
    setSolved(true);
    setState(applied.state);
    setStep("mate");
    setScore((n) => n + 1);
    setMessage({ tone: "ok", text: "Solved. Next puzzle…" });
    playSound("win");

    const activeRun = runRef.current;
    window.setTimeout(() => {
      if (runRef.current !== activeRun) return;
      queueNextPuzzle();
    }, 900);
  };

  const playing = phase === "playing";
  const canMove = playing && !solved && (step === "key" || step === "mate");
  const total = order.length || PUZZLES.length;
  const lowTime = playing && timeLeft <= 30;

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Puzzle rush</div>
          <h1 className="page-title">Three minutes. Nonstop mates.</h1>
          <p className="page-sub">
            Solve as many mate-in-two puzzles as you can before the clock runs out. The difficulty and
            board change as you go.
          </p>
        </div>
        <Link href="/puzzles" className="btn btn-secondary btn-sm">
          <Icon name="puzzle" size={14} /> Daily puzzle
        </Link>
      </div>

      <div className={styles.hud}>
        <div className={`${styles.stat}${lowTime ? ` ${styles.low}` : ""}`}>
          <span className={styles.label}>Time</span>
          <b className={styles.value}>{clockLabel(timeLeft)}</b>
        </div>
        <div className={styles.stat}>
          <span className={styles.label}>Score</span>
          <b className={styles.value}>{score}</b>
        </div>
        <div className={styles.stat}>
          <span className={styles.label}>Best</span>
          <b className={styles.value}>{best}</b>
        </div>
        <div className={styles.stat}>
          <span className={styles.label}>Puzzle</span>
          <b className={styles.value}>
            {playing ? `${puzzleIndex + 1}/${total}` : "—"}
          </b>
        </div>
      </div>

      <div className="puzzle-grid">
        <div className="puzzle-board">
          {state ? (
            <Board
              state={state}
              orientation="w"
              movable={canMove ? "w" : null}
              onMove={handleMove}
              theme={settings.theme}
              showCoordinates={settings.coordinates}
              showLegal={settings.legalMoves}
              animations={settings.animations}
              interactive={canMove}
              lastMove={
                state.moves.length
                  ? {
                      from: state.moves[state.moves.length - 1].move.from,
                      to: state.moves[state.moves.length - 1].move.to,
                    }
                  : null
              }
            />
          ) : (
            <div className={styles.boardPlaceholder}>No puzzles are ready.</div>
          )}
          <div className="board-caption">
            <span>
              <i className="turn-dot" />
              {phase === "ready"
                ? "Press start to play"
                : phase === "done"
                  ? "Time. Your score is in."
                  : step === "key"
                    ? "Your move · find the key"
                    : step === "reply"
                      ? "Defender is replying…"
                      : "Your move · find mate"}
            </span>
            <span>{phase === "playing" ? "Mate in 2" : "Puzzle rush"}</span>
          </div>
        </div>

        <div className="puzzle-side">
          {phase === "ready" && (
            <div className={`card card-pad ${styles.startCard}`}>
              <div className={styles.bigClock}>3:00</div>
              <h2>Puzzle Rush</h2>
              <p>
                Every puzzle is mate in two. Find the key move. The defender answers. Then deliver mate.
              </p>
              <button className="btn btn-primary btn-block" onClick={start}>
                <Icon name="play" size={15} filled /> Start 3:00 rush
              </button>
              <div className={styles.bestRow}>
                <span>Your best</span>
                <b>{best} solved</b>
              </div>
            </div>
          )}

          {phase === "playing" && (
            <div className="card card-pad">
              <div className="card-head">
                <span className="card-title">{puzzle?.name ?? "Puzzle"}</span>
                <span className="chip chip-green">Score {score}</span>
              </div>
              {message ? (
                <div className={`puzzle-status ${message.tone}`}>{message.text}</div>
              ) : (
                <div className="puzzle-status info">Find the key move. Mate in 2.</div>
              )}
              <div className={styles.meta}>
                <span>Step</span>
                <b>
                  {step === "key" ? "1. Key move" : step === "reply" ? "2. Defender replies" : "3. Mate"}
                </b>
              </div>
              <button className="btn btn-secondary btn-sm btn-block" onClick={start}>
                Restart rush
              </button>
            </div>
          )}

          {phase === "done" && (
            <div className={`card card-pad ${styles.resultCard}`}>
              <div className={styles.bigClock}>{score}</div>
              <h2>{score === 1 ? "1 puzzle solved" : `${score} puzzles solved`}</h2>
              <p>
                {score > 0 && score >= best
                  ? "That is a new best. Well played."
                  : `Your best is ${best}. Try to beat it.`}
              </p>
              <button className="btn btn-primary btn-block" onClick={start}>
                <Icon name="play" size={15} filled /> Go again
              </button>
              <div className={styles.bestRow}>
                <span>Best score</span>
                <b>{best} solved</b>
              </div>
            </div>
          )}

          <div className="card card-pad">
            <div className="card-head">
              <span className="card-title">How it works</span>
              <Icon name="info" size={14} />
            </div>
            <ul className={styles.rules}>
              <li>Find the key move first. The defender answers automatically.</li>
              <li>Then find mate. A correct solve adds one point.</li>
              <li>A wrong move costs time, not points. Try again.</li>
              <li>The rush lasts 3 minutes. Your best score stays in this browser.</li>
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
