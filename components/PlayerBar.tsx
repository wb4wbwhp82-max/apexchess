"use client";

import { useEffect, useState } from "react";
import { Color, PIECE_VALUE, PieceKind } from "@/lib/engine/types";
import { emoteGlyph } from "@/lib/emotes";
import { Avatar } from "./Avatar";
import { Clock } from "./Clock";
import { Flag } from "./Flag";
import { PieceSvg } from "./Pieces";
import { BotProfile } from "@/lib/ai/bots";
import { OwnerBadge, isOwner } from "./OwnerBadge";

const ORDER: PieceKind[] = ["p", "n", "b", "r", "q"];

export function CapturedRow({
  pieces,
  capturedColor,
  diff,
}: {
  pieces: PieceKind[];
  capturedColor: Color;
  diff: number;
}) {
  return (
    <div className="captured">
      {pieces
        .slice()
        .sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))
        .map((k, i) => (
          <PieceSvg key={`${k}-${i}`} kind={k} color={capturedColor} />
        ))}
      {diff !== 0 && <span className="material-diff">{diff > 0 ? `+${diff}` : diff}</span>}
    </div>
  );
}

export function capturedBy(color: Color, moves: { color: Color; captured?: PieceKind }[]) {
  const list: PieceKind[] = [];
  let score = 0;
  for (const m of moves) {
    if (m.color !== color || !m.captured) continue;
    list.push(m.captured);
    score += PIECE_VALUE[m.captured];
  }
  return { list, score };
}

export function PlayerBar({
  name,
  country,
  rating,
  kind,
  color,
  captured,
  materialDiff,
  ms,
  active,
  running,
  initial,
  lastAt,
  serverOffset,
  thinking,
  bot,
  isSelf,
  ratingLabel,
  avatar,
  emote,
}: {
  name: string;
  country: string;
  rating: number;
  kind: "user" | "guest" | "bot";
  color: Color;
  captured: PieceKind[];
  materialDiff: number;
  ms: number;
  active: boolean;
  running: boolean;
  initial: number;
  lastAt: number;
  serverOffset?: number;
  thinking?: boolean;
  bot?: BotProfile;
  isSelf?: boolean;
  ratingLabel?: string;
  avatar?: string | null;
  emote?: { id: string; at: number } | null;
}) {
  return (
    <div className={`player-bar${isSelf ? " self" : ""}`}>
      <div className="avatar-wrap">
        <Avatar
          name={name}
          size={38}
          kind={kind}
          accent={bot?.accent ?? "#81b64c"}
          src={avatar ?? bot?.image}
          rating={kind === "bot" ? undefined : rating}
        />
        {emote && <EmoteBubble emote={emote} />}
      </div>
      <div className="pinfo">
        <div className="pname">
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
          {isOwner({ name, kind }) && <OwnerBadge />}
          <Flag code={country} size={16} />
          <span className="prating">{ratingLabel ?? rating}</span>
        </div>
        <div className="prow">
          <CapturedRow pieces={captured} capturedColor={color === "w" ? "b" : "w"} diff={materialDiff} />
          {thinking && (
            <span className="thinking">
              <i className="dotp" />
              <i className="dotp" />
              <i className="dotp" />
              thinking
            </span>
          )}
        </div>
      </div>
      <Clock
        ms={ms}
        active={active}
        running={active && running}
        initial={initial}
        lastAt={lastAt}
        serverOffset={serverOffset}
      />
    </div>
  );
}

function EmoteBubble({ emote }: { emote: { id: string; at: number } }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    setVisible(true);
    const t = window.setTimeout(() => setVisible(false), 3800);
    return () => window.clearTimeout(t);
  }, [emote.at]);
  if (!visible) return null;
  return (
    <span className="emote-bubble" key={emote.at} role="status">
      {emoteGlyph(emote.id)}
    </span>
  );
}
