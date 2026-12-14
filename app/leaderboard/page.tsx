"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { ChallengePlayer } from "@/components/ChallengePlayer";
import { CountUp } from "@/components/CountUp";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { ModeEmblem } from "@/components/ModeEmblem";
import { OwnerBadge, isOwner } from "@/components/OwnerBadge";
import { useSession } from "@/components/Providers";
import { api } from "@/lib/client/api";
import { LeaderboardRow } from "@/lib/client/types";
import { MODE_INFO } from "@/lib/ai/bots";
import { Mode, RatingCategory } from "@/lib/engine/types";

const CATEGORIES: { id: RatingCategory; label: string }[] = [
  { id: "bullet", label: "Bullet" },
  { id: "blitz", label: "Blitz" },
  { id: "rapid", label: "Rapid" },
];

export default function LeaderboardPage() {
  const { profile } = useSession();
  const [mode, setMode] = useState<Mode>("standard");
  const [category, setCategory] = useState<RatingCategory>("blitz");
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Refresh when the page is shown, when a win happens in another tab, and
  // once a minute while it stays open. A hidden tab makes no requests.
  useEffect(() => {
    let stop = false;
    let last = 0;
    let first = true;
    const load = (force = false) => {
      if (document.visibilityState === "hidden") return;
      if (!force && Date.now() - last < 5000) return;
      last = Date.now();
      if (first) setLoading(true);
      api<{ rows: LeaderboardRow[] }>(`/api/leaderboard?mode=${mode}&category=${category}`)
        .then((res) => {
          if (!stop) setRows(res.rows);
        })
        .catch(() => undefined)
        .finally(() => {
          if (stop) return;
          first = false;
          setLoading(false);
        });
    };
    load(true);
    const id = window.setInterval(() => load(), 60_000);
    const onVisible = () => load();
    const onWin = (event: StorageEvent) => {
      if (event.key === "apex.win") load(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("storage", onWin);
    return () => {
      stop = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("storage", onWin);
    };
  }, [category, mode]);

  const info = MODE_INFO.find((m) => m.id === mode)!;

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Top players</div>
          <h1 className="page-title">Leaderboard</h1>
          <p className="page-sub">
            Four modes, and bullet, blitz and rapid have a separate rating in each one. Everyone starts
            at 500. The more games you play, the less each result moves your rating.
          </p>
        </div>
        <span className="chip chip-green">
          <Icon name="trophy" size={13} /> {info.name}
        </span>
      </div>

      <div className="panel mode-tabs" style={{ padding: 6, display: "flex", flexWrap: "wrap", gap: 2, marginBottom: 16 }}>
        {MODE_INFO.map((m) => (
          <button
            key={m.id}
            className={`tc-tab${mode === m.id ? " active" : ""}`}
            style={{ borderBottom: 0, borderRadius: 5, padding: "8px 14px", marginBottom: 0 }}
            onClick={() => setMode(m.id)}
          >
            <ModeEmblem mode={m.id} size={20} flat />
            {m.short}
          </button>
        ))}
      </div>

      <div className="panel mode-tabs" style={{ padding: 6, display: "inline-flex", gap: 2, marginBottom: 16 }}>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            className={`tc-tab${category === c.id ? " active" : ""}`}
            style={{ borderBottom: 0, borderRadius: 5, padding: "7px 13px", marginBottom: 0 }}
            onClick={() => setCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">{info.name} standings</span>
          <span className="small muted">
            {rows.length} player{rows.length === 1 ? "" : "s"}
          </span>
        </div>
        {rows.length === 0 && loading ? (
          <div aria-busy="true" aria-label="Loading players">
            {Array.from({ length: 7 }).map((_, i) => (
              <div className="sk-row" key={i}>
                <span className="sk sk-line" style={{ width: 22 }} />
                <span className="sk sk-dot" />
                <span className="sk sk-line" style={{ width: `${38 + ((i * 13) % 32)}%` }} />
                <span className="sk sk-line" style={{ width: 44, marginLeft: "auto" }} />
              </div>
            ))}
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 54 }}>#</th>
                  <th>Player</th>
                  <th>Rating</th>
                  <th>Games</th>
                  <th className="lb-record">W / D / L</th>
                  <th aria-label="Challenge" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const isYou = !!profile && row.kind === profile.kind && row.id === profile.id;
                  return (
                  <tr key={`${row.kind}-${row.id}`} className={isYou ? "you-row" : undefined}>
                    <td>
                      <span className={`rank-num${i < 3 ? " top" : ""}`}>{i + 1}</span>
                    </td>
                    <td>
                      <Link href={`/profile/${row.id}`} className="player-cell">
                        <Avatar
                          name={row.name}
                          size={30}
                          kind={row.kind}
                          accent="#81b64c"
                          src={row.avatar}
                          rating={row.rating}
                        />
                        {isOwner(row) && <OwnerBadge />}
                        <Flag code={row.country} size={16} />
                        <span className="nm">{row.name}</span>
                        {isYou && <span className="you-chip">you</span>}
                        {(row.streak ?? 0) >= 2 && (
                          <span className="streak-chip" title={`${row.streak} wins in a row`}>
                            <Icon name="flame" size={11} /> {row.streak}
                          </span>
                        )}
                      </Link>
                    </td>
                    <td style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                      <CountUp value={row.rating} />
                    </td>
                    <td className="muted">{row.games}</td>
                    <td className="wl lb-record">
                      {row.wins} / {row.draws} / {row.losses}
                    </td>
                    <td style={{ width: 40, paddingRight: 8 }}>
                      {!isYou && row.kind === "user" && (
                        <ChallengePlayer
                          target={{ id: row.id, kind: "user", name: row.name }}
                          compact
                        />
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && rows.length === 0 && (
          <div className="empty-state">
            <h3>No players yet</h3>
            <p>Win a game to put your name on it.</p>
            <Link href="/" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>
              Play now
            </Link>
          </div>
        )}
      </div>
      <p className="small muted" style={{ marginTop: 12 }}>
        Members only. Only games with a clock change a rating. A draw never lowers your rating. Pick
        bullet, blitz or rapid to see that rating.
      </p>
    </>
  );
}
