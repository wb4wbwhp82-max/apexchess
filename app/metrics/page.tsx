"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { api } from "@/lib/client/api";

type Report = {
  days: { day: string; counts: Record<string, number> }[];
  totals: Record<string, number>;
};

const ROWS: { key: string; label: string; hint: string }[] = [
  { key: "visit", label: "Visits", hint: "One per browser session per day" },
  { key: "game_start", label: "Games started", hint: "Online and bot games" },
  { key: "game_finish", label: "Games finished", hint: "Saved results" },
  { key: "signup", label: "Sign-ups", hint: "New member accounts" },
];

function shortDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default function MetricsPage() {
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api<Report>("/api/metrics"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the counts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const todayRow = data?.days.find((row) => row.day === today);
  const days = data ? [...data.days].reverse() : [];

  if (error && !data) {
    return (
      <div className="card card-pad">
        <div className="eyebrow">Owner only</div>
        <h1 className="page-title" style={{ marginBottom: 6 }}>
          Site counts
        </h1>
        <p className="muted" style={{ marginBottom: 14 }}>
          {error}
        </p>
        <Link href="/" className="btn btn-primary btn-sm">
          <Icon name="play" size={14} filled /> Back to Play
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Owner only</div>
          <h1 className="page-title">Site counts</h1>
          <p className="page-sub">
            Four simple numbers. A visit counts once per browser session per day.
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={() => void load()} disabled={loading}>
          <Icon name="reset" size={14} /> {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      <div className="metrics-cards">
        {ROWS.map((row) => (
          <div className="card card-pad metrics-card" key={row.key}>
            <span className="small muted">{row.label}</span>
            <b>{todayRow?.counts[row.key] ?? 0}</b>
            <span className="small muted">today</span>
            <span className="metrics-total">
              {data?.totals[row.key] ?? 0} in the last 7 days
            </span>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Last 7 days</span>
          <span className="small muted">UTC days</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr>
                <th>Day</th>
                {ROWS.map((row) => (
                  <th key={row.key}>{row.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map((row) => (
                <tr key={row.day}>
                  <td>{row.day === today ? "Today" : shortDay(row.day)}</td>
                  {ROWS.map((item) => (
                    <td key={item.key} style={{ fontVariantNumeric: "tabular-nums" }}>
                      {row.counts[item.key] ?? 0}
                    </td>
                  ))}
                </tr>
              ))}
              {!days.length && (
                <tr>
                  <td colSpan={ROWS.length + 1} className="muted">
                    No counts yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <div className="card-title" style={{ marginBottom: 6 }}>
          What each number means
        </div>
        {ROWS.map((row) => (
          <p className="small muted" key={row.key} style={{ marginBottom: 4 }}>
            <b style={{ color: "var(--text)" }}>{row.label}:</b> {row.hint}.
          </p>
        ))}
      </div>
    </>
  );
}
