"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Board } from "@/components/Board";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { ModeEmblem } from "@/components/ModeEmblem";
import { Modal } from "@/components/Modal";
import { MoveList } from "@/components/MoveList";
import { useSettings } from "@/components/Providers";
import { api, timeAgo } from "@/lib/client/api";
import { ArchiveRow } from "@/lib/client/types";
import { MODE_INFO } from "@/lib/ai/bots";

function outcome(row: ArchiveRow): "win" | "loss" | "draw" {
  if (row.winner === null) return "draw";
  return row.winner === row.color ? "win" : "loss";
}

function reasonText(reason: string): string {
  const map: Record<string, string> = {
    checkmate: "checkmate",
    resign: "resignation",
    timeout: "time",
    agreement: "agreement",
    stalemate: "stalemate",
    fifty: "50-move rule",
    repetition: "repetition",
    insufficient: "insufficient material",
    disconnect: "disconnect",
  };
  return map[reason] ?? reason;
}

export default function ArchivePage() {
  const { settings } = useSettings();
  const [rows, setRows] = useState<ArchiveRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ArchiveRow | null>(null);

  useEffect(() => {
    let stop = false;
    api<{ rows: ArchiveRow[] }>("/api/archive")
      .then((res) => {
        if (!stop) setRows(res.rows);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!stop) setLoading(false);
      });
    return () => {
      stop = true;
    };
  }, []);

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Your games</div>
          <h1 className="page-title">Archive</h1>
          <p className="page-sub">
            All your finished games. Open one to see the final board and your rating change.
          </p>
        </div>
        <Link href="/" className="btn btn-primary btn-sm">
          <Icon name="play" size={14} /> New game
        </Link>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Recent games</span>
          <span className="small muted">{rows.length} saved</span>
        </div>
        {loading && <div className="empty-state">Loading your games…</div>}
        {!loading && rows.length === 0 && (
          <div className="empty-state">
            <h3>No games yet</h3>
            <p>Finish a game against a bot or a live opponent and it will appear here.</p>
            <Link href="/" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>
              Play your first game
            </Link>
          </div>
        )}
        {rows.map((row) => {
          const out = outcome(row);
          const info = MODE_INFO.find((m) => m.id === row.mode);
          return (
            <div className="archive-row" key={row.id} onClick={() => setSelected(row)} role="button" tabIndex={0}>
              <div className="mode-badge mode-badge-plain">
                <ModeEmblem mode={row.mode} size={28} flat />
              </div>
              <div className="archive-main">
                <div className="l1">
                  <span className={`result-tag ${out}`}>{out === "win" ? "WIN" : out === "loss" ? "LOSS" : "DRAW"}</span>
                  <span>vs {row.opponent.name}</span>
                  <span className="muted small">{row.opponent.rating}</span>
                </div>
                <div className="l2">
                  {info?.name} · {row.tcId} {row.color === "w" ? "· White" : "· Black"} ·{" "}
                  {row.winner === null ? "draw" : `${row.winner === row.color ? "you" : "opponent"} won by ${reasonText(row.reason)}`} ·{" "}
                  {row.moves} turns · {timeAgo(row.date)}
                </div>
              </div>
              <div className="row gap-8">
                <Flag code={row.opponent.country} size={16} />
                <span className={`archive-elo ${row.elo && row.elo.delta >= 0 ? "val up" : "val down"}`}>
                  {row.elo ? `${row.elo.delta >= 0 ? "+" : ""}${row.elo.delta}` : "—"}
                </span>
                <Icon name="chevronRight" size={15} />
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.opponent.name ? `vs ${selected.opponent.name}` : "Game"} wide>
        {selected && (
          <div className="split">
            <Board
              state={selected.finalState}
              orientation={selected.color}
              movable={null}
              theme={settings.theme}
              showCoordinates
              showLegal={false}
              animations={false}
              interactive={false}
              lastMove={
                selected.finalState.moves.length
                  ? {
                      from: selected.finalState.moves[selected.finalState.moves.length - 1].move.from,
                      to: selected.finalState.moves[selected.finalState.moves.length - 1].move.to,
                    }
                  : null
              }
            />
            <div className="stack gap-10">
              <div className="row between">
                <span className={`result-tag ${outcome(selected)}`}>
                  {outcome(selected) === "win" ? "WIN" : outcome(selected) === "loss" ? "LOSS" : "DRAW"}
                </span>
                <span className="small muted">
                  {MODE_INFO.find((m) => m.id === selected.mode)?.name} · {selected.tcId}
                </span>
              </div>
              <p className="small muted">
                {selected.winner === null
                  ? "The game ended in a draw"
                  : `${selected.winner === selected.color ? "You" : "Your opponent"} won`}{" "}
                by {reasonText(selected.reason)}.
                {selected.elo ? ` Rating ${selected.elo.before} → ${selected.elo.after} (${selected.elo.delta >= 0 ? "+" : ""}${selected.elo.delta}).` : ""}
              </p>
              <MoveList
                moves={selected.finalState.moves}
                currentPly={selected.finalState.moves.length}
                onSelect={() => undefined}
                controls={false}
                height={260}
                emptyText="No moves."
              />
              <Link href={`/game/${selected.id}?review=1`} className="btn btn-secondary btn-block">
                <Icon name="eye" size={15} /> Open full replay
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
