"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Board } from "./Board";
import { Icon } from "./Icon";
import { MoveList } from "./MoveList";
import { PlayerBar, capturedBy } from "./PlayerBar";
import { PostGameModal } from "./PostGameModal";
import { LiveTalk } from "./LiveTalk";
import { CheckmateFx } from "./CheckmateFx";
import { Modal } from "./Modal";
import { useSession, useSettings } from "./Providers";
import { GameController } from "@/lib/client/gameController";
import { applyLegalMove, generateLegalMoves, other } from "@/lib/engine/engine";
import { Atom, Color, isShrinkMode } from "@/lib/engine/types";
import { modeInfo, BotProfile, ratingCategoryFor } from "@/lib/ai/bots";
import { AtomBadge, PieceSvg, atomName } from "./Pieces";
import { Flag } from "./Flag";
import { EMOTES } from "@/lib/emotes";

// Friend challenges end after 15 min idle (DUEL_IDLE_MS in lib/server/games.ts).
// Queue games never end for idleness. The client pings every 25s.
const DUEL_IDLE_MS = 15 * 60_000;
const DISCONNECT_WARN_MS = 45_000;

export function GameScreen({ controller, bot }: { controller: GameController; bot?: BotProfile }) {
  const game = controller.game;
  const info = modeInfo(game.mode);
  const settings = useSettings().settings;
  const { profile, refresh, applyRating } = useSession();
  const router = useRouter();

  const you = game.you;
  const [orientation, setOrientation] = useState<Color>(you ?? "w");
  const [viewPly, setViewPly] = useState(game.state.moves.length);
  const followRef = useRef(true);
  const [premove, setPremove] = useState<{ from: number; to: number } | null>(null);
  const [resignArmed, setResignArmed] = useState(false);
  const [shake, setShake] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [mateFx, setMateFx] = useState<"win" | "loss" | null>(null);
  const openedResult = useRef(false);
  const mateShown = useRef(false);
  const [pendingLeft, setPendingLeft] = useState(8);
  const [offset, setOffset] = useState(0);
  const soundLen = useRef(game.state.moves.length);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [takebackArmed, setTakebackArmed] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);
  const [autoReplay, setAutoReplay] = useState(false);
  const replayBoot = useRef(false);
  const [hintMove, setHintMove] = useState<{ from: number; to: number } | null>(null);
  const [hintText, setHintText] = useState<string | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const hintTimer = useRef<number | null>(null);
  const liveRef = useRef({ plies: game.state.moves.length, status: game.status });
  liveRef.current = { plies: game.state.moves.length, status: game.status };
  // A slow tick keeps the reconnect countdown moving between server polls.
  const [, setAwayTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setAwayTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setOrientation(you ?? "w");
  }, [you]);

  // Shared replay links open on the first position.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("review") === "1") {
      replayBoot.current = true;
      setReviewMode(true);
      setAutoReplay(false);
      setViewPly(0);
      followRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (game.rematchId) router.push(`/game/${game.rematchId}`);
  }, [game.rematchId, router]);

  useEffect(() => {
    if (game.source !== "bot") {
      setOffset(game.serverTime - Date.now());
    }
  }, [game.serverTime, game.lastAt, game.source]);

  useEffect(() => {
    if (followRef.current) setViewPly(game.state.moves.length);
  }, [game.state.moves.length]);

  const eloChange = game.you ? game.result?.elo?.[game.you] : undefined;
  const eloAfter = eloChange?.after;
  const eloBefore = eloChange?.before;
  useEffect(() => {
    if (game.status !== "over") return;
    // A local game reports its result after the board ends. Wait for that
    // answer, so a profile load with the old rating cannot win the race.
    if (game.source === "bot" && eloAfter == null) return;
    if (eloAfter != null) {
      applyRating(
        game.mode,
        eloAfter,
        eloBefore != null ? eloAfter - eloBefore : 0,
        ratingCategoryFor(game.tcId),
      );
    }
    void refresh();
    // The profile write can land just after the game view. Check once more.
    const retry = window.setTimeout(() => void refresh(), 2500);
    return () => window.clearTimeout(retry);
  }, [game.status, game.mode, game.tcId, eloAfter, eloBefore, applyRating, refresh]);

  // A hint belongs to one position only.
  useEffect(() => {
    setHintMove(null);
    setHintText(null);
    if (hintTimer.current) window.clearTimeout(hintTimer.current);
  }, [game.state.moves.length]);

  useEffect(
    () => () => {
      if (hintTimer.current) window.clearTimeout(hintTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (game.status === "over" && you && !openedResult.current && !replayBoot.current) {
      openedResult.current = true;
      const delay = game.result?.reason === "checkmate" ? 4000 : 700;
      const t = window.setTimeout(() => setResultOpen(true), delay);
      return () => window.clearTimeout(t);
    }
  }, [game.status, game.result?.reason, you]);

  useEffect(() => {
    if (game.status !== "over" || !you || mateShown.current || replayBoot.current) return;
    if (game.result?.reason !== "checkmate" || !game.result.winner) return;
    mateShown.current = true;
    const winner = game.result.winner;
    setMateFx(winner === you ? "win" : "loss");
  }, [game.status, game.result, you]);

  useEffect(() => {
    const n = game.state.moves.length;
    if (n === soundLen.current) return;
    soundLen.current = n;
    const last = game.state.moves[n - 1];
    if (last?.absorbed || last?.collapsed) {
      setShake(true);
      const t = window.setTimeout(() => setShake(false), 360);
      return () => window.clearTimeout(t);
    }
  }, [game.state.moves]);

  useEffect(() => {
    if (!premove || !you || game.status !== "active" || game.state.turn !== you) return;
    const legal = generateLegalMoves(game.state, you).find(
      (m) => m.from === premove.from && m.to === premove.to && (!m.promo || m.promo === "q"),
    );
    setPremove(null);
    if (legal) controller.playMove(legal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.state.turn, game.state.moves.length, premove, you]);

  const pending = game.state.pending;
  const myPending = pending && pending.color === you;

  useEffect(() => {
    if (!myPending) return;
    const myClock = you ? game.clocks[you] : 0;
    const left = game.initial > 0 ? myClock - (Date.now() + offset - game.lastAt) : Infinity;
    const wait = left < 12000 ? 1800 : 8000;
    setPendingLeft(Math.ceil(wait / 1000));
    const started = Date.now();
    const countdown = window.setInterval(() => {
      setPendingLeft(Math.max(0, Math.ceil((wait - (Date.now() - started)) / 1000)));
    }, 200);
    const timeout = window.setTimeout(() => controller.chooseMutation("keep"), wait);
    return () => {
      window.clearInterval(countdown);
      window.clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending?.pieceId, pending?.offeredAt, myPending, you]);

  useEffect(() => {
    if (!resignArmed) return;
    const t = window.setTimeout(() => setResignArmed(false), 3200);
    return () => window.clearTimeout(t);
  }, [resignArmed]);

  const viewState = useMemo(() => {
    const target = Math.min(viewPly, game.state.moves.length);
    const candidates = controller.frames.filter((f) => f.moves.length <= target);
    if (!candidates.length) return controller.frames[0] ?? game.state;
    candidates.sort((a, b) => b.moves.length - a.moves.length);
    return candidates[0];
  }, [controller.frames, game.state, viewPly]);

  const latest = game.state.moves.length;
  const isLatest = viewPly >= latest;

  useEffect(() => {
    if (!autoReplay || !reviewMode) return;
    if (viewPly >= latest) {
      setAutoReplay(false);
      return;
    }
    const t = window.setTimeout(() => setViewPly((v) => Math.min(latest, v + 1)), 780);
    return () => window.clearTimeout(t);
  }, [autoReplay, reviewMode, viewPly, latest]);

  useEffect(() => {
    if (!takebackArmed) return;
    const t = window.setTimeout(() => setTakebackArmed(false), 3200);
    return () => window.clearTimeout(t);
  }, [takebackArmed]);
  const selfColor: Color = you ?? orientation;
  const oppColor: Color = other(selfColor);
  const canPlay = game.status === "active" && !!you && isLatest && !controller.busy;
  const myTurn = !!you && game.state.turn === you;
  const premoveMode = canPlay && !myTurn;

  const selfCaptured = capturedBy(selfColor, game.state.moves);
  const oppCaptured = capturedBy(oppColor, game.state.moves);
  const botColor: Color | null = game.players.w.kind === "bot" ? "w" : game.players.b.kind === "bot" ? "b" : null;

  // Show the warning after the opponent misses a ping. In a friend game, a
  // side that never opened the board is idle from the moment the game began.
  const duelIdle = game.source === "duel";
  const oppPing = you && game.presence ? game.presence[oppColor] ?? 0 : 0;
  const oppJoined = oppPing > 0;
  const oppPresence = oppPing || (you && duelIdle ? game.createdAt : 0);
  const oppAwayMs = oppPresence ? Date.now() + offset - oppPresence : 0;
  const oppGone =
    game.status === "active" &&
    !!you &&
    game.source !== "bot" &&
    oppAwayMs > DISCONNECT_WARN_MS;
  const idleLeftMs = Math.max(0, DUEL_IDLE_MS - oppAwayMs);
  const idleLeft = `${Math.floor(idleLeftMs / 60000)}:${String(Math.floor((idleLeftMs % 60000) / 1000)).padStart(2, "0")}`;

  const zoneInfo = (() => {
    if (!isShrinkMode(game.mode)) return null;
    if (game.state.shrink.warned) {
      return "The outer ring falls after this round";
    }
    const maxRing = (game.state.size - 4) / 2;
    if (game.state.shrink.ring >= maxRing) return "The board is now 4×4";
    const rounds = 4 - (game.state.pairs % 4);
    return `The outer ring shrinks in ${rounds} round${rounds === 1 ? "" : "s"}`;
  })();

  const caption = () => {
    if (reviewMode) return `Replay · move ${viewPly} of ${latest}`;
    if (!isLatest) return `Reviewing move ${viewPly} of ${latest}`;
    if (game.status === "over") return "Game over";
    if (!you) return "Spectating";
    if (myTurn) return "Your move";
    return premove ? "Premove queued" : "Opponent to move";
  };

  const showHint = async () => {
    if (!controller.hint || hintBusy) return;
    setHintBusy(true);
    setHintText(null);
    setHintMove(null);
    const at = liveRef.current.plies;
    try {
      const move = await controller.hint();
      // The player may have moved, or the game may have ended, while we searched.
      if (liveRef.current.plies !== at || liveRef.current.status !== "active") return;
      if (!move) {
        setHintText("No hint found. Look for a check or a capture.");
        return;
      }
      const applied = applyLegalMove(game.state, move);
      setHintMove({ from: move.from, to: move.to });
      setHintText(applied ? `Try ${applied.record.san}. Hints are for practice games.` : "Try this move.");
      if (hintTimer.current) window.clearTimeout(hintTimer.current);
      hintTimer.current = window.setTimeout(() => {
        setHintMove(null);
        setHintText(null);
      }, 12_000);
    } finally {
      setHintBusy(false);
    }
  };

  const chooseMutation = (choice: "keep" | "replace") => controller.chooseMutation(choice);
  const pendingPiece = pending
    ? game.state.board.find((p) => p?.id === pending.pieceId) ?? null
    : null;
  const currentAtoms: Atom[][] = pendingPiece?.muts ?? [];

  const onSelectPly = (ply: number) => {
    setViewPly(ply);
    followRef.current = ply >= game.state.moves.length;
  };
  const onNewGame = () => {
    if (controller.rematch) {
      controller.rematch();
      if (game.source === "bot") {
        setResultOpen(false);
        openedResult.current = false;
        mateShown.current = false;
        setMateFx(null);
        followRef.current = true;
        setViewPly(0);
        setPremove(null);
        setResignArmed(false);
        setTakebackArmed(false);
        setReviewMode(false);
        setAutoReplay(false);
        soundLen.current = 0;
      }
      // Online rematches wait in the result modal for the opponent.
    } else {
      router.push("/");
    }
  };

  const startReplay = () => {
    setReviewMode(true);
    setAutoReplay(false);
    setViewPly(0);
    followRef.current = false;
  };
  const exitReplay = () => {
    setReviewMode(false);
    setAutoReplay(false);
    followRef.current = true;
    setViewPly(latest);
  };

  return (
    <div className="game-layout">
      <div className="game-col">
        <div className="game-head">
          <div className="game-tags">
            <span className="chip chip-green">{info.name}</span>
            <span className="chip">{game.tcId}</span>
            <span className="chip">{game.rated ? "Rated" : "Unrated"}</span>
            {bot && <span className="chip chip-blue">BOT</span>}
            {reviewMode && <span className="chip chip-orange">Replay</span>}
            {!you && <span className="chip chip-orange">Spectator</span>}
          </div>
          <div className="row gap-8">
            <button className="btn btn-ghost btn-sm" onClick={() => setOrientation((o) => other(o))}>
              <Icon name="flip" size={15} /> Flip
            </button>
            <Link href="/" className="btn btn-ghost btn-sm">
              <Icon name="close" size={15} /> Leave
            </Link>
          </div>
        </div>

        <div className={`game-board-area${shake ? " shake" : ""}`}>
          <PlayerBar
            name={game.players[oppColor].name}
            country={game.players[oppColor].country}
            rating={game.players[oppColor].rating}
            kind={game.players[oppColor].kind}
            color={oppColor}
            captured={oppCaptured.list}
            materialDiff={oppCaptured.score - selfCaptured.score}
            ms={game.clocks[oppColor]}
            active={game.state.turn === oppColor && game.status === "active"}
            running={game.status === "active"}
            initial={game.initial}
            lastAt={game.lastAt}
            serverOffset={offset}
            thinking={controller.thinking && botColor === oppColor}
            bot={botColor === oppColor ? bot : undefined}
            avatar={game.players[oppColor].avatar}
            emote={
              game.emote?.color === oppColor
                ? { id: game.emote.id, at: game.emote.at }
                : null
            }
          />
          <div className="board-divider" />
          {oppGone && (
            <div className="disconnect-note" role="status" aria-live="polite">
              <i className="disconnect-dot" />
              <b>{duelIdle && !oppJoined ? "Opponent has not joined" : "Opponent disconnected"}</b>
              <span>
                {!duelIdle
                  ? "Waiting for them to return"
                  : !oppJoined
                    ? idleLeftMs > 0
                      ? `${idleLeft} left to join`
                      : "Game ending…"
                    : idleLeftMs > 0
                      ? `${idleLeft} to reconnect`
                      : "Disconnecting…"}
              </span>
            </div>
          )}
          <Board
            state={viewState}
            orientation={orientation}
            movable={canPlay ? you : null}
            onMove={controller.playMove}
            onPremove={setPremove}
            premoveMode={premoveMode}
            premove={premove}
            theme={settings.theme}
            showCoordinates={settings.coordinates}
            showLegal={settings.legalMoves}
            animations={settings.animations}
            interactive={canPlay || (canPlay && premoveMode)}
            lastMove={
              viewState.moves.length
                ? {
                    from: viewState.moves[viewState.moves.length - 1].move.from,
                    to: viewState.moves[viewState.moves.length - 1].move.to,
                  }
                : null
            }
            hintMove={isLatest && !reviewMode ? hintMove : null}
          />
          <div className="board-divider" />
          <PlayerBar
            name={you ? game.players[you].name : profile?.name ?? "You"}
            country={you ? game.players[you].country : profile?.country ?? "US"}
            rating={you ? game.players[you].rating : profile?.ratings[game.mode].rating ?? 500}
            kind={you ? game.players[you].kind : "guest"}
            color={selfColor}
            captured={selfCaptured.list}
            materialDiff={selfCaptured.score - oppCaptured.score}
            ms={game.clocks[selfColor]}
            active={game.state.turn === selfColor && game.status === "active"}
            running={game.status === "active"}
            initial={game.initial}
            lastAt={game.lastAt}
            serverOffset={offset}
            thinking={controller.thinking && botColor === selfColor}
            bot={botColor === selfColor ? bot : undefined}
            isSelf
            avatar={you ? game.players[you].avatar : profile?.avatar}
            emote={
              game.emote?.color === selfColor
                ? { id: game.emote.id, at: game.emote.at }
                : null
            }
          />
          <div className="board-caption">
            <span>
              <i className={`turn-dot${game.state.turn === selfColor ? "" : " opp"}`} />
              {caption()}
            </span>
            <span>
              {zoneInfo ??
                (game.mode === "mutate" || game.mode === "royale"
                  ? "Capture to copy moves · right-drag to draw arrows"
                  : "Right-drag to draw arrows")}
            </span>
          </div>
          {hintText && (
            <div className="hint-note" role="status">
              <Icon name="spark" size={14} /> {hintText}
            </div>
          )}
          {reviewMode && (
            <div className="replay-bar">
              <div className="row gap-6">
                <button className="icon-btn" aria-label="First move" onClick={() => setViewPly(0)}>
                  <Icon name="first" size={15} />
                </button>
                <button
                  className="icon-btn"
                  aria-label="Previous move"
                  onClick={() => setViewPly((v) => Math.max(0, v - 1))}
                >
                  <Icon name="chevronLeft" size={15} />
                </button>
                <button
                  className="icon-btn"
                  aria-label={autoReplay ? "Pause replay" : "Play replay"}
                  onClick={() => {
                    if (viewPly >= latest) setViewPly(0);
                    setAutoReplay((v) => !v);
                  }}
                >
                  <Icon name={autoReplay ? "close" : "play"} size={14} filled={!autoReplay} />
                </button>
                <button
                  className="icon-btn"
                  aria-label="Next move"
                  onClick={() => setViewPly((v) => Math.min(latest, v + 1))}
                >
                  <Icon name="chevronRight" size={15} />
                </button>
                <button className="icon-btn" aria-label="Last move" onClick={() => setViewPly(latest)}>
                  <Icon name="last" size={15} />
                </button>
              </div>
              <span className="replay-count">
                {viewPly} / {latest}
              </span>
              <button className="btn btn-ghost btn-sm" onClick={exitReplay}>
                Live board
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="right-panel">
                  <LiveTalk state={game.state} bot={bot} you={you} gameId={game.id} session={game.createdAt} />
        <div className="match-card">
          <div className="card-head">
            <span className="card-title">Moves</span>
            <span className="row gap-6">
              <span className="chip">{game.state.moves.length} turns</span>
              <span className="chip chip-green">{game.tcId}</span>
            </span>
          </div>
          <MoveList moves={game.state.moves} currentPly={viewPly} onSelect={onSelectPly} />
          <div className="action-grid">
            <button
              className="btn btn-secondary"
              onClick={() => setOrientation((o) => other(o))}
              title="Flip board"
            >
              <Icon name="flip" size={15} /> Flip
            </button>
            <button
              className="btn btn-secondary"
              onClick={controller.offerDraw}
              disabled={game.status !== "active" || !you || game.drawOffer === you}
              title="Offer a draw"
            >
              <Icon name="draw" size={15} /> Offer
            </button>
            <button
              className={`btn ${resignArmed ? "btn-danger" : "btn-secondary"}`}
              onClick={() => {
                if (resignArmed) {
                  controller.resign();
                  setResignArmed(false);
                } else {
                  setResignArmed(true);
                }
              }}
              disabled={game.status !== "active" || !you}
            >
              <Icon name="flag" size={15} /> {resignArmed ? "Confirm?" : "Resign"}
            </button>
            {controller.hint && (
              <button
                className="btn btn-secondary"
                onClick={showHint}
                disabled={hintBusy || game.status !== "active" || !myTurn || !isLatest}
                title="Practice games only"
              >
                <Icon name="spark" size={15} /> {hintBusy ? "Thinking…" : "Hint"}
              </button>
            )}
            {controller.takeback && (
              <button
                className={`btn ${takebackArmed ? "btn-danger" : "btn-secondary"}`}
                onClick={() => {
                  if (takebackArmed) {
                    controller.takeback?.();
                    setTakebackArmed(false);
                  } else {
                    setTakebackArmed(true);
                  }
                }}
                disabled={
                  game.status !== "active" ||
                  !you ||
                  (controller.takebacksLeft ?? 0) <= 0 ||
                  !game.state.moves.some((m) => m.color === you)
                }
                title="Undo your last move and the bot reply"
              >
                <Icon name="undo" size={15} />
                {takebackArmed ? "Confirm?" : `Takeback${controller.takebacksLeft !== undefined ? ` (${controller.takebacksLeft})` : ""}`}
              </button>
            )}
            {you && controller.sendEmote && (
              <button className="btn btn-secondary" onClick={() => setEmoteOpen((v) => !v)}>
                <Icon name="emote" size={15} /> Emote
              </button>
            )}
            {game.status === "over" && (
              <button className="btn btn-secondary" onClick={startReplay}>
                <Icon name="first" size={15} /> Replay
              </button>
            )}
          </div>
          {emoteOpen && you && controller.sendEmote && (
            <div className="emote-strip">
              {EMOTES.map((e) => (
                <button
                  key={e.id}
                  className="emote-btn"
                  title={e.label}
                  aria-label={e.label}
                  onClick={() => {
                    controller.sendEmote?.(e.id);
                    setEmoteOpen(false);
                  }}
                >
                  {e.glyph}
                </button>
              ))}
            </div>
          )}
          {game.drawOffer && game.drawOffer !== you && game.status === "active" && (
            <div className="draw-offer">
              <div className="row">
                <Icon name="draw" size={16} />
                <b>Draw offered by your opponent</b>
              </div>
              <div className="row">
                <button className="btn btn-primary" onClick={controller.acceptDraw}>
                  Accept
                </button>
                <button className="btn btn-secondary" onClick={controller.declineDraw}>
                  Decline
                </button>
              </div>
            </div>
          )}
          {game.drawOffer === you && (
            <div className="draw-offer">
              <span className="muted">Draw offer sent. It clears when a move is made.</span>
            </div>
          )}
          {controller.notice && (
            <div className="draw-offer" style={{ borderColor: "rgba(217,84,77,.4)", background: "rgba(217,84,77,.07)" }}>
              <div className="row between">
                <span>{controller.notice}</span>
                <button className="icon-btn" style={{ width: 24, height: 24 }} onClick={controller.clearNotice}>
                  <Icon name="close" size={13} />
                </button>
              </div>
            </div>
          )}
          {game.status === "over" && you && !reviewMode && (
            <div style={{ padding: "0 10px 10px" }}>
              <button className="btn btn-primary btn-block" onClick={() => setResultOpen(true)}>
                View result
              </button>
            </div>
          )}
        </div>

        <div className="card info-card">
          <div className="info-row">
            <span>Mode</span>
            <b>{info.name}</b>
          </div>
          <div className="info-row">
            <span>Board</span>
            <b>
              {game.state.size} × {game.state.size}
            </b>
          </div>
          <div className="info-row">
            <span>Time control</span>
            <b>{game.tcId === "∞" ? "Unlimited" : game.tcId}</b>
          </div>
          <div className="info-row">
            <span>Extra moves</span>
            <b>{game.mode === "standard" || game.mode === "shrink" ? "Off" : "2 per piece"}</b>
          </div>
          {isShrinkMode(game.mode) && (
            <div className="info-row">
              <span>Shrinking ring</span>
              <b>
                {game.state.shrink.ring > 0
                  ? `${game.state.size - game.state.shrink.ring * 2}×${game.state.size - game.state.shrink.ring * 2} core`
                  : "Full arena"}
              </b>
            </div>
          )}
          {(game.mode === "mutate" || game.mode === "royale") && (
            <div className="mut-legend" style={{ marginTop: 10 }}>
              {(["N", "B", "R", "P"] as Atom[]).map((a) => (
                <span className="legend-item" key={a}>
                  <span className="legend-dot" style={{ background: a === "N" ? "#7c5bb0" : a === "B" ? "#3f7f9e" : a === "R" ? "#a8663a" : "#4f7a3a" }} />
                  {atomName(a)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={!!myPending}
        onClose={() => undefined}
        title="Two extra moves"
        dismissable={false}
      >
        <p className="muted small" style={{ marginBottom: 14 }}>
          {pendingPiece ? (
            <>
              Your <b>{pendingPiece.kind === "r" ? "Rook" : pendingPiece.kind === "n" ? "Knight" : pendingPiece.kind === "b" ? "Bishop" : pendingPiece.kind === "q" ? "Queen" : "piece"}</b> already holds two
              extra moves. Keep them, or swap the oldest for the new move.
            </>
          ) : (
            "This piece already has two extra moves."
          )}
        </p>
        <div className="choice-grid">
          <button className="choice" onClick={() => chooseMutation("keep")}>
            <div className="ct">Keep current</div>
            <div className="cs">Ignore the new move. The piece stays as it is.</div>
            <div className="atoms">
              {currentAtoms.flat().map((a, i) => (
                <AtomBadge key={i} atom={a} />
              ))}
              {!currentAtoms.length && <span className="small muted">No extra moves</span>}
            </div>
          </button>
          <button className="choice" onClick={() => chooseMutation("replace")}>
            <div className="ct">Replace oldest</div>
            <div className="cs">Swap the oldest extra move for the new one.</div>
            <div className="atoms">
              {(pending?.group ?? []).map((a) => (
                <AtomBadge key={a} atom={a} />
              ))}
            </div>
          </button>
        </div>
        <div className="timer-note">Auto-keep in {pendingLeft}s</div>
      </Modal>

      <PostGameModal
        controller={controller}
        open={resultOpen}
        onClose={() => setResultOpen(false)}
        onNewGame={onNewGame}
        bot={bot}
      />

      <CheckmateFx outcome={mateFx} onDone={() => setMateFx(null)} />
    </div>
  );
}

export function GameResultMini({ game }: { game: GameController["game"] }) {
  return (
    <div className="row gap-10">
      <Flag code={game.players.w.country} />
      <div style={{ width: 24, height: 24 }}>
        <PieceSvg kind="k" color="w" />
      </div>
      <span className="small muted">vs</span>
      <div style={{ width: 24, height: 24 }}>
        <PieceSvg kind="k" color="b" />
      </div>
    </div>
  );
}
