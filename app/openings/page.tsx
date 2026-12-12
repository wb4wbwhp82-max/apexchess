"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Board } from "@/components/Board";
import { Icon } from "@/components/Icon";
import { useSettings } from "@/components/Providers";
import { applyLegalMove, createState, squareName } from "@/lib/engine/engine";
import { GameState, Move } from "@/lib/engine/types";
import { OPENINGS, OpeningCourse, openingById } from "@/lib/openings";
import { playSound } from "@/lib/client/sound";
import styles from "./openings.module.css";

const STORAGE_KEY = "apex.openings.v1";

function squareIndex(name: string): number {
  return (Number(name.slice(1)) - 1) * 8 + name.charCodeAt(0) - 97;
}

/** Rebuild the position from the start of the line. */
function stateAt(course: OpeningCourse, upto: number): GameState {
  let state = createState("standard");
  for (let i = 0; i < upto; i++) {
    const move = course.moves[i];
    const applied = applyLegalMove(state, {
      from: squareIndex(move.from),
      to: squareIndex(move.to),
    });
    if (!applied) break;
    state = applied.state;
  }
  return state;
}

type Message = { tone: "ok" | "bad"; text: string } | null;

export default function OpeningsPage() {
  const { settings } = useSettings();
  const [courseId, setCourseId] = useState(OPENINGS[0].id);
  const [ply, setPly] = useState(0);
  const [message, setMessage] = useState<Message>(null);
  const [done, setDone] = useState<string[]>([]);

  const course = useMemo(() => openingById(courseId), [courseId]);
  const state = useMemo(() => stateAt(course, ply), [course, ply]);
  const current = course.moves[ply];
  const complete = ply >= course.moves.length;
  const progress = Math.round((Math.min(ply, course.moves.length) / course.moves.length) * 100);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { completed?: unknown };
      if (Array.isArray(parsed.completed)) {
        setDone(parsed.completed.filter((id): id is string => typeof id === "string"));
      }
    } catch {
      // Progress is optional.
    }
  }, []);

  const markDone = useCallback((id: string) => {
    setDone((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ completed: next }));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (complete) markDone(course.id);
  }, [complete, course.id, markDone]);

  // The other side plays its book move after a short pause.
  useEffect(() => {
    if (complete || !current || current.actor !== "book") return;
    const timer = window.setTimeout(() => setPly((p) => p + 1), 700);
    return () => window.clearTimeout(timer);
  }, [complete, current]);

  const selectCourse = (id: string) => {
    if (id === courseId) return;
    setCourseId(id);
    setPly(0);
    setMessage(null);
  };

  const reset = () => {
    setPly(0);
    setMessage(null);
  };

  const onMove = (move: Move) => {
    if (!current || complete || current.actor !== "you") return;
    const applied = applyLegalMove(state, move);
    if (!applied) return;
    const from = squareName(move.from, state.size);
    const to = squareName(move.to, state.size);
    if (from !== current.from || to !== current.to) {
      setMessage({ tone: "bad", text: `Try the book move: ${current.san}.` });
      playSound("notify");
      return;
    }
    setMessage(null);
    setPly((p) => p + 1);
    playSound(applied.record.captured ? "capture" : "move");
  };

  const rows = [];
  for (let i = 0; i < course.moves.length; i += 2) {
    rows.push({
      number: i / 2 + 1,
      white: course.moves[i],
      black: course.moves[i + 1],
      whiteIndex: i,
      blackIndex: i + 1,
    });
  }

  const caption = complete
    ? "Line complete"
    : current?.actor === "book"
      ? `Book reply: ${current.san}`
      : `Your move: ${current?.san}`;

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Training</div>
          <h1 className="page-title">Opening trainer</h1>
          <p className="page-sub">
            Learn three simple openings, one move at a time. You play your moves, and the trainer plays the
            replies.
          </p>
        </div>
        <Link href="/train" className="btn btn-secondary btn-sm">
          <Icon name="book" size={14} /> All training
        </Link>
      </div>

      <div className={styles.courseGrid}>
        {OPENINGS.map((item) => (
          <button
            key={item.id}
            className={`${styles.courseCard}${item.id === course.id ? ` ${styles.active}` : ""}`}
            onClick={() => selectCourse(item.id)}
            aria-pressed={item.id === course.id}
          >
            <span className={styles.courseTop}>
              <span className={styles.courseName}>{item.name}</span>
              {done.includes(item.id) && (
                <span className={styles.doneMark} title="Completed">
                  <Icon name="check" size={12} />
                </span>
              )}
            </span>
            <span className={styles.side}>You play {item.side}</span>
            <span className={styles.tag}>{item.tagline}</span>
          </button>
        ))}
      </div>

      <div className="puzzle-grid">
        <div className="puzzle-board">
          <Board
            state={state}
            orientation={course.color}
            movable={current?.actor === "you" ? course.color : null}
            onMove={onMove}
            theme={settings.theme}
            showCoordinates
            showLegal
            animations={settings.animations}
            interactive={!!current && current.actor === "you"}
            lastMove={
              state.moves.length
                ? {
                    from: state.moves[state.moves.length - 1].move.from,
                    to: state.moves[state.moves.length - 1].move.to,
                  }
                : null
            }
          />
          <div className="board-caption">
            <span>
              <i className="turn-dot" /> {caption}
            </span>
            <span>
              {course.name} · You play {course.side}
            </span>
          </div>
        </div>

        <div className="puzzle-side">
          <div className="card card-pad">
            <div className="eyebrow">Your opening</div>
            <div className={styles.titleRow}>
              <h2>{course.name}</h2>
              <span className="chip chip-green">You play {course.side}</span>
            </div>
            <p className="small muted">{course.idea}</p>

            <div className={styles.progress}>
              <span style={{ width: `${progress}%` }} />
            </div>
            <div className={styles.progressText}>
              {Math.min(ply, course.moves.length)} / {course.moves.length} moves
            </div>

            {complete ? (
              <div className="puzzle-status ok">
                Line complete. You played the main line. Reset the line to practice it again.
              </div>
            ) : (
              <div className="puzzle-status info">
                <b>
                  {current?.actor === "book" ? "Book reply" : "Your move"}: {current?.san}
                </b>
                <p className={styles.note}>{current?.note}</p>
              </div>
            )}
            {message && <div className={`puzzle-status ${message.tone}`}>{message.text}</div>}
          </div>

          <div className="card card-pad">
            <div className="card-head">
              <span className="card-title">Moves</span>
              <span className="small muted">Green = your move</span>
            </div>
            <div className={styles.moveList}>
              {rows.map((row) => (
                <div className={styles.moveRow} key={row.number}>
                  <span className={styles.moveNum}>{row.number}.</span>
                  <span
                    className={`${styles.san} ${row.white.actor === "you" ? styles.you : styles.book}${
                      row.whiteIndex === ply ? ` ${styles.current}` : ""
                    }`}
                  >
                    {row.white.san}
                  </span>
                  {row.black ? (
                    <span
                      className={`${styles.san} ${row.black.actor === "you" ? styles.you : styles.book}${
                        row.blackIndex === ply ? ` ${styles.current}` : ""
                      }`}
                    >
                      {row.black.san}
                    </span>
                  ) : (
                    <span />
                  )}
                </div>
              ))}
            </div>
            <div className={styles.actions}>
              <button className="btn btn-secondary btn-sm" onClick={reset}>
                <Icon name="reset" size={14} /> {complete ? "Play again" : "Reset line"}
              </button>
            </div>
          </div>

          <div className={styles.legend}>
            <span>
              <i className={styles.youDot} /> Your move
            </span>
            <span>
              <i className={styles.bookDot} /> Book reply
            </span>
          </div>

          <Link href="/train" className="btn btn-ghost btn-block">
            <Icon name="book" size={14} /> All training
          </Link>
        </div>
      </div>
    </>
  );
}
