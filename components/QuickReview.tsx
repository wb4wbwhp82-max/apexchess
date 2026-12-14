"use client";

import { useEffect, useMemo, useState } from "react";
import { Board } from "./Board";
import { CoachCard } from "./CoachCard";
import { Icon } from "./Icon";
import { MoveList } from "./MoveList";
import { useSettings } from "./Providers";
import { GameController } from "@/lib/client/gameController";
import { bestMoment, coachTalk, findKeyMoments } from "@/lib/client/coach";
import { useReviewWorker } from "@/lib/client/useReviewWorker";
import { Move } from "@/lib/engine/types";

interface MistakeRow {
  ply: number;
  color: "w" | "b";
  playedSan: string;
  bestSan: string;
  bestMove: Move;
  loss: number;
}

export function QuickReview({ controller }: { controller: GameController }) {
  const { settings } = useSettings();
  const frames = controller.frames;
  const game = controller.game;
  const latest = game.state.moves.length;
  const [ply, setPly] = useState(latest);
  const review = useReviewWorker();
  const [checking, setChecking] = useState(false);
  const [progress, setProgress] = useState("");
  const [mistakes, setMistakes] = useState<MistakeRow[] | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewPly, setReviewPly] = useState<number | null>(null);
  const [reviewBest, setReviewBest] = useState<{ from: number; to: number } | null>(null);

  useEffect(() => {
    setPly((p) => (p > latest ? latest : p));
  }, [latest]);

  useEffect(() => {
    setMistakes(null);
    setReviewError(null);
    setProgress("");
    setChecking(false);
    setReviewPly(null);
    setReviewBest(null);
  }, [game.id]);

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

  const goTo = (nextPly: number) => {
    setPly(nextPly);
    setReviewPly(null);
    setReviewBest(null);
  };
  const next = () => goTo(Math.min(latest, ply + 1));
  const prev = () => goTo(Math.max(0, ply - 1));

  const checkMistakes = async () => {
    if (checking) return;
    setChecking(true);
    setMistakes(null);
    setReviewError(null);
    setReviewPly(null);
    setReviewBest(null);
    setProgress("");

    const picks = moments
      .filter((m) => m.color === myColor && m.ply > 0 && m.ply < latest)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
    if (!picks.length) {
      setMistakes([]);
      setChecking(false);
      return;
    }

    const rows: MistakeRow[] = [];
    for (let i = 0; i < picks.length; i++) {
      setProgress(`Checking move ${i + 1} of ${picks.length}…`);
      const moment = picks[i];
      const before = frames.find((f) => f.moves.length === moment.ply - 1);
      const after = frames.find((f) => f.moves.length === moment.ply);
      const played = after?.moves[after.moves.length - 1];
      if (!before || !played) continue;
      const result = await review(before, played.move, 350);
      if (!result) {
        setReviewError("The engine could not check this game. Try again.");
        break;
      }
      rows.push({
        ply: moment.ply,
        color: myColor,
        playedSan: result.playedSan || played.san,
        bestSan: result.bestSan,
        bestMove: result.bestMove,
        loss: result.loss,
      });
    }

    rows.sort((a, b) => b.loss - a.loss);
    setMistakes(rows);
    setProgress("");
    setChecking(false);
  };

  const worstLoss = mistakes && mistakes.length ? mistakes[0].loss : 0;

  return (
    <div className="review-wrap">
      <CoachCard
        mode="strip"
        mood={outcome}
        line={talk.review}
        moment={pick}
        onJump={pick ? () => goTo(pick.ply) : undefined}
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
            hintMove={reviewPly !== null && ply === reviewPly ? reviewBest : null}
          />
          <div className="review-controls">
            <button className="icon-btn" onClick={() => goTo(0)} aria-label="Start">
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
            <button className="icon-btn" onClick={() => goTo(latest)} aria-label="End">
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
                  onClick={() => goTo(h.ply)}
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

          <div className="review-engine">
            <div className="row between wrap gap-8">
              <div>
                <span className="card-title" style={{ fontSize: 12 }}>
                  Engine check
                </span>
                <p className="small muted" style={{ marginTop: 2 }}>
                  Find the moves that cost you the most.
                </p>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => void checkMistakes()}
                disabled={checking}
              >
                <Icon name="spark" size={14} />
                {checking ? "Checking…" : "Check my mistakes"}
              </button>
            </div>

            {checking && (
              <div className="review-engine-note">{progress || "Starting the engine…"}</div>
            )}
            {reviewError && <div className="review-engine-note bad">{reviewError}</div>}
            {mistakes && mistakes.length === 0 && !reviewError && (
              <div className="review-engine-note good">
                No key moments to check. That is a steady game.
              </div>
            )}
            {mistakes && mistakes.length > 0 && (
              <>
                {worstLoss < 30 && (
                  <div className="review-engine-note good">
                    No big mistakes in these moments. Well played.
                  </div>
                )}
                <div className="review-engine-list">
                  {mistakes.map((row) => (
                    <button
                      key={row.ply}
                      className={`review-engine-row${reviewPly === Math.max(0, row.ply - 1) ? " active" : ""}`}
                      onClick={() => {
                        const before = Math.max(0, row.ply - 1);
                        setPly(before);
                        setReviewPly(before);
                        setReviewBest({ from: row.bestMove.from, to: row.bestMove.to });
                      }}
                      title={
                        row.loss >= 30
                          ? `About ${(row.loss / 100).toFixed(1)} pawns better with ${row.bestSan || "another move"}`
                          : "A good move"
                      }
                    >
                      <span className="review-engine-move">
                        {Math.ceil(row.ply / 2)}
                        {row.color === "w" ? "." : "…"}
                      </span>
                      <span className="review-engine-played">{row.playedSan}</span>
                      <span className="review-engine-best">best {row.bestSan || "—"}</span>
                      <span className={`review-engine-loss${row.loss >= 100 ? " bad" : ""}`}>
                        {row.loss >= 15 ? `-${(row.loss / 100).toFixed(1)}` : "ok"}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="small muted" style={{ marginTop: 8 }}>
                  Tap a row to see the suggested move. Pawns are a rough guide.
                </p>
              </>
            )}
          </div>

          <MoveList
            moves={moves}
            currentPly={ply}
            onSelect={goTo}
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
