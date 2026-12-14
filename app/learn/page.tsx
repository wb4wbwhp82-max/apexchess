"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Board } from "@/components/Board";
import { Icon } from "@/components/Icon";
import { PieceSvg } from "@/components/Pieces";
import { useSettings } from "@/components/Providers";
import { applyLegalMove, squareName } from "@/lib/engine/engine";
import { GameState, KIND_LABEL, Move } from "@/lib/engine/types";
import { LESSONS } from "@/lib/learn";
import { playSound } from "@/lib/client/sound";

const STORAGE_KEY = "apex.learn.v1";

type Message = { tone: "ok" | "bad"; text: string } | null;

export default function LearnPage() {
  const { settings } = useSettings();
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<GameState>(() => LESSONS[0].build());
  const [message, setMessage] = useState<Message>(null);
  const [solved, setSolved] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const railRef = useRef<HTMLDivElement>(null);
  const lesson = LESSONS[index];

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { completed?: unknown };
      if (Array.isArray(parsed.completed)) {
        const ids = parsed.completed.filter((id): id is string => typeof id === "string");
        setDone(ids);
        const first = LESSONS.findIndex((item) => !ids.includes(item.id));
        if (first > 0) setIndex(first);
      }
    } catch {
      // A broken save should not block the lessons.
    }
  }, []);

  useEffect(() => {
    setState(LESSONS[index].build());
    setMessage(null);
    setSolved(false);
  }, [index]);

  useEffect(() => {
    const active = railRef.current?.querySelector<HTMLElement>(".learn-step.active");
    active?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [index]);

  const markDone = useCallback((id: string) => {
    setDone((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ completed: next }));
      } catch {
        // Progress is a convenience. The lesson still works without storage.
      }
      return next;
    });
  }, []);

  const goTo = useCallback((next: number) => {
    setIndex(Math.max(0, Math.min(LESSONS.length - 1, next)));
  }, []);

  const handleMove = (move: Move) => {
    const task = lesson.task;
    if (!task || solved) return;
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
    markDone(lesson.id);
    playSound("win");
  };

  const next = () => {
    if (!lesson.task || solved) markDone(lesson.id);
    if (index < LESSONS.length - 1) goTo(index + 1);
  };

  const completed = LESSONS.filter((item) => done.includes(item.id)).length;
  const percent = Math.round((completed / LESSONS.length) * 100);
  const canMove = !!lesson.task && !solved;

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Learn chess</div>
          <h1 className="page-title">Start from the first move</h1>
          <p className="page-sub">
            Short, simple lessons. Try one task on each board. Then play your first full game.
          </p>
        </div>
        <div className="row gap-8 wrap">
          <span className="chip chip-green">
            <Icon name="check" size={12} /> {completed}/{LESSONS.length} complete
          </span>
          <span className="chip">
            <Icon name="info" size={12} /> No rating change
          </span>
        </div>
      </div>

      <div className="learn-progress" aria-label={`${completed} of ${LESSONS.length} lessons complete`}>
        <span style={{ width: `${percent}%` }} />
      </div>

      <div className="learn-rail" ref={railRef}>
        {LESSONS.map((item, i) => (
          <button
            key={item.id}
            className={`learn-step${i === index ? " active" : ""}${done.includes(item.id) ? " done" : ""}`}
            onClick={() => goTo(i)}
            aria-current={i === index ? "step" : undefined}
          >
            <span className="learn-step-num">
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
            movable={canMove ? "w" : null}
            onMove={handleMove}
            theme={settings.theme}
            showCoordinates
            showLegal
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
          <div className="board-caption">
            <span>
              <i className="turn-dot" />
              {lesson.task
                ? solved
                  ? "Task complete"
                  : "Your turn · follow the task"
                : "Demo board · look at the squares"}
            </span>
            <span>
              {lesson.piece ? `${KIND_LABEL[lesson.piece]} lesson` : `Lesson ${index + 1} of ${LESSONS.length}`}
            </span>
          </div>
        </div>

        <div className="puzzle-side">
          <div className="card card-pad learn-card">
            <div className="eyebrow">Lesson {index + 1} · {lesson.kicker}</div>
            <div className="learn-title-row">
              {lesson.piece && (
                <span className="learn-piece">
                  <PieceSvg kind={lesson.piece} color="w" />
                </span>
              )}
              <h2>{lesson.title}</h2>
            </div>

            {lesson.body.map((text) => (
              <p key={text} className="learn-paragraph">
                {text}
              </p>
            ))}

            {lesson.rules && (
              <div className="learn-rules">
                {lesson.rules.map((rule) => (
                  <div className="learn-rule" key={rule.title}>
                    <b>{rule.title}</b>
                    <span>{rule.body}</span>
                  </div>
                ))}
              </div>
            )}

            {lesson.task && (
              <div className={`learn-task${message ? ` ${message.tone}` : ""}`}>
                <span className="learn-task-label">
                  {solved ? "Task complete" : "Your move"}
                </span>
                <p>
                  <b>{lesson.task.prompt}</b>
                </p>
                {!message && !solved && (
                  <ol className="learn-howto">
                    <li>Tap or click your piece.</li>
                    <li>Tap or click the square with the dot or ring.</li>
                    {lesson.task.promo && <li>Choose the queen when the board asks.</li>}
                  </ol>
                )}
                {message && <p className="learn-task-msg">{message.text}</p>}
                {solved && (
                  <span className="learn-done">
                    <Icon name="check" size={13} /> Well done
                  </span>
                )}
              </div>
            )}

            <div className="learn-tip">
              <Icon name="spark" size={14} />
              <span>{lesson.tip}</span>
            </div>

            {lesson.cta && (
              <Link
                className="btn btn-primary btn-block"
                href={lesson.cta.href}
                onClick={() => markDone(lesson.id)}
              >
                {lesson.cta.label} <Icon name="chevronRight" size={15} />
              </Link>
            )}

            <div className="learn-actions">
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => goTo(index - 1)}
                disabled={index === 0}
              >
                <Icon name="chevronLeft" size={14} /> Back
              </button>
              {index < LESSONS.length - 1 ? (
                <button className="btn btn-primary btn-sm" onClick={next}>
                  Next lesson <Icon name="chevronRight" size={14} />
                </button>
              ) : (
                <span className="small muted">Course complete</span>
              )}
            </div>

            {completed > 0 && (
              <button
                className="learn-reset"
                onClick={() => {
                  setDone([]);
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
