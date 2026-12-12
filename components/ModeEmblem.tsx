import React from "react";
import { Mode } from "@/lib/engine/types";

export interface ModeTheme {
  accent: string;
  accent2: string;
  soft: string;
  glow: string;
}

export const MODE_THEME: Record<Mode, ModeTheme> = {
  standard: {
    accent: "#a8d977",
    accent2: "#4f7f2f",
    soft: "rgba(129, 182, 76, 0.16)",
    glow: "rgba(129, 182, 76, 0.36)",
  },
  mutate: {
    accent: "#d6abf9",
    accent2: "#7f49bd",
    soft: "rgba(196, 143, 240, 0.16)",
    glow: "rgba(196, 143, 240, 0.38)",
  },
  shrink: {
    accent: "#f7b878",
    accent2: "#b25c1d",
    soft: "rgba(230, 145, 44, 0.16)",
    glow: "rgba(230, 145, 44, 0.36)",
  },
  royale: {
    accent: "#f4cf74",
    accent2: "#ad3f38",
    soft: "rgba(226, 179, 76, 0.16)",
    glow: "rgba(226, 179, 76, 0.36)",
  },
};

function Art({ mode, g }: { mode: Mode; g: string }) {
  const theme = MODE_THEME[mode];
  switch (mode) {
    case "standard":
      return (
        <g strokeWidth={2.1}>
          <path
            d="M24 4.8l13.6 5.3v11.5c0 8.3-5.6 15.2-13.6 18.9-8-3.7-13.6-10.6-13.6-18.9V10.1z"
            stroke={`url(#${g})`}
            fill={`url(#${g})`}
            fillOpacity="0.12"
          />
          <path
            d="M13.4 19.6l5.3 3.9L24 13.9l5.3 9.6 5.3-3.9-2.1 12.3H15.5z"
            fill={`url(#${g})`}
            stroke="none"
          />
          <path d="M17.2 34.6h13.6" stroke={`url(#${g})`} strokeWidth={2.5} />
        </g>
      );
    case "mutate":
      return (
        <g strokeWidth={2}>
          <circle cx="24" cy="24" r="6" fill={`url(#${g})`} stroke="none" />
          <ellipse
            cx="24"
            cy="24"
            rx="18"
            ry="7.8"
            transform="rotate(-30 24 24)"
            stroke={`url(#${g})`}
          />
          <ellipse
            cx="24"
            cy="24"
            rx="18"
            ry="7.8"
            transform="rotate(30 24 24)"
            stroke={`url(#${g})`}
            opacity="0.8"
          />
          <circle cx="39.4" cy="13.6" r="2.5" fill={theme.accent} stroke="none" />
          <circle cx="8.4" cy="32" r="1.7" fill={theme.accent2} stroke="none" />
        </g>
      );
    case "shrink":
      return (
        <g strokeWidth={2}>
          <rect
            x="4.5"
            y="4.5"
            width="39"
            height="39"
            rx="5"
            stroke={`url(#${g})`}
            strokeDasharray="5 5.5"
            opacity="0.7"
          />
          <rect x="12" y="12" width="24" height="24" rx="3.5" stroke={`url(#${g})`} />
          <rect x="19.5" y="19.5" width="9" height="9" rx="2" fill={`url(#${g})`} stroke="none" />
          <path
            d="M9 15.5V9h6.5M32.5 9H39v6.5M39 32.5V39h-6.5M15.5 39H9v-6.5"
            stroke={`url(#${g})`}
            opacity="0.9"
          />
        </g>
      );
    case "royale":
      return (
        <g strokeWidth={2}>
          <ellipse
            cx="24"
            cy="25.5"
            rx="19.5"
            ry="8"
            transform="rotate(-20 24 25.5)"
            stroke={`url(#${g})`}
            opacity="0.75"
          />
          <path
            d="M11.5 18.5l5 4.4L24 11.5l7.5 11.4 5-4.4-2.4 14.6H13.9z"
            fill={`url(#${g})`}
            stroke="none"
          />
          <path d="M16 33.6h16" stroke={`url(#${g})`} strokeWidth={2.5} />
          <circle cx="40.6" cy="12" r="2.2" fill={theme.accent} stroke="none" />
          <circle cx="7.4" cy="37.4" r="1.6" fill={theme.accent2} stroke="none" />
        </g>
      );
  }
}

export function ModeEmblem({
  mode,
  size = 44,
  flat = false,
  className = "",
}: {
  mode: Mode;
  size?: number;
  flat?: boolean;
  className?: string;
}) {
  const theme = MODE_THEME[mode];
  const id = `apex-emblem-${mode}${flat ? "-flat" : ""}`;
  return (
    <span
      className={`mode-emblem${flat ? " flat" : ""} ${className}`.trim()}
      style={
        {
          width: size,
          height: size,
          "--me-a": theme.accent,
          "--me-b": theme.accent2,
          "--me-glow": theme.glow,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 48 48"
        width="100%"
        height="100%"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={theme.accent} />
            <stop offset="100%" stopColor={theme.accent2} />
          </linearGradient>
        </defs>
        <Art mode={mode} g={id} />
      </svg>
    </span>
  );
}
