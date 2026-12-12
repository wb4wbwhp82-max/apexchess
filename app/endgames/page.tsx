"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Board } from "@/components/Board";
import { Icon } from "@/components/Icon";
import { useSettings } from "@/components/Providers";
import { applyLegalMove, squareName } from "@/lib/engine/engine";
import { GameState, Move } from "@/lib/engine/types";
import { ENDGAMES } from "@/lib/endgames";
import { playSound } from "@/lib/client/sound";
import styles from "./endgames.module.css";

const STORAGE_KEY = "apex.endgames.v1";

type Message = { tone: "ok" | "bad"; text: string } | null;

export default function EndgamesPage() {
  const { settings } = useSettings();
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<GameState>(() => ENDGAMES[0].build());
  const [message, setMessage] = useState<Message>(null);
  const [solved, setSolved] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const drill = ENDGAMES[index];

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { completed?: unknown };
      if (Array.isArray(parsed.completed)) {
        const ids = parsed.completed.filter((id): id is string => typeof id === "string");
        setDone(ids);
        const first = ENDGAMES.findIndex((item) => !ids.includes(item.id));
        if (first > 0) setIndex(first);
      }
    } catch {
      // A broken save should not block the drills.
    }
  }, []);

  useEffect(() => {
    setState(ENDGAMES[index].build());
    setMessage(null);
    setSolved(false);
  }, [index]);

  const markDone = useCallback((id: string) => {
    setDone((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ completed: next }));
      } catch {
        // Progress is optional. The drill still works.
      }
      return next;
    });
  }, []);

  const goTo = useCallback((next: number) => {
    setIndex(Math.max(0, Math.min(ENDGAMES.length - 1, next)));
  }, []);

  const handleMove = (move: Move) => {
    const task = drill.task;
    if (solved) return;
    const applied = applyLegalMove(state, move);
    if (!applied) return;

    const mate =
      !!task.mate &&
      applied.state.status.type === "checkmate" &&
      applied.state.status.winner === "w";
    const target =
      !!task.from &&
      !!task.to &&
      squareName(move.from, state.size) === task.from &&
      squareName(move.to, state.size) === task.to &&
      (!task.promo || applied.record.move.promo === task.promo);

    if (!mate && !target) {
      setMessage({ tone: "bad", text: task.fail });
      playSound("notify");
      return;
    }

    setState(applied.state);
    setSolved(true);
    setMessage({ tone: "ok", text: task.success });
    markDone(drill.id);
    playSound("win");
  };

  const completed = ENDGAMES.filter((item) => done.includes(item.id)).length;
  const percent = Math.round((completed / ENDGAMES.length) * 100);

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Endgame trainer</div>
          <h1 className="page-title">Finish the game</h1>
          <p className="page-sub">
            Four short drills for the end of a game. Try the task on each board.
          </p>
        </div>
        <div className="row gap-8 wrap">
          <span className="chip chip-green">
            <Icon name="check" size={12} /> {completed}/{ENDGAMES.length} complete
          </span>
          <Link href="/train" className="btn btn-ghost btn-sm">
            <Icon name="book" size={14} /> All training
          </Link>
        </div>
      </div>

      <div className={styles.progress} aria-label={`${completed} of ${ENDGAMES.length} drills complete`}>
        <span style={{ width: `${percent}%` }} />
      </div>

      <div className={styles.rail}>
        {ENDGAMES.map((item, i) => (
          <button
            key={item.id}
            className={`${styles.step}${i === index ? ` ${styles.active}` : ""}${done.includes(item.id) ? ` ${styles.done}` : ""}`}
            onClick={() => goTo(i)}
            aria-current={i === index ? "step" : undefined}
          >
            <span className={styles.num}>
              {done.includes(item.id) ? <Icon name="check" size={12} /> : i + 1}
            </span>
            <span>{item.title}</span>
          </button>
        ))}
      </div>

      <div className="puzzle-grid">
        <div className="puzzle-board">
          <Board
            state={state}
            orientation="w"
            movable={solved ? null : "w"}
            onMove={handleMove}
            theme={settings.theme}
            showCoordinates={settings.coordinates}
            showLegal
            animations={settings.animations}
            interactive={!solved}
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
              <i className="turn-dot" />
              {solved ? "Drill complete" : "White to move · follow the task"}
            </span>
            <span>
              Drill {index + 1} of {ENDGAMES.length}
            </span>
          </div>
        </div>

        <div className="puzzle-side">
          <div className="card card-pad">
            <div className="eyebrow">{drill.kicker} drill</div>
            <div className={styles.titleRow}>
              <span className={styles.icon}>
                <Icon
                  name={drill.kicker === "Mate" ? "crown" : drill.kicker === "Pawn" ? "spark" : "target"}
                  size={22}
                />
              </span>
              <h2>{drill.title}</h2>
            </div>
            <p className="small muted" style={{ lineHeight: 1.55 }}>
              {drill.body}
            </p>

            <div className={`${styles.task}${message ? ` ${styles[message.tone]}` : ""}`}>
              <span className={styles.label}>{solved ? "Drill complete" : "Your move"}</span>
              <p className={styles.prompt}>
                <b>{drill.task.prompt}</b>
              </p>
              {!message && !solved && (
                <ol className={styles.howto}>
                  <li>Tap or click your piece.</li>
                  <li>Tap or click the square with the dot or ring.</li>
                  {drill.task.promo && <li>Choose the queen when the board asks.</li>}
                </ol>
              )}
              {message && <p className={styles.msg}>{message.text}</p>}
              {solved && (
                <span className={styles.doneMark}>
                  <Icon name="check" size={13} /> Well done
                </span>
              )}
            </div>

            <div className={styles.tip}>
              <Icon name="spark" size={14} />
              <span>{drill.tip}</span>
            </div>

            <div className={styles.actions}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => goTo(index - 1)}
                disabled={index === 0}
              >
                <Icon name="chevronLeft" size={14} /> Back
              </button>
              {index < ENDGAMES.length - 1 ? (
                <button className="btn btn-primary btn-sm" onClick={() => goTo(index + 1)}>
                  Next drill <Icon name="chevronRight" size={14} />
                </button>
              ) : (
                <Link href="/train" className="btn btn-primary btn-sm">
                  All training <Icon name="chevronRight" size={14} />
                </Link>
              )}
            </div>

            {completed > 0 && (
              <button
                className={styles.reset}
                onClick={() => {
                  setDone([]);
                  setSolved(false);
                  setMessage(null);
                  setState(drill.build());
                  try {
                    window.localStorage.removeItem(STORAGE_KEY);
                  } catch {
                    // ignore
                  }
                }}
              >
                Reset progress
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
