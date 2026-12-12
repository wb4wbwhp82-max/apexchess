"use client";

import React, { useId } from "react";
import { Atom, Color, PieceKind } from "@/lib/engine/types";
import { PieceColor, PieceShape, useSettings } from "./Providers";
import { SHAPE_PATHS } from "./pieceShapes";

const PATHS: Record<PieceKind, React.ReactNode> = {
  p: (
    <>
      <circle cx="50" cy="29" r="13" />
      <path d="M38 42c3.5 3.6 7.5 5.5 12 5.5s8.5-1.9 12-5.5c-2.2 8.4-4.1 14.6-3 22.2.8 5.6 4.6 9.6 7.7 14.3H33.3c3.1-4.7 6.9-8.7 7.7-14.3 1.1-7.6-.8-13.8-3-22.2z" />
      <rect x="23" y="82" width="54" height="10" rx="4" />
    </>
  ),
  n: (
    <>
      <g transform="translate(7 2) scale(2.05)" strokeWidth="1.4">
        <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" />
        <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10 Z" />
        <circle cx="18.2" cy="14.4" r="1.05" fill="currentColor" stroke="none" />
        <circle cx="10.2" cy="27" r="0.65" fill="currentColor" stroke="none" opacity="0.7" />
      </g>
      <rect x="19" y="81" width="66" height="10" rx="5" />
    </>
  ),
  b: (
    <>
      <circle cx="50" cy="15" r="5.5" />
      <path d="M50 23c11.5 9.5 16 19 12 26.5-2.8 5.4-15.5 5.4-24 0-6-5-3.5-16 12-26.5z" />
      <path d="M50 31v15" fill="none" strokeWidth="2.4" opacity="0.5" />
      <rect x="35" y="52" width="30" height="7" rx="3.5" />
      <path d="M38 59h24l6 24H32z" />
      <rect x="23" y="83" width="54" height="9" rx="4" />
    </>
  ),
  r: (
    <>
      <path d="M25 20h13v9h9v-9h13v9h9v-9h13v26l-7 7v21l7 8v7H25v-7l7-8V53l-7-7z" />
      <path d="M34 47h32" fill="none" strokeWidth="2.2" opacity="0.35" />
      <rect x="23" y="83" width="54" height="9" rx="4" />
    </>
  ),
  q: (
    <>
      <circle cx="22" cy="40" r="5" />
      <circle cx="37" cy="27" r="5" />
      <circle cx="50" cy="21" r="5.5" />
      <circle cx="63" cy="27" r="5" />
      <circle cx="78" cy="40" r="5" />
      <path d="M21 41l9-13 10 10L50 20l10 18 10-10 9 13-5 21H26z" />
      <path d="M31 62h38l-5 22H36z" />
      <rect x="20" y="82" width="60" height="10" rx="4" />
    </>
  ),
  k: (
    <>
      <path d="M45 10h10v11h11v10H55v10H45V31H34V21h11z" />
      <path d="M31 44c5-4 11-8 19-8s14 4 19 8l-4 20H35z" />
      <path d="M35 64h30v7H35z" />
      <path d="M33 71h34l6 12H27z" />
      <rect x="21" y="83" width="58" height="9" rx="4" />
    </>
  ),
};

interface Palette {
  fill: string;
  stroke: string;
  sw: number;
  glow?: string;
  gradient?: { from: string; to: string };
}

const PALETTES: Record<PieceColor, { w: Palette; b: Palette }> = {
  classic: {
    w: { fill: "#f7f4ec", stroke: "#3b3833", sw: 3 },
    b: { fill: "#2b2926", stroke: "#c9c2b5", sw: 3 },
  },
  bold: {
    w: { fill: "#ffffff", stroke: "#111111", sw: 5.5 },
    b: { fill: "#111111", stroke: "#ffffff", sw: 5.5 },
  },
  outline: {
    w: { fill: "none", stroke: "#f7f4ec", sw: 4.2 },
    b: { fill: "none", stroke: "#cfc8bb", sw: 4.2 },
  },
  minimal: {
    w: { fill: "#f7f4ec", stroke: "#f7f4ec", sw: 0 },
    b: { fill: "#2b2926", stroke: "#2b2926", sw: 0 },
  },
  neon: {
    w: { fill: "#0d1a10", stroke: "#b6ff5c", sw: 3, glow: "#b6ff5c" },
    b: { fill: "#0d1a10", stroke: "#5ce1ff", sw: 3, glow: "#5ce1ff" },
  },
  gold: {
    w: { fill: "#e8e8e8", stroke: "#7a7a7a", sw: 2.6, gradient: { from: "#ffffff", to: "#b9b9b9" } },
    b: { fill: "#d4af37", stroke: "#6b4a0e", sw: 2.6, gradient: { from: "#ffe08a", to: "#b8860b" } },
  },
  wood: {
    w: { fill: "#dcc09a", stroke: "#5a3a22", sw: 2.6, gradient: { from: "#f2ddbd", to: "#b98f62" } },
    b: { fill: "#54351f", stroke: "#d9b98c", sw: 2.6, gradient: { from: "#7a5436", to: "#2f1a0e" } },
  },
  glass: {
    w: { fill: "rgba(255,255,255,0.30)", stroke: "#ffffff", sw: 2.6 },
    b: { fill: "rgba(159,216,255,0.32)", stroke: "#bfe9ff", sw: 2.6 },
  },
};

export function PieceSvg({
  kind,
  color,
  className,
  shapeOverride,
  colorStyleOverride,
}: {
  kind: PieceKind;
  color: Color;
  className?: string;
  shapeOverride?: PieceShape;
  colorStyleOverride?: PieceColor;
}) {
  const { settings } = useSettings();
  const shape = shapeOverride ?? settings.pieceShape;
  const colorStyle = colorStyleOverride ?? settings.pieceColor;
  const white = color === "w";
  const palette = white ? PALETTES[colorStyle].w : PALETTES[colorStyle].b;
  const rawId = useId();
  const gradientId = `pc-${rawId.replace(/:/g, "")}`;
  const fill = palette.gradient ? `url(#${gradientId})` : palette.fill;
  const body =
    shape === "classic" ? (
      PATHS[kind]
    ) : (
      <g dangerouslySetInnerHTML={{ __html: SHAPE_PATHS[shape][kind] }} />
    );

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill={fill}
      stroke={palette.stroke}
      strokeWidth={palette.sw}
      strokeLinejoin="round"
      strokeLinecap="round"
      style={{
        color: palette.stroke,
        filter: palette.glow ? `drop-shadow(0 0 3px ${palette.glow})` : undefined,
      }}
      aria-hidden="true"
    >
      {palette.gradient && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={palette.gradient.from} />
            <stop offset="1" stopColor={palette.gradient.to} />
          </linearGradient>
        </defs>
      )}
      {body}
      <path
        d="M25 89h50"
        stroke={white ? "rgba(59,56,51,0.35)" : "rgba(244,239,230,0.28)"}
        strokeWidth="2"
        fill="none"
      />
    </svg>
  );
}

const ATOM_BG: Record<Atom, string> = {
  N: "#7c5bb0",
  B: "#3f7f9e",
  R: "#a8663a",
  P: "#4f7a3a",
};

export function AtomIcon({ atom, size = 12 }: { atom: Atom; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      {atom === "N" && (
        <path
          d="M7 20v-4c0-3 2-5 4-7l2-2c-1-1-1-3 1-4 2-1 4 0 5 2 1 3 0 6-1 8-1 2-1 4-1 7H7z"
          fill="#f4efe5"
        />
      )}
      {atom === "B" && (
        <path d="M12 3c4 4 6 7 4 10-1 2-7 2-8 0-2-3 0-6 4-10z" fill="#f4efe5" />
      )}
      {atom === "R" && (
        <path d="M5 4h3v3h3V4h3v3h3V4h3v8l-2 2v4l2 2v2H5v-2l2-2v-4L5 12z" fill="#f4efe5" />
      )}
      {atom === "P" && (
        <g fill="#f4efe5">
          <circle cx="12" cy="7" r="3.2" />
          <path d="M8 11c1.5 1 6.5 1 8 0-1 2-1.4 3-1 5l2 4H7l2-4c.4-2 0-3-1-5z" />
        </g>
      )}
    </svg>
  );
}

export function AtomBadge({ atom }: { atom: Atom }) {
  return (
    <span className="mini-atom" style={{ background: ATOM_BG[atom] }} title={atomName(atom)}>
      <AtomIcon atom={atom} />
    </span>
  );
}

export function atomName(atom: Atom): string {
  return atom === "N" ? "Knight" : atom === "B" ? "Bishop" : atom === "R" ? "Rook" : "Pawn";
}

export function atomColor(atom: Atom): string {
  return ATOM_BG[atom];
}
