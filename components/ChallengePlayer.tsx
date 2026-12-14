"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { useToast } from "./Providers";
import { api } from "@/lib/client/api";
import { copyText } from "@/lib/client/clipboard";
import { MODE_INFO, TIME_CONTROLS, modeInfo } from "@/lib/ai/bots";
import { Mode } from "@/lib/engine/types";

export function ChallengePlayer({
  target,
  compact = false,
}: {
  target: { id: string; kind: "user" | "guest"; name: string };
  compact?: boolean;
}) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("standard");
  const [tcId, setTcId] = useState("5+0");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setError("");
      setBusy(false);
      setCode(null);
    }
  }, [open]);

  const create = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ code: string }>("/api/duel", {
        method: "POST",
        body: JSON.stringify({
          mode,
          tcId,
          targetId: target.id,
          targetKind: target.kind,
        }),
      });
      setCode(res.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the challenge.");
    } finally {
      setBusy(false);
    }
  };

  const link = code
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/duel/${code}`
    : "";

  return (
    <>
      {compact ? (
        <button
          type="button"
          className="icon-btn"
          title={`Challenge ${target.name}`}
          aria-label={`Challenge ${target.name}`}
          onClick={() => setOpen(true)}
        >
          <Icon name="swords" size={16} />
        </button>
      ) : (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>
          <Icon name="swords" size={15} /> Challenge
        </button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={`Challenge ${target.name}`}>
        {!code ? (
          <>
            <p className="small muted" style={{ marginBottom: 16 }}>
              Pick a mode and a clock. {target.name} gets the invite in their alerts. The game starts
              when they accept.
            </p>
            {error && <div className="form-error">{error}</div>}
            <div className="field">
              <label>Mode</label>
              <select className="select" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                {MODE_INFO.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.size}×{m.size})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Time control</label>
              <select className="select" value={tcId} onChange={(e) => setTcId(e.target.value)}>
                {TIME_CONTROLS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.initial > 0 ? t.label : "Unlimited"} · {t.category}
                  </option>
                ))}
              </select>
            </div>
            <button className="btn btn-primary btn-block" onClick={create} disabled={busy}>
              <Icon name="share" size={16} />
              {busy ? "Sending…" : `Challenge ${target.name}`}
            </button>
            <p className="small muted center" style={{ marginTop: 12 }}>
              {modeInfo(mode).name} · {tcId}. Rated when a clock is used.
            </p>
          </>
        ) : (
          <>
            <div className="puzzle-status ok" style={{ marginBottom: 14 }}>
              Challenge sent. {target.name} will see it in their alerts. You can also send the link
              below.
            </div>
            <div className="invite-link">
              <input className="input" readOnly value={link} onFocus={(e) => e.target.select()} />
              <button
                className="btn btn-primary"
                onClick={async () => {
                  const ok = await copyText(link);
                  if (ok) showToast("Challenge link copied.");
                }}
              >
                <Icon name="copy" size={16} /> Copy
              </button>
            </div>
            <div className="row gap-8" style={{ marginTop: 12 }}>
              <Link href={`/duel/${code}`} className="btn btn-secondary grow">
                <Icon name="play" size={15} /> Open waiting page
              </Link>
              <button className="btn btn-ghost" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <p className="small muted center" style={{ marginTop: 12 }}>
              Keep the waiting page open. The board starts when {target.name} accepts.
            </p>
          </>
        )}
      </Modal>
    </>
  );
}
