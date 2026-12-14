"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  fileOf,
  findKing,
  generateLegalMoves,
  isInCheck,
  rankOf,
  squareName,
  warningSquares,
} from "@/lib/engine/engine";
import { Atom, Color, GameState, KIND_LABEL, Move, Piece, PieceKind } from "@/lib/engine/types";
import { PieceSvg, AtomBadge, AtomIcon, atomName } from "./Pieces";
import { Modal } from "./Modal";
import type { BoardTheme } from "./Providers";

interface BoardProps {
  state: GameState;
  orientation: Color;
  movable: Color | null;
  onMove?: (move: Move) => void;
  onPremove?: (premove: { from: number; to: number }) => void;
  premoveMode?: boolean;
  premove?: { from: number; to: number } | null;
  theme: BoardTheme;
  showCoordinates: boolean;
  showLegal: boolean;
  animations: boolean;
  interactive?: boolean;
  lastMove?: { from: number; to: number } | null;
  /** Practice-game hint. Drawn as a green arrow. */
  hintMove?: { from: number; to: number } | null;
}

interface DragState {
  from: number;
  startX: number;
  startY: number;
  pointerId: number;
  active: boolean;
}

interface TipState {
  piece: Piece;
  x: number;
  y: number;
}

const THEME_COLORS: Record<BoardTheme, [string, string]> = {
  green: ["#eeeed2", "#769656"],
  walnut: ["#f0d9b5", "#b58863"],
  midnight: ["#eae9d2", "#4b7399"],
  slate: ["#d7dee8", "#8a9bb0"],
  sand: ["#f3e3c3", "#d9b877"],
  forest: ["#f3f3f3", "#767676"],
  rose: ["#f6dfe3", "#c98a97"],
  night: ["#8f9bb3", "#3f4a63"],
};

export function Board({
  state,
  orientation,
  movable,
  onMove,
  onPremove,
  premoveMode = false,
  premove,
  theme,
  showCoordinates,
  showLegal,
  animations,
  interactive = true,
  lastMove,
  hintMove,
}: BoardProps) {
  const size = state.size;
  const boardRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [promo, setPromo] = useState<{ from: number; to: number } | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const [tip, setTip] = useState<TipState | null>(null);
  const [fx, setFx] = useState<{ sq: number; atoms: Atom[]; key: number } | null>(null);
  const [impact, setImpact] = useState<{ sq: number; kind: "capture" | "promo"; key: number } | null>(null);
  const [collapseKey, setCollapseKey] = useState(0);
  const [landing, setLanding] = useState<number | null>(null);
  const [arrows, setArrows] = useState<{ from: number; to: number }[]>([]);
  const [annDrag, setAnnDrag] = useState<{ from: number; to: number } | null>(null);
  const arrowStart = useRef<{ from: number } | null>(null);
  const [themeWash, setThemeWash] = useState<{ key: number; from: BoardTheme } | null>(null);
  const themeSeen = useRef(false);
  const previousTheme = useRef<BoardTheme>(theme);

  const legal = useMemo(() => {
    if (!interactive || !movable) return [];
    return generateLegalMoves(state, movable);
  }, [state, movable, interactive]);

  const moveTargets = useMemo(() => {
    if (selected === null || premoveMode) return new Map<number, Move[]>();
    const map = new Map<number, Move[]>();
    for (const m of legal) {
      if (m.from !== selected) continue;
      const arr = map.get(m.to) ?? [];
      arr.push(m);
      map.set(m.to, arr);
    }
    return map;
  }, [legal, selected, premoveMode]);

  const actualLast = useMemo(() => {
    if (lastMove) return lastMove;
    const record = state.moves[state.moves.length - 1];
    return record ? { from: record.move.from, to: record.move.to } : null;
  }, [lastMove, state.moves]);

  const warned = useMemo(() => new Set(warningSquares(state)), [state]);
  const inCheck = isInCheck(state, state.turn);
  const checkedKing = inCheck ? findKing(state, state.turn) : -1;

  const [lastMoveCount, setLastMoveCount] = useState(state.moves.length);
  useEffect(() => {
    if (state.moves.length === lastMoveCount) return;
    setLastMoveCount(state.moves.length);
    const rec = state.moves[state.moves.length - 1];
    if (!rec) return;
    setArrows([]);
    const key = Date.now();
    if (rec.move.promo) setImpact({ sq: rec.move.to, kind: "promo", key });
    else if (rec.captured) setImpact({ sq: rec.move.to, kind: "capture", key });
    if (rec.absorbed && rec.absorbed.length) {
      setFx({ sq: rec.move.to, atoms: rec.absorbed, key });
    }
    if (rec.collapsed) setCollapseKey(key);
    setLanding(rec.move.to);
    const t = window.setTimeout(() => {
      setImpact(null);
      setFx(null);
    }, 900);
    const c = window.setTimeout(() => setCollapseKey(0), 1500);
    const l = window.setTimeout(() => setLanding(null), 420);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(c);
      window.clearTimeout(l);
    };
  }, [state, lastMoveCount]);

  // Board theme cross-fade: fade the old colors over the new board.
  useEffect(() => {
    if (!themeSeen.current) {
      themeSeen.current = true;
      return;
    }
    setThemeWash({ key: Date.now(), from: previousTheme.current });
    previousTheme.current = theme;
  }, [theme]);

  useEffect(() => {
    setSelected(null);
    setTip(null);
  }, [state.turn, state.moves.length]);

  const toDisplay = (sq: number) => {
    const f = fileOf(sq, size);
    const r = rankOf(sq, size);
    return orientation === "w" ? { col: f, row: size - 1 - r } : { col: size - 1 - f, row: r };
  };

  const fromDisplay = (col: number, row: number): number => {
    const f = orientation === "w" ? col : size - 1 - col;
    const r = orientation === "w" ? size - 1 - row : row;
    return r * size + f;
  };

  const cell = 100 / size;

  const squareAt = (clientX: number, clientY: number): number | null => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return null;
    }
    const col = Math.floor(((clientX - rect.left) / rect.width) * size);
    const row = Math.floor(((clientY - rect.top) / rect.height) * size);
    return fromDisplay(
      Math.min(size - 1, Math.max(0, col)),
      Math.min(size - 1, Math.max(0, row)),
    );
  };

  const pointFor = (sq: number) => {
    const { col, row } = toDisplay(sq);
    return { x: col * cell + cell / 2, y: row * cell + cell / 2 };
  };

  const arrowShape = (from: number, to: number, kind: "last" | "note" | "hint", key: string) => {
    const a = pointFor(from);
    const b = pointFor(to);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const startPad = cell * 0.2;
    const endPad = cell * 0.32;
    const x1 = a.x + ux * startPad;
    const y1 = a.y + uy * startPad;
    const tipX = b.x - ux * endPad;
    const tipY = b.y - uy * endPad;
    const head = Math.min(4.6, cell * 0.34);
    const wing = head * 0.55;
    const baseX = tipX - ux * head;
    const baseY = tipY - uy * head;
    const px = -uy;
    const py = ux;
    return (
      <g key={key} className={`board-arrow ${kind}`}>
        <line x1={x1} y1={y1} x2={baseX} y2={baseY} strokeWidth={kind === "last" ? 1.5 : 2.1} />
        <polygon
          points={`${tipX},${tipY} ${baseX + px * wing},${baseY + py * wing} ${baseX - px * wing},${baseY - py * wing}`}
        />
      </g>
    );
  };

  const startArrow = (e: React.PointerEvent) => {
    if (e.button !== 2) return;
    e.preventDefault();
    const sq = squareAt(e.clientX, e.clientY);
    if (sq === null) return;
    arrowStart.current = { from: sq };
    setAnnDrag({ from: sq, to: sq });
    setSelected(null);
    setTip(null);
  };

  const moveArrow = (e: React.PointerEvent) => {
    if (!arrowStart.current) return;
    if ((e.buttons & 2) === 0) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (sq === null) return;
    setAnnDrag({ from: arrowStart.current.from, to: sq });
  };

  const endArrow = (e: React.PointerEvent) => {
    const start = arrowStart.current;
    if (!start) return;
    e.preventDefault();
    arrowStart.current = null;
    setAnnDrag(null);
    const to = squareAt(e.clientX, e.clientY);
    if (to === null) return;
    if (to === start.from) {
      setArrows([]);
      return;
    }
    setArrows((prev) =>
      [...prev.filter((a) => !(a.from === start.from && a.to === to)), { from: start.from, to }].slice(-6),
    );
  };

  const cancelArrow = () => {
    arrowStart.current = null;
    setAnnDrag(null);
  };

  const canTouch = (piece: Piece | null) =>
    !!interactive && !!piece && !!movable && piece.color === movable && state.status.over === false;

  const attemptMove = (from: number, to: number) => {
    if (from === to) return;
    const target = state.board[to];
    if (premoveMode) {
      if (target && target.color === movable) return;
      onPremove?.({ from, to });
      setSelected(null);
      return;
    }
    const options = legal.filter((m) => m.from === from && m.to === to);
    if (!options.length) {
      if (target && target.color === movable) {
        setSelected(to);
        return;
      }
      setSelected(null);
      return;
    }
    if (options.length > 1 && options[0].promo) {
      setPromo({ from, to });
      setSelected(null);
      return;
    }
    setSelected(null);
    onMove?.(options[0]);
  };

  const handleSquarePointer = (sq: number) => {
    if (!interactive) return;
    const piece = state.board[sq];
    if (selected !== null) {
      if (sq === selected) {
        setSelected(null);
        return;
      }
      if (piece && piece.color === movable) {
        setSelected(sq);
        return;
      }
      attemptMove(selected, sq);
      return;
    }
    if (canTouch(piece)) {
      setSelected(sq);
    }
  };

  const startDrag = (e: React.PointerEvent, sq: number) => {
    if (e.button !== 0) return;
    const piece = state.board[sq];
    if (!canTouch(piece)) {
      if (selected !== null) {
        attemptMove(selected, sq);
      }
      return;
    }
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      from: sq,
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      active: false,
    };
    setDrag(dragRef.current);
    setSelected(sq);
    setTip(null);
  };

  const moveDrag = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
    if (!d.active && dist > 5) {
      d.active = true;
      setDrag({ ...d });
    }
    if (d.active) setPointer({ x: e.clientX, y: e.clientY });
  };

  const endDrag = (e: React.PointerEvent) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    const wasActive = d?.active;
    const from = d?.from;
    setPointer(null);
    if (!wasActive || from === undefined) return;
    const el = boardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      return;
    }
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * size);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * size);
    attemptMove(from, fromDisplay(Math.min(size - 1, Math.max(0, col)), Math.min(size - 1, Math.max(0, row))));
  };

  const showTip = (e: React.MouseEvent, piece: Piece) => {
    if (drag?.active) return;
    setTip({ piece, x: e.clientX, y: e.clientY });
  };

  const cells = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const sq = fromDisplay(col, row);
      const isDark = (fileOf(sq, size) + rankOf(sq, size)) % 2 === 0;
      const isVoid = state.voids[sq];
      const selectedHere = selected === sq;
      const isLast = actualLast?.from === sq || actualLast?.to === sq;
      const isCheck = checkedKing === sq;
      const isWarn = warned.has(sq);
      const target = moveTargets.get(sq);
      const isPremove = premove && (premove.from === sq || premove.to === sq);
      const isHint = hintMove && (hintMove.from === sq || hintMove.to === sq);
      const showFile = showCoordinates && row === size - 1;
      const showRank = showCoordinates && col === 0;
      cells.push(
        <div
          key={sq}
          className={[
            "sq",
            isDark ? "dark" : "",
            isVoid ? "void" : "",
            isLast ? "last" : "",
            selectedHere ? "selected" : "",
            isCheck ? "check" : "",
            isWarn && !isVoid ? "warn" : "",
            premove?.from === sq ? "premove-from" : "",
            premove?.to === sq ? "premove-to" : "",
            hintMove?.from === sq ? "hint-from" : "",
            hintMove?.to === sq ? "hint-to" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => {
            if (!isVoid) handleSquarePointer(sq);
          }}
          data-square={squareName(sq, size)}
        >
          {(isLast || selectedHere || isCheck || isWarn || isPremove) && <span className="tint" />}
          {showFile && !isVoid && (
            <span className="coord file">{String.fromCharCode(97 + fileOf(sq, size))}</span>
          )}
          {showRank && !isVoid && <span className="coord rank">{rankOf(sq, size) + 1}</span>}
          {isCheck && <span className="check-pulse" />}
          {isHint && <span className="hint-ring" />}
          {selectedHere && showLegal && !moveTargets.size && <span className="dot" />}
          {target && showLegal && !isVoid && (
            state.board[sq] ? <span className="capture-ring" /> : <span className="dot" />
          )}
          {fx && fx.sq === sq && (
            <div className="particles" key={fx.key}>
              {Array.from({ length: 12 }).map((_, i) => (
                <span
                  key={i}
                  className="particle"
                  style={
                    {
                      "--dx": `${Math.cos((i / 12) * Math.PI * 2) * (18 + (i % 3) * 9)}px`,
                      "--dy": `${Math.sin((i / 12) * Math.PI * 2) * (18 + (i % 3) * 9)}px`,
                      "--pcolor": fx.atoms.map((a) => (a === "N" ? "#c48ff0" : a === "B" ? "#6fb6dd" : a === "R" ? "#e6a86a" : "#9ad46e"))[i % fx.atoms.length],
                      animationDelay: `${(i % 4) * 30}ms`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}
        </div>,
      );
    }
  }

  return (
    <div className="board-wrap">
      <div
        className={`board theme-${theme}${checkedKing >= 0 ? " in-check" : ""}`}
        ref={boardRef}
        style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}
        onPointerDown={startArrow}
        onPointerMove={moveArrow}
        onPointerUp={endArrow}
        onPointerLeave={cancelArrow}
        onContextMenu={(e) => e.preventDefault()}
      >
        {cells}
        {(actualLast || hintMove || arrows.length > 0 || annDrag) && (
          <svg className="arrow-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {actualLast && actualLast.from !== actualLast.to &&
              arrowShape(actualLast.from, actualLast.to, "last", "last")}
            {hintMove && hintMove.from !== hintMove.to &&
              arrowShape(hintMove.from, hintMove.to, "hint", "hint")}
            {arrows.map((a) => arrowShape(a.from, a.to, "note", `note-${a.from}-${a.to}`))}
            {annDrag && annDrag.from !== annDrag.to &&
              arrowShape(annDrag.from, annDrag.to, "note", "drawing")}
          </svg>
        )}
        <div className="pieces-layer">
          {state.board.map((piece, sq) => {
            if (!piece) return null;
            const { col, row } = toDisplay(sq);
            const isDragging = drag?.active && drag.from === sq;
            const mutCount = Math.min(2, piece.muts.length);
            return (
              <div
                key={piece.id}
                className={[
                  "piece",
                  mutCount ? "mutated" : "",
                  mutCount === 2 ? "mut-2" : "",
                  animations ? "" : "no-anim",
                  landing === sq ? "landed" : "",
                  isDragging ? "dragging" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{
                  left: `${col * cell}%`,
                  top: `${row * cell}%`,
                  width: `${cell}%`,
                  height: `${cell}%`,
                  opacity: isDragging ? 0.28 : 1,
                }}
                onPointerDown={(e) => startDrag(e, sq)}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={() => {
                  dragRef.current = null;
                  setDrag(null);
                  setPointer(null);
                }}
                onPointerEnter={(e) => showTip(e, piece)}
                onPointerLeave={() => setTip(null)}
              >
                {mutCount > 0 && <span className="aura" />}
                <PieceSvg kind={piece.kind} color={piece.color} />
                {piece.muts.length > 0 && (
                  <span className="badges">
                    {piece.muts.flat().slice(0, 2).map((a, i) => (
                      <AtomBadge key={`${a}-${i}`} atom={a} />
                    ))}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {impact && (() => {
          const { col, row } = toDisplay(impact.sq);
          return (
            <div
              key={impact.key}
              className={`board-impact ${impact.kind}`}
              style={{ left: `${col * cell}%`, top: `${row * cell}%`, width: `${cell}%`, height: `${cell}%` }}
            >
              <span className="impact-flash" />
              <span className="impact-ring" />
              {impact.kind === "promo" && (
                <>
                  {Array.from({ length: 8 }).map((_, i) => (
                    <span
                      key={i}
                      className="promo-spark"
                      style={{ ["--r" as string]: `${i * 45}deg` }}
                    />
                  ))}
                  <span className="impact-label">PROMOTED</span>
                </>
              )}
            </div>
          );
        })()}
        {fx && (() => {
          const { col, row } = toDisplay(fx.sq);
          return (
            <div
              key={`fusion-${fx.key}`}
              className="fusion-callout"
              style={{ left: `${col * cell + cell / 2}%`, top: `${row * cell}%` }}
            >
              FUSION
            </div>
          );
        })()}
        {collapseKey > 0 && (
          <div className="collapse-sweep" key={collapseKey}>
            <span>ZONE COLLAPSE</span>
          </div>
        )}
        {themeWash && (
          <span
            className="theme-wash"
            key={themeWash.key}
            style={{ background: `linear-gradient(135deg, ${THEME_COLORS[themeWash.from][0]}, ${THEME_COLORS[themeWash.from][1]})` }}
          />
        )}
      </div>

      {drag?.active && pointer && state.board[drag.from] && (
        <div
          className="board-floating"
          style={{
            left: pointer.x,
            top: pointer.y,
            width: (boardRef.current?.clientWidth ?? 400) / state.size,
            height: (boardRef.current?.clientWidth ?? 400) / state.size,
          }}
        >
          <PieceSvg kind={state.board[drag.from]!.kind} color={state.board[drag.from]!.color} />
        </div>
      )}

      {tip && !drag?.active && (
        <div
          className="piece-tip"
          style={{
            left: Math.min(tip.x + 16, typeof window !== "undefined" ? window.innerWidth - 240 : 0),
            top: Math.min(tip.y + 16, typeof window !== "undefined" ? window.innerHeight - 190 : 0),
          }}
        >
          <div className="tt-head">
            <div style={{ width: 26, height: 26 }}>
              <PieceSvg kind={tip.piece.kind} color={tip.piece.color} />
            </div>
            <div>
              <div className="tt-title">
                {tip.piece.color === "w" ? "White" : "Black"} {KIND_LABEL[tip.piece.kind]}
              </div>
              <div className="small muted">
                {tip.piece.muts.length}/2 mutations
              </div>
            </div>
          </div>
          <div className="tt-row">
            <span>Base move</span>
            <b>{KIND_LABEL[tip.piece.kind]}</b>
          </div>
          {tip.piece.muts.length === 0 && (
            <div className="tt-row">
              <span>Absorbed</span>
              <b>None</b>
            </div>
          )}
          {tip.piece.muts.map((group, i) => (
            <div className="tt-row" key={i}>
              <span>{i === 0 ? "Absorbed" : "Stack 2"}</span>
              <b>{group.map(atomName).join(" + ")}</b>
            </div>
          ))}
          <div style={{ height: 1, background: "#3c3a36", margin: "7px 0" }} />
          <div className="small muted">Hover a piece to inspect its fused movement.</div>
        </div>
      )}

      <Modal
        open={!!promo}
        onClose={() => setPromo(null)}
        title="Promote pawn"
        dismissable
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
          {(["q", "r", "b", "n"] as PieceKind[]).map((kind) => (
            <button
              key={kind}
              className="btn btn-secondary"
              style={{ height: 86, flexDirection: "column", gap: 2 }}
              onClick={() => {
                if (promo) onMove?.({ from: promo.from, to: promo.to, promo: kind });
                setPromo(null);
              }}
            >
              <div style={{ width: 46, height: 46 }}>
                <PieceSvg kind={kind} color={movable ?? "w"} />
              </div>
              <span style={{ fontSize: 11 }}>{KIND_LABEL[kind]}</span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
