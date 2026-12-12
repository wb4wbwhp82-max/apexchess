"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board } from "@/components/Board";
import { Icon } from "@/components/Icon";
import { useSettings, useToast } from "@/components/Providers";
import { applyLegalMove, generateLegalMoves, squareName } from "@/lib/engine/engine";
import { GameState, Move } from "@/lib/engine/types";
import { buildPuzzleState, dailyPuzzle, puzzleMove, puzzleNumberForToday, Puzzle, PuzzleMove } from "@/lib/puzzles";
import { todayKey, timeAgo } from "@/lib/client/api";
import { copyText } from "@/lib/client/clipboard";
import { playSound } from "@/lib/client/sound";
import { recordQuest } from "@/lib/client/quests";
import { modeInfo } from "@/lib/ai/bots";

type Phase = "key" | "reply" | "mate" | "solved";

export default function PuzzlesPage() {
  const { settings } = useSettings();
  const { showToast } = useToast();
  const puzzle = useMemo(() => dailyPuzzle(), []);
  const number = useMemo(() => puzzleNumberForToday(), []);
  const initial = useMemo(() => buildPuzzleState(puzzle), [puzzle]);
  const info = modeInfo(puzzle.mode);
  const [state, setState] = useState<GameState>(initial);
  const [phase, setPhase] = useState<Phase>("key");
  const [message, setMessage] = useState<{ tone: "ok" | "bad" | "info"; text: string } | null>(null);
  const [hintUsed, setHintUsed] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [shareText, setShareText] = useState("");
  const [streak, setStreak] = useState(0);
  const [solvedToday, setSolvedToday] = useState(false);
  const runRef = useRef(1);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("apex.puzzle.streak");
      if (raw) {
        const parsed = JSON.parse(raw) as { count?: number; last?: string };
        setStreak(parsed.count ?? 0);
      }
      setSolvedToday(window.localStorage.getItem("apex.puzzle.solved") === todayKey());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!startedAt || phase === "solved") return;
    const id = window.setInterval(() => setElapsed(Date.now() - startedAt), 250);
    return () => window.clearInterval(id);
  }, [startedAt, phase]);

  const reset = useCallback(() => {
    runRef.current += 1;
    setState(buildPuzzleState(puzzle));
    setPhase("key");
    setMessage(null);
    setStartedAt(null);
    setElapsed(0);
    setShareText("");
    setHintUsed(false);
  }, [puzzle]);

  const solve = useCallback(
    (finalState: GameState) => {
      setState(finalState);
      setPhase("solved");
      playSound("win");
      const seconds = startedAt ? Math.round((Date.now() - startedAt) / 1000) : elapsed / 1000;
      const m = Math.floor(seconds / 60);
      const s = Math.floor(seconds % 60);
      const text = `${puzzle.shareTag} #${number} — Solved in ${m}:${String(s).padStart(2, "0")} 🟩🟩🟩`;
      setShareText(text);
      if (!solvedToday) {
        try {
          const raw = window.localStorage.getItem("apex.puzzle.streak");
          const prev = raw ? (JSON.parse(raw) as { count?: number; last?: string }) : { count: 0, last: "" };
          const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
          const next = {
            count: prev.last === yesterday ? (prev.count ?? 0) + 1 : 1,
            last: todayKey(),
          };
          window.localStorage.setItem("apex.puzzle.streak", JSON.stringify(next));
          window.localStorage.setItem("apex.puzzle.solved", todayKey());
          setStreak(next.count);
          setSolvedToday(true);
          recordQuest({ puzzle: true });
        } catch {
          // ignore
        }
      }
      setMessage({
        tone: "ok",
        text: `Solved in ${m}:${String(s).padStart(2, "0")}. ${hintUsed ? "You used a hint." : "Clean run."}`,
      });
    },
    [elapsed, hintUsed, number, puzzle.shareTag, solvedToday, startedAt],
  );

  const matches = (move: Move, expected: PuzzleMove, size: number) =>
    squareName(move.from, size) === expected.from &&
    squareName(move.to, size) === expected.to;

  const handleMove = (move: Move) => {
    if (phase === "solved" || phase === "reply") return;
    if (!startedAt) setStartedAt(Date.now());
    if (phase === "key") {
      if (!matches(move, puzzle.key, state.size)) {
        setMessage({ tone: "bad", text: "That is not the right first move. Reset and look for a check or a capture." });
        return;
      }
      const applied = applyLegalMove(state, move);
      if (!applied) return;
      setState(applied.state);
      setPhase("reply");
      setMessage({ tone: "info", text: "Key move found. The defender must answer…" });
      const run = runRef.current;
      window.setTimeout(() => {
        if (runRef.current !== run) return;
        let def = puzzle.defense;
        let after = applyLegalMove(applied.state, puzzleMove(def, applied.state.size));
        if (!after) {
          const fallback = generateLegalMoves(applied.state, applied.state.turn)[0];
          if (fallback) {
            def = { from: squareName(fallback.from, applied.state.size), to: squareName(fallback.to, applied.state.size) };
            after = applyLegalMove(applied.state, fallback);
          }
        }
        if (after) setState(after.state);
        setPhase("mate");
        setMessage({ tone: "info", text: "Now deliver mate." });
      }, 700);
      return;
    }
    // mate phase
    const applied = applyLegalMove(state, move);
    if (!applied) return;
    if (applied.state.status.type === "checkmate" && applied.state.status.winner === "w") {
      solve(applied.state);
    } else {
      setMessage({ tone: "bad", text: "That move does not mate. Find the finisher." });
    }
  };

  const share = useCallback(async () => {
    if (!shareText) return;
    const ok = await copyText(shareText);
    showToast(ok ? "Scorecard copied." : "Could not copy. Select the text below.");
    setMessage(ok ? { tone: "ok", text: "Scorecard copied to your clipboard." } : message);
  }, [message, shareText, showToast]);

  const timeLabel = `${Math.floor(elapsed / 60000)}:${String(Math.floor((elapsed / 1000) % 60)).padStart(2, "0")}`;

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Daily training</div>
          <h1 className="page-title">Daily puzzle</h1>
          <p className="page-sub">
            One puzzle a day on a special board. Find the mate and keep your streak.
          </p>
        </div>
        <div className="row gap-8 wrap">
          <span className="chip chip-green">Daily #{number}</span>
          <span className="chip">{info.name}</span>
          <span className="chip chip-orange">
            <Icon name="flame" size={12} /> {streak} day streak
          </span>
          <Link href="/puzzles/rush" className="btn btn-secondary btn-sm">
            <Icon name="bolt" size={14} /> Puzzle Rush
          </Link>
        </div>
      </div>

      <div className="puzzle-grid">
        <div className="puzzle-board">
          <Board
            state={state}
            orientation="w"
            movable={phase === "key" || phase === "mate" ? "w" : null}
            onMove={handleMove}
            theme={settings.theme}
            showCoordinates={settings.coordinates}
            showLegal={settings.legalMoves}
            animations={settings.animations}
            interactive={phase === "key" || phase === "mate"}
            lastMove={
              state.moves.length
                ? { from: state.moves[state.moves.length - 1].move.from, to: state.moves[state.moves.length - 1].move.to }
                : null
            }
          />
          <div className="board-caption">
            <span>
              <i className="turn-dot" />
              {phase === "key"
                ? "White to move · mate in 2"
                : phase === "reply"
                  ? "Defender is replying…"
                  : phase === "mate"
                    ? "White to move · find mate"
                    : "Solved. Share the scorecard."}
            </span>
            <span>{puzzle.mode === "shrink" ? "10×10 shrinking board" : "8×8 board"}</span>
          </div>
        </div>

        <div className="puzzle-side">
          <div className="streak-box">
            <div className="streak-flame">
              <Icon name="flame" size={22} />
            </div>
            <div>
              <div className="streak-num">{streak}</div>
              <div className="small muted">day streak</div>
            </div>
            <div style={{ marginLeft: "auto", textAlign: "right" }}>
              <div className="small muted">Timer</div>
              <div style={{ fontSize: 20, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{timeLabel}</div>
            </div>
          </div>

          <div className="card card-pad">
            <div className="eyebrow" style={{ marginBottom: 4 }}>
              {info.name}
            </div>
            <h2 style={{ fontSize: 20, marginBottom: 4 }}>{puzzle.name}</h2>
            <p className="small muted" style={{ marginBottom: 12 }}>
              {puzzle.subtitle}
            </p>
            {message ? (
              <div className={`puzzle-status ${message.tone}`}>{message.text}</div>
            ) : (
              <div className="puzzle-status info">
                White moves first. The defender answers with the strongest reply. Deliver mate on your second
                move.
              </div>
            )}
            {hintUsed && phase !== "solved" && (
              <div className="puzzle-status info" style={{ marginTop: 8 }}>
                Hint: start with the piece on <b>{puzzle.hint}</b>.
              </div>
            )}
            <div className="row gap-8" style={{ marginTop: 12 }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setHintUsed(true);
                  setMessage({ tone: "info", text: `Look at the piece on ${puzzle.hint}.` });
                }}
                disabled={phase === "solved"}
              >
                <Icon name="eye" size={14} /> Hint
              </button>
              <button className="btn btn-ghost btn-sm" onClick={reset}>
                <Icon name="reset" size={14} /> Reset
              </button>
              {phase === "solved" && (
                <button className="btn btn-primary btn-sm" onClick={share}>
                  <Icon name="share" size={14} /> Share Result
                </button>
              )}
            </div>
            {phase === "solved" && shareText && (
              <div className="panel" style={{ marginTop: 12, padding: 10, fontSize: 12, color: "#cfc9c0", wordBreak: "break-word" }}>
                {shareText}
              </div>
            )}
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 8 }}>
              Puzzle rules
            </div>
            <p className="small muted">
              {puzzle.mode === "shrink"
                ? "Void tiles block sliding pieces. The core board is 8×8 inside a collapsed 10×10 arena."
                : "White has a fused piece. Absorbed movement is live, so the mating net may use a knight hop from a rook or bishop."}{" "}
              Mate must be forced against every defence.
            </p>
            <div className="row gap-8" style={{ marginTop: 12 }}>
              <Link href="/" className="btn btn-secondary btn-sm">
                <Icon name="play" size={14} /> Play a game
              </Link>
              <Link href="/leaderboard" className="btn btn-ghost btn-sm">
                Leaderboard
              </Link>
            </div>
          </div>

          <div className="row gap-8" style={{ justifyContent: "center" }}>
            <span className={`chip ${solvedToday ? "chip-green" : ""}`}>
              {solvedToday ? "Solved today" : "Not solved yet"}
            </span>
            {hintUsed && <span className="chip chip-orange">Hint used</span>}
          </div>
        </div>
      </div>
    </>
  );
}
