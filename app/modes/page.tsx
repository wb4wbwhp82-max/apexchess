"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ModeClip } from "@/components/ModeClip";
import { ModeEmblem } from "@/components/ModeEmblem";
import { useSession } from "@/components/Providers";
import { MODE_INFO } from "@/lib/ai/bots";
import { Mode } from "@/lib/engine/types";

const RULES: Record<Mode, string> = {
  standard: "The game you already know. Normal chess rules, a normal board.",
  mutate: "Take a piece and your piece learns how it moves. That is the whole rule.",
  shrink: "The board is 10 × 10. Every four rounds, the outer ring falls away.",
  royale: "Mutate and Shrink in one game. Copy moves while the board closes in.",
};

const POINTS: Record<Mode, string[]> = {
  standard: ["Normal chess rules", "8 × 8 board", "Rated when a clock is used"],
  mutate: ["Every capture copies a move", "A piece holds two copied moves", "8 × 8 board"],
  shrink: [
    "10 × 10 board with 20 pieces per side",
    "The edge turns red one round early",
    "Pieces on the edge are lost",
  ],
  royale: [
    "Capture to copy moves",
    "The outer ring falls every four rounds",
    "10 × 10 board with 20 pieces per side",
  ],
};

export default function ModesPage() {
  const { profile } = useSession();

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Learn. Watch. Play.</div>
          <h1 className="page-title">Game modes</h1>
          <p className="page-sub">
            Four ways to play. Watch a short clip of each one, then try it. The clips are
            optional and use the real rules.
          </p>
        </div>
        <span className="chip chip-green">
          <Icon name="grid" size={13} /> 4 modes
        </span>
      </div>

      <div className="mode-showcase">
        {MODE_INFO.map((m) => (
          <section className="card mode-feature" data-mode={m.id} key={m.id}>
            <div className="mode-feature-clip">
              <ModeClip mode={m.id} />
            </div>

            <div className="mode-feature-copy">
              <div className="row gap-12">
                <ModeEmblem mode={m.id} size={54} />
                <div>
                  <div className="eyebrow" style={{ marginBottom: 3 }}>
                    {m.size} × {m.size} board
                  </div>
                  <h2 className="mode-feature-title">{m.name}</h2>
                </div>
              </div>

              <p className="mode-feature-rule">{RULES[m.id]}</p>

              <ul className="mode-points">
                {POINTS[m.id].map((point) => (
                  <li key={point}>
                    <Icon name="check" size={13} />
                    {point}
                  </li>
                ))}
              </ul>

              <div className="mode-feature-meta">
                <span className="chip">
                  Your rating: {profile?.ratings[m.id].rating ?? 500}
                </span>
                {m.id !== "standard" && <span className="chip chip-orange">Special rule</span>}
              </div>

              <div className="mode-feature-actions">
                <Link className="btn btn-primary" href={`/?mode=${m.id}`}>
                  <Icon name="play" size={15} filled /> Play {m.short}
                </Link>
                <Link
                  className="btn btn-secondary"
                  href={`/bot/training?mode=${m.id}&tc=5%2B0&color=w`}
                >
                  <Icon name="bot" size={15} /> Practice vs Milo
                </Link>
              </div>
            </div>
          </section>
        ))}
      </div>

      <p className="small muted" style={{ marginTop: 14 }}>
        Each clip plays only when you press play. You can pause it or watch it again at any time.
      </p>
    </>
  );
}
