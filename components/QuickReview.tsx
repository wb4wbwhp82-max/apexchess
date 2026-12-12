"use client";

import { useEffect, useMemo, useState } from "react";
import { Board } from "./Board";
import { CoachCard } from "./CoachCard";
import { Icon } from "./Icon";
import { MoveList } from "./MoveList";
import { useSettings } from "./Providers";
import { GameController } from "@/lib/client/gameController";
import { bestMoment, coachTalk, findKeyMoments } from "@/lib/client/coach";

export function QuickReview({ controller }: { controller: GameController }) {
  const { settings } = useSettings();
  const frames = controller.frames;
  const game = controller.game;
  const latest = game.state.moves.length;
  const [ply, setPly] = useState(latest);

  useEffect(() => {
    setPly((p) => (p > latest ? latest : p));
  }, [latest]);

  const moments = useMemo(() => findKeyMoments(frames), [frames]);
  const highlights = useMemo(() => moments.slice(-16).reverse(), [moments]);
  const myColor = game.you ?? "w";
  const pick = useMemo(() => bestMoment(moments, myColor), [moments, myColor]);
  const outcome: "win" | "loss" | "draw" =
    !game.result || game.result.winner === null
      ? "draw"
      : game.result.winner === myColor
        ? "win"
        : "loss";
  const talk = useMemo(
    () =>
      coachTalk({
        outcome,
        name: game.players[myColor].name,
        reason: game.result?.reason ?? "",
        color: myColor,
        moves: game.state.moves,
        moments,
        seed: game.id,
        coach: settings.coach,
      }),
    [outcome, game.players, myColor, game.result?.reason, game.state.moves, moments, game.id, settings.coach],
  );

  const state = useMemo(() => {
    const candidates = frames.filter((f) => f.moves.length <= ply);
    if (!candidates.length) return frames[0] ?? game.state;
    return candidates[candidates.length - 1];
  }, [frames, game.state, ply]);

  const moves = game.state.moves;
  const stats = useMemo(
    () => ({
      captures: moves.filter((m) => m.captured).length,
      checks: moves.filter((m) => m.check).length,
      fusions: moves.filter((m) => m.absorbed).length,
      collapses: moves.filter((m) => m.collapsed).length,
      promos: moves.filter((m) => m.move.promo).length,
    }),
    [moves],
  );

  const next = () => setPly((p) => Math.min(latest, p + 1));
  const prev = () => setPly((p) => Math.max(0, p - 1));

  return (
    <div className="review-wrap">
      <CoachCard
        mode="strip"
        mood={outcome}
        line={talk.review}
        moment={pick}
        onJump={pick ? () => setPly(pick.ply) : undefined}
      />
      <div className="row between wrap gap-8" style={{ marginBottom: 10 }}>
        <div>
          <div className="card-title">Quick review</div>
          <p className="small muted" style={{ marginTop: 2 }}>
            The big moments and the final board.
          </p>
        </div>
        <span className="chip">
          <Icon name="eye" size={12} /> Move {ply} / {latest}
        </span>
      </div>

      <div className="review-grid">
        <div>
          <Board
            state={state}
            orientation={game.you ?? "w"}
            movable={null}
            theme={settings.theme}
            showCoordinates={false}
            showLegal={false}
            animations={false}
            interactive={false}
            lastMove={
              state.moves.length
                ? {
                    from: state.moves[state.moves.length - 1].move.from,
                    to: state.moves[state.moves.length - 1].move.to,
                  }
                : null
            }
          />
          <div className="review-controls">
            <button className="icon-btn" onClick={() => setPly(0)} aria-label="Start">
              <Icon name="first" size={15} />
            </button>
            <button className="icon-btn" onClick={prev} aria-label="Previous move">
              <Icon name="chevronLeft" size={15} />
            </button>
            <span className="review-count">
              {ply} / {latest}
            </span>
            <button className="icon-btn" onClick={next} aria-label="Next move">
              <Icon name="chevronRight" size={15} />
            </button>
            <button className="icon-btn" onClick={() => setPly(latest)} aria-label="End">
              <Icon name="last" size={15} />
            </button>
          </div>
        </div>

        <div className="stack gap-10" style={{ minWidth: 0 }}>
          <div className="review-stats">
            <Stat label="Captures" value={stats.captures} />
            <Stat label="Checks" value={stats.checks} />
            <Stat label="Fusions" value={stats.fusions} />
            <Stat label="Collapses" value={stats.collapses} />
            <Stat label="Promotions" value={stats.promos} />
          </div>

          <div className="stack gap-4">
            <span className="card-title" style={{ fontSize: 12 }}>
              Key moments
            </span>
            {highlights.length === 0 && (
              <div className="empty-moves" style={{ padding: 14 }}>
                A quiet game. Use the controls to step through the moves.
              </div>
            )}
            <div className="review-list">
              {highlights.map((h) => (
                <button
                  key={h.ply}
                  className={`review-item${h.ply === ply ? " active" : ""}`}
                  onClick={() => setPly(h.ply)}
                >
                  <span className="review-num">{h.ply}</span>
                  <span className="review-san">{h.san}</span>
                  <span className="review-tags">
                    {h.tags.map((t) => (
                      <span key={t} className="review-tag">
                        {t}
                      </span>
                    ))}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <MoveList
            moves={moves}
            currentPly={ply}
            onSelect={setPly}
            controls={false}
            height={150}
            emptyText="No moves."
          />
          {controller.frames.length < moves.length + 1 && moves.length > 0 && (
            <p className="small muted">
              This is an old game. Some moves may not replay exactly.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="review-stat">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}
