"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Modal } from "./Modal";
import { CoachCard } from "./CoachCard";
import { Board } from "./Board";
import { Icon } from "./Icon";
import { AnimatedElo } from "./AnimatedElo";
import { QuickReview } from "./QuickReview";
import { BoardTheme, useSettings, useToast } from "./Providers";
import { GameController } from "@/lib/client/gameController";
import { BotProfile, modeInfo } from "@/lib/ai/bots";
import { botEndLine } from "@/lib/client/chatter";
import { downloadHighlightGif } from "@/lib/client/gif";
import { copyText } from "@/lib/client/clipboard";
import { bestMoment, coachTalk, findKeyMoments } from "@/lib/client/coach";
import { GameState } from "@/lib/engine/types";

const REASONS: Record<string, string> = {
  checkmate: "by checkmate",
  resign: "by resignation",
  timeout: "on time",
  agreement: "by agreement",
  stalemate: "by stalemate",
  fifty: "by the 50-move rule",
  repetition: "by repetition",
  insufficient: "with not enough pieces left to win",
  disconnect: "by disconnect",
  abandon: "by abandonment",
  "game over": "game over",
};

export function PostGameModal({
  controller,
  open,
  onClose,
  onNewGame,
  bot,
}: {
  controller: GameController;
  open: boolean;
  onClose: () => void;
  onNewGame: () => void;
  bot?: BotProfile;
}) {
  const { settings } = useSettings();
  const { showToast } = useToast();
  const [rendering, setRendering] = useState(false);
  const [tab, setTab] = useState<"summary" | "review">("summary");
  const game = controller.game;
  const myColor = game.you ?? "w";
  const result = game.result;
  const winner = result?.winner ?? null;
  const outcome = winner === null ? "draw" : winner === myColor ? "win" : "loss";
  const score = winner === "w" ? "1–0" : winner === "b" ? "0–1" : "½–½";
  const elo = (game.you && result?.elo?.[game.you]) || controller.eloOutcome;
  const info = modeInfo(game.mode);
  const reasonLabel = REASONS[result?.reason ?? ""] ?? result?.reason ?? "";
  const lastState: GameState = controller.frames[controller.frames.length - 1] ?? game.state;
  const sanMoves = game.state.moves.map((m) => m.san).join(" ");
  const opponentColor = myColor === "w" ? "b" : "w";
  const opponentName = game.players[opponentColor].name;
  const myName = game.players[myColor].name;
  const moments = useMemo(() => findKeyMoments(controller.frames), [controller.frames]);
  const best = useMemo(() => bestMoment(moments, myColor), [moments, myColor]);
  const fullMoves = Math.ceil(game.state.moves.length / 2);
  const talk = useMemo(
    () =>
      coachTalk({
        outcome,
        name: myName,
        reason: result?.reason ?? "",
        color: myColor,
        moves: game.state.moves,
        moments,
        seed: game.id,
        coach: settings.coach,
      }),
    [outcome, myName, result?.reason, myColor, game.state.moves, moments, game.id, settings.coach],
  );
  const verdict = `${outcome === "win" ? "you won" : outcome === "loss" ? "you lost" : "you drew"}${reasonLabel ? ` ${reasonLabel}` : ""}`;
  const botQuote = bot ? botEndLine(bot.id, outcome, `${game.id}:${game.createdAt}:${outcome}`) : null;
  const heroIcon = outcome === "win" ? "crown" : outcome === "loss" ? "flag" : "draw";
  const online = game.source !== "bot";
  const replayId = controller.replayId ?? (online ? game.id : null);
  const rematchWaiting = online && game.rematchOffer === game.you;
  const opponentWantsRematch = online && game.rematchOffer === opponentColor;
  const confettiColors = ["#81b64c", "#e6b450", "#eae9d2", "#95cc5c", "#c8a165"];

  useEffect(() => {
    if (open) setTab("summary");
  }, [open]);

  const exportGif = async () => {
    setRendering(true);
    try {
      const size = await downloadHighlightGif({
        frames: controller.frames.length ? controller.frames : [game.state],
        mode: game.mode,
        resultLine: `${outcome === "win" ? "You won" : outcome === "loss" ? "You lost" : "Draw"} ${reasonLabel}`,
        scoreLine: score,
        whiteName: game.players.w.name,
        blackName: game.players.b.name,
        theme: settings.theme as BoardTheme,
        filename: `apexchess-${game.mode}-${game.id.slice(-6)}.gif`,
      });
      showToast(`Highlight GIF downloaded (${size})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not render the GIF.");
    } finally {
      setRendering(false);
    }
  };

  const copyReplay = async () => {
    if (!replayId) {
      showToast("The replay is still saving. Try again in a moment.");
      return;
    }
    const url = `${window.location.origin}/game/${replayId}?review=1`;
    const ok = await copyText(url);
    showToast(ok ? "Replay link copied." : "Could not copy the link.");
  };

  return (
    <>
      {open && outcome === "win" && (
        <div className="confetti win-confetti" aria-hidden="true">
          {Array.from({ length: 48 }).map((_, i) => {
            const thin = i % 3 === 0;
            return (
              <i
                key={i}
                style={
                  {
                    "--left": `${(i * 37) % 100}%`,
                    "--delay": `${((i * 5) % 21) / 10}s`,
                    "--dur": `${2 + ((i * 3) % 9) / 5}s`,
                    "--drift": `${((i * 19) % 120) - 60}px`,
                    "--spin": `${360 + ((i * 47) % 540)}deg`,
                    "--col": confettiColors[i % confettiColors.length],
                    width: thin ? 6 : 9,
                    height: thin ? 15 : 10,
                    borderRadius: thin ? 2 : 1,
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
      )}
      <Modal open={open} onClose={onClose} wide dismissable>
      <div className={`result-hero ${outcome}`} style={{ borderTopLeftRadius: 8, borderTopRightRadius: 8 }}>
        <span className={`result-badge ${outcome}`}>
          <Icon name={heroIcon} size={22} />
        </span>
        <div className="result-headline">
          <div className="eyebrow">
            {info.name} · {game.tcId}
          </div>
          <h2 className="result-title">
            {outcome === "win" ? "Victory" : outcome === "loss" ? "Defeat" : "Draw"}
          </h2>
          <div className="result-sub">
            vs {opponentName} · {verdict}
          </div>
        </div>
        <div className="result-side">
          {elo ? (
            <AnimatedElo elo={elo} />
          ) : game.rated && controller.saveState === "saving" ? (
            <span className="result-meta">Saving rating…</span>
          ) : game.rated && controller.saveState === "failed" ? (
            <button className="result-meta result-retry" onClick={controller.retrySave}>
              Rating not saved. Retry
            </button>
          ) : (
            <span className="result-meta">{game.rated ? "Rated game" : "Unrated game"}</span>
          )}
          <span className="result-meta">
            {game.rated ? "Rated" : "Unrated"} · {fullMoves} {fullMoves === 1 ? "move" : "moves"}
          </span>
        </div>
      </div>

      {result?.reason === "resign" && elo && elo.delta === 0 && (
        <div className="result-note">No rating change: no piece was captured.</div>
      )}

      {bot && botQuote && (
        <div className="result-bot-wrap">
          <div className="result-bot">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bot.image} alt="" draggable={false} />
            <div>
              <div className="result-bot-name">
                {bot.name}
                <span>opponent</span>
              </div>
              <p>{botQuote}</p>
            </div>
          </div>
        </div>
      )}

      {tab === "summary" && (
        <div className="coach-slot">
          <CoachCard
            mood={outcome}
            line={talk.line}
            moment={best}
            onReview={() => setTab("review")}
          />
        </div>
      )}

      <div className="result-tabs">
        <button className={`result-tab${tab === "summary" ? " active" : ""}`} onClick={() => setTab("summary")}>
          Summary
        </button>
        <button className={`result-tab${tab === "review" ? " active" : ""}`} onClick={() => setTab("review")}>
          <Icon name="eye" size={14} /> Quick review
        </button>
      </div>

      {tab === "review" ? (
        <div style={{ padding: 18 }}>
          <QuickReview controller={controller} />
        </div>
      ) : (
        <div className="split" style={{ padding: 18 }}>
          <div>
            <Board
              state={lastState}
              orientation={myColor}
              movable={null}
              theme={settings.theme}
              showCoordinates={false}
              showLegal={false}
              animations={false}
              interactive={false}
              lastMove={
                lastState.moves.length
                  ? {
                      from: lastState.moves[lastState.moves.length - 1].move.from,
                      to: lastState.moves[lastState.moves.length - 1].move.to,
                    }
                  : null
              }
            />
            <button className="btn btn-secondary btn-block btn-sm" style={{ marginTop: 10 }} onClick={copyReplay}>
              <Icon name="copy" size={14} /> Copy replay link
            </button>
          </div>
          <div className="stack gap-10" style={{ minWidth: 0 }}>
            <div className="row between">
              <div className="stack gap-4">
                <span className="card-title">Match summary</span>
                <span className="small muted">
                  {game.state.moves.length} moves · {game.rated ? `Rated (${game.tcId})` : "Unrated"}
                </span>
              </div>
              {bot && <span className="chip chip-blue">BOT: {bot.name}</span>}
            </div>
            <div
              className="panel"
              style={{ padding: 10, fontSize: 12, color: "var(--muted)", maxHeight: 130, overflowY: "auto" }}
            >
              {sanMoves || "No moves were played."}
            </div>
            {rematchWaiting && (
              <div className="rematch-note">
                <span className="thinking">
                  <i className="dotp" />
                  <i className="dotp" />
                  <i className="dotp" />
                </span>
                Rematch request sent. Waiting for {opponentName}.
              </div>
            )}
            {opponentWantsRematch && !rematchWaiting && (
              <div className="rematch-note">Your opponent wants a rematch.</div>
            )}
            <div className="stack gap-8">
              <button className="btn btn-primary" onClick={onNewGame} disabled={rematchWaiting}>
                <Icon name={online ? "swords" : "play"} size={15} />
                {rematchWaiting ? "Rematch sent" : online ? "Rematch" : "New game"}
              </button>
              <div className="row gap-8">
                <button className="btn btn-secondary grow btn-sm" onClick={exportGif} disabled={rendering}>
                  <Icon name="download" size={14} />
                  {rendering ? "Rendering…" : "Highlight GIF"}
                </button>
                <button className="btn btn-secondary grow btn-sm" onClick={onClose}>
                  Review board
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </Modal>
    </>
  );
}
