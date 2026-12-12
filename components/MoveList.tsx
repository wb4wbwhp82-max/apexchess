"use client";

import { useEffect, useRef } from "react";
import { MoveRecord } from "@/lib/engine/types";
import { Icon } from "./Icon";

export function MoveList({
  moves,
  currentPly,
  onSelect,
  controls = true,
  height,
  emptyText = "No moves yet. Make the first move.",
}: {
  moves: MoveRecord[];
  currentPly: number;
  onSelect: (ply: number) => void;
  controls?: boolean;
  height?: number;
  emptyText?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const rows: { num: number; white?: MoveRecord; black?: MoveRecord; wi: number; bi: number }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      num: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
      wi: i + 1,
      bi: i + 2,
    });
  }

  useEffect(() => {
    if (currentPly >= moves.length && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [moves.length, currentPly]);

  return (
    <div>
      <div className="move-scroll" ref={scrollRef} style={height ? { height } : undefined}>
        {moves.length === 0 ? (
          <div className="empty-moves">{emptyText}</div>
        ) : (
          <div className="moves-grid">
            <div className="hrow">#</div>
            <div className="hrow">White</div>
            <div className="hrow">Black</div>
            {rows.map((row) => (
              <div key={row.num} style={{ display: "contents" }}>
                <div className="num">{row.num}.</div>
                <div
                  className={`move-san${currentPly === row.wi ? " current" : ""}`}
                  onClick={() => onSelect(row.wi)}
                >
                  {row.white?.san}
                  {row.white?.absorbed && <span className="mutmark" title="Copied move" />}
                </div>
                <div
                  className={`move-san${currentPly === row.bi ? " current" : ""}${!row.black ? " muted" : ""}`}
                  onClick={() => row.black && onSelect(row.bi)}
                >
                  {row.black?.san ?? ""}
                  {row.black?.absorbed && <span className="mutmark" title="Copied move" />}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {controls && (
        <div className="scrub-bar">
          <button className="icon-btn" onClick={() => onSelect(0)} disabled={currentPly <= 0} aria-label="First move">
            <Icon name="first" size={15} />
          </button>
          <button className="icon-btn" onClick={() => onSelect(Math.max(0, currentPly - 1))} disabled={currentPly <= 0} aria-label="Previous move">
            <Icon name="chevronLeft" size={16} />
          </button>
          <span className="spacer" />
          <span className="small muted mono" style={{ padding: "0 6px" }}>
            {currentPly}/{moves.length}
          </span>
          <span className="spacer" />
          <button className="icon-btn" onClick={() => onSelect(Math.min(moves.length, currentPly + 1))} disabled={currentPly >= moves.length} aria-label="Next move">
            <Icon name="chevronRight" size={16} />
          </button>
          <button className="icon-btn" onClick={() => onSelect(moves.length)} disabled={currentPly >= moves.length} aria-label="Last move">
            <Icon name="last" size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
