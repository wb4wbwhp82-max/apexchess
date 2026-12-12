"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import { ModeEmblem } from "@/components/ModeEmblem";
import { Modal } from "@/components/Modal";
import { BOTS, MODE_INFO, TIME_CONTROLS, BotProfile, modeInfo } from "@/lib/ai/bots";
import { Mode } from "@/lib/engine/types";

export default function BotsPage() {
  return (
    <Suspense fallback={null}>
      <BotsInner />
    </Suspense>
  );
}

function BotsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [selected, setSelected] = useState<BotProfile | null>(null);
  const [mode, setMode] = useState<Mode>((params.get("mode") as Mode) || "standard");
  const [color, setColor] = useState<"w" | "b" | "random">("random");
  const [tcId, setTcId] = useState("10+0");

  useEffect(() => {
    const m = params.get("mode") as Mode | null;
    if (m && MODE_INFO.some((x) => x.id === m)) setMode(m);
    // Old links turn the "+" into a space. Put it back before the check.
    const t = params.get("tc")?.replace(/\s+/g, "+");
    if (t && TIME_CONTROLS.some((x) => x.id === t)) setTcId(t);
    const b = params.get("bot");
    if (b) {
      const found = BOTS.find((x) => x.id === b);
      if (found) setSelected(found);
    }
  }, [params]);

  const info = modeInfo(mode);
  const start = () => {
    if (!selected) return;
    const resolved = color === "random" ? (Math.random() < 0.5 ? "w" : "b") : color;
    router.push(`/bot/${selected.id}?mode=${mode}&tc=${encodeURIComponent(tcId)}&color=${resolved}`);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Single player</div>
          <h1 className="page-title">Bots</h1>
          <p className="page-sub">
            Five very different players. Each one has a style you can learn to beat. They play every mode,
            and your games are rated and saved.
          </p>
        </div>
        <span className="chip chip-green">
          <Icon name="bot" size={13} /> 5 players
        </span>
      </div>

      <div className="bots-grid">
        {BOTS.map((bot) => (
          <div className="bot-card" key={bot.id}>
            <Avatar name={bot.name} kind="bot" accent={bot.accent} size={54} src={bot.image} />
            <div className="bmain">
              <h3>
                {bot.name}
                <span className="chip" style={{ color: bot.accent, borderColor: `${bot.accent}44` }}>
                  {bot.elo} Elo
                </span>
              </h3>
              <div className="btitle">{bot.title}</div>
              <p className="bblurb">{bot.blurb}</p>
              <div className="skill-bars">
                <Skill label="Planning" value={bot.depth / 5} />
                <Skill label="Tactics" value={Math.min(1, bot.synergyBias / 100 + 0.25)} />
                <Skill label="Speed" value={Math.max(0.15, 1 - bot.timeMs / 2500)} />
              </div>
              <div className="row between">
                <span className="bot-meta">
                  <Icon name="bolt" size={13} /> Thinks ~{(bot.timeMs / 1000).toFixed(1)}s per move
                </span>
                <button className="btn btn-secondary btn-sm" onClick={() => setSelected(bot)}>
                  Play
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <div className="row between wrap gap-10">
          <div>
            <div className="card-title" style={{ marginBottom: 4 }}>
              How the bots think
            </div>
            <p className="small muted" style={{ maxWidth: 760 }}>
              Each bot looks ahead in its own way. The computer checks many moves in the background, so the
              board never freezes. Some play safe, some take risks, and some wait for your first mistake.
            </p>
          </div>
          <div className="row gap-8">
            <span className="chip">Looks ahead</span>
            <span className="chip">Runs in browser</span>
            <span className="chip">4 modes</span>
          </div>
        </div>
      </div>

      <Modal open={!!selected} onClose={() => setSelected(null)} title={`Play ${selected?.name ?? ""}`}>
        {selected && (
          <>
            <div className="row gap-12" style={{ marginBottom: 16 }}>
              <Avatar name={selected.name} kind="bot" accent={selected.accent} size={52} src={selected.image} />
              <div>
                <div style={{ fontWeight: 700 }}>{selected.name}</div>
                <div className="small muted">
                  {selected.elo} Elo · {selected.title}
                </div>
                <div className="small muted">{selected.persona}</div>
              </div>
            </div>
            <div className="field">
              <label>Mode</label>
              <div className="mode-picker">
                {MODE_INFO.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`mode-pick${mode === m.id ? " active" : ""}`}
                    onClick={() => setMode(m.id)}
                    aria-pressed={mode === m.id}
                  >
                    <ModeEmblem mode={m.id} size={26} flat />
                    <span>{m.short}</span>
                  </button>
                ))}
              </div>
              <span className="small muted">{info.description}</span>
            </div>
            <div className="field">
              <label>Your color</label>
              <div className="tabs" style={{ marginBottom: 0 }}>
                {(["w", "b", "random"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`tab${color === c ? " active" : ""}`}
                    onClick={() => setColor(c)}
                  >
                    {c === "w" ? "White" : c === "b" ? "Black" : "Random"}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Time control</label>
              <select className="select" value={tcId} onChange={(e) => setTcId(e.target.value)}>
                {TIME_CONTROLS.map((t) => (
                  <option value={t.id} key={t.id}>
                    {t.initial > 0 ? t.label : "Unlimited"} · {t.category}
                  </option>
                ))}
              </select>
            </div>
            <button className="btn btn-primary btn-block btn-lg" onClick={start}>
              <Icon name="play" size={16} filled /> Start match
            </button>
          </>
        )}
      </Modal>
    </>
  );
}

function Skill({ label, value }: { label: string; value: number }) {
  return (
    <div className="skill-bar">
      <span style={{ width: 58 }}>{label}</span>
      <span className="track">
        <span className="fill" style={{ width: `${Math.round(Math.min(1, Math.max(0.08, value)) * 100)}%` }} />
      </span>
    </div>
  );
}
