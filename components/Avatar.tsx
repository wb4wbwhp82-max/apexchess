import React from "react";
import { PieceKind } from "@/lib/engine/types";
import { PieceSvg } from "./Pieces";

export function Avatar({
  name,
  accent = "#769656",
  piece,
  size = 40,
  kind,
  src,
  icon,
  rating,
}: {
  name: string;
  accent?: string;
  piece?: PieceKind;
  size?: number;
  kind?: "user" | "guest" | "bot";
  src?: string | null;
  icon?: React.ReactNode;
  /** Shows a frame tier for this rating. */
  rating?: number;
}) {
  const frame = frameForRating(rating);
  const initials = name
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: kind === "bot" ? "#322f2b" : "#3b3833",
        border: `1px solid ${kind === "bot" ? accent + "66" : src ? "#6d675f" : "#55504a"}`,
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
        position: "relative",
        overflow: "hidden",
        boxShadow: frame ? `0 0 0 2px ${frame.ring}, 0 0 10px ${frame.glow}` : undefined,
      }}
      title={frame ? `${frame.name} frame` : undefined}
      aria-hidden="true"
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          draggable={false}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      ) : icon ? (
        <div
          style={{
            width: size * 0.6,
            height: size * 0.6,
            color: accent,
            display: "grid",
            placeItems: "center",
            marginBottom: kind === "bot" ? 3 : 0,
          }}
        >
          {icon}
        </div>
      ) : piece ? (
        <div style={{ width: size * 0.78, height: size * 0.78, marginTop: size * 0.08 }}>
          <PieceSvg kind={piece} color="w" />
        </div>
      ) : (
        <span
          style={{
            fontSize: Math.max(11, size * 0.36),
            fontWeight: 800,
            color: accent,
            letterSpacing: "-0.02em",
          }}
        >
          {initials || "?"}
        </span>
      )}
      {kind === "bot" && (
        <span
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 4,
            background: accent,
            opacity: 0.75,
          }}
        />
      )}
    </div>
  );
}

export function frameForRating(rating: number | undefined) {
  if (rating === undefined) return null;
  if (rating >= 1400) return { name: "Legend", ring: "#c08cf5", glow: "rgba(192,140,245,.45)" };
  if (rating >= 1000) return { name: "Gold", ring: "#e8b44c", glow: "rgba(232,180,76,.35)" };
  if (rating >= 700) return { name: "Silver", ring: "#aeb8c2", glow: "rgba(174,184,194,.28)" };
  return { name: "Bronze", ring: "#b57a45", glow: "rgba(181,122,69,.28)" };
}
