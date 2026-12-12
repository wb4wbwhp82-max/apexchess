"use client";

import { GameState, Mode, PIECE_VALUE, PieceKind } from "../engine/types";
import { modeInfo } from "../ai/bots";

const THEME_COLORS = {
  green: ["#eeeed2", "#769656"],
  walnut: ["#f0d9b5", "#b58863"],
  midnight: ["#eae9d2", "#4b7399"],
  slate: ["#d7dee8", "#8a9bb0"],
  sand: ["#f3e3c3", "#d9b877"],
  forest: ["#f3f3f3", "#767676"],
  rose: ["#f6dfe3", "#c98a97"],
  night: ["#8f9bb3", "#3f4a63"],
} as const;

const GLYPHS: Record<PieceKind, string> = {
  k: "♚",
  q: "♛",
  r: "♜",
  b: "♝",
  n: "♞",
  p: "♟",
};

const ATOM_COLORS = { N: "#7c5bb0", B: "#3f7f9e", R: "#a8663a", P: "#4f7a3a" };

export interface GifOptions {
  frames: GameState[];
  mode: Mode;
  resultLine: string;
  scoreLine: string;
  whiteName: string;
  blackName: string;
  theme: keyof typeof THEME_COLORS;
  filename?: string;
}

function drawFrame(ctx: CanvasRenderingContext2D, state: GameState, theme: keyof typeof THEME_COLORS) {
  const boardPx = 480;
  const size = state.size;
  const cell = boardPx / size;
  const [light, dark] = THEME_COLORS[theme];

  for (let r = 0; r < size; r++) {
    for (let f = 0; f < size; f++) {
      const sq = r * size + f;
      const x = f * cell;
      const y = (size - 1 - r) * cell;
      if (state.voids[sq]) {
        const grad = ctx.createLinearGradient(x, y, x + cell, y + cell);
        grad.addColorStop(0, "#1b1511");
        grad.addColorStop(1, "#0f0d0b");
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = (f + r) % 2 === 0 ? light : dark;
      }
      ctx.fillRect(x, y, cell, cell);
      if (state.voids[sq]) {
        ctx.strokeStyle = "rgba(174,84,38,0.28)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      }
    }
  }

  const last = state.moves[state.moves.length - 1];
  if (last) {
    ctx.fillStyle = "rgba(255,255,0,0.36)";
    for (const sq of [last.move.from, last.move.to]) {
      const f = sq % size;
      const r = Math.floor(sq / size);
      ctx.fillRect(f * cell, (size - 1 - r) * cell, cell, cell);
    }
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let sq = 0; sq < state.board.length; sq++) {
    const p = state.board[sq];
    if (!p) continue;
    const f = sq % size;
    const r = Math.floor(sq / size);
    const x = (f + 0.5) * cell;
    const y = (size - 1 - r + 0.5) * cell;
    const glyph = GLYPHS[p.kind];
    ctx.font = `700 ${Math.floor(cell * 0.82)}px "DejaVu Sans", "Segoe UI Symbol", "Arial Unicode MS", serif`;
    ctx.lineWidth = Math.max(1.4, cell * 0.03);
    ctx.strokeStyle = p.color === "w" ? "#3b3833" : "#bcb4a5";
    ctx.fillStyle = p.color === "w" ? "#f9f7f1" : "#23211e";
    ctx.strokeText(glyph, x, y + cell * 0.03);
    ctx.fillText(glyph, x, y + cell * 0.03);
    if (p.muts.length) {
      const atoms = [...new Set(p.muts.flat())].slice(0, 2);
      atoms.forEach((atom, i) => {
        const bx = x + cell * 0.34 - i * cell * 0.16;
        const by = y + cell * 0.32;
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(5, cell * 0.09), 0, Math.PI * 2);
        ctx.fillStyle = ATOM_COLORS[atom];
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.font = `700 ${Math.max(7, Math.floor(cell * 0.11))}px system-ui, sans-serif`;
        ctx.fillText(atom, bx, by + 0.5);
      });
    }
  }
}

function drawBanner(
  ctx: CanvasRenderingContext2D,
  opts: GifOptions,
) {
  const y = 480;
  ctx.fillStyle = "#242220";
  ctx.fillRect(0, y, 480, 84);
  ctx.fillStyle = "#81b64c";
  ctx.fillRect(0, y, 4, 84);
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.fillRect(0, y, 480, 1);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 21px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.fillText("APEXCHESS", 18, y + 27);
  ctx.fillStyle = "#a6a099";
  ctx.font = "600 11px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.fillText(`${modeInfo(opts.mode).name.toUpperCase()} · ${opts.whiteName} vs ${opts.blackName}`, 18, y + 48);
  ctx.fillStyle = "#81b64c";
  ctx.fillRect(18, y + 63, 26, 2);

  ctx.textAlign = "right";
  ctx.fillStyle = "#f1eee9";
  ctx.font = "800 22px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.fillText(opts.scoreLine, 462, y + 25);
  ctx.fillStyle = "#bdb6ac";
  ctx.font = "600 11px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.fillText(opts.resultLine, 462, y + 47);
}

export async function buildHighlightGif(opts: GifOptions): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const width = 480;
  const height = 564;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");

  const unique = new Map<number, GameState>();
  for (const frame of opts.frames) unique.set(frame.moves.length, frame);
  const list = [...unique.values()].sort((a, b) => a.moves.length - b.moves.length).slice(-7);
  if (!list.length) throw new Error("No positions to render.");

  const gif = GIFEncoder();
  for (let i = 0; i < list.length; i++) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#302e2b";
    ctx.fillRect(0, 0, width, height);
    drawFrame(ctx, list[i], opts.theme);
    drawBanner(ctx, opts);
    const { data } = ctx.getImageData(0, 0, width, height);
    const palette = quantize(data, 128);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, width, height, {
      palette,
      delay: i === list.length - 1 ? 1500 : 620,
    });
  }
  gif.finish();
  const bytes = gif.bytes();
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: "image/gif" });
}

export async function downloadHighlightGif(opts: GifOptions): Promise<string> {
  const blob = await buildHighlightGif(opts);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = opts.filename ?? `apexchess-highlight-${Date.now()}.gif`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 8000);
  return `${(blob.size / 1024).toFixed(0)} KB`;
}

export function materialLine(state: GameState): string {
  let white = 0;
  let black = 0;
  for (const p of state.board) {
    if (!p) continue;
    if (p.color === "w") white += PIECE_VALUE[p.kind];
    else black += PIECE_VALUE[p.kind];
  }
  if (white === black) return "Material level";
  return white > black ? "White ahead" : "Black ahead";
}
