"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { ChallengePlayer } from "@/components/ChallengePlayer";
import { CountUp } from "@/components/CountUp";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { ModeEmblem } from "@/components/ModeEmblem";
import { OwnerBadge, isOwner } from "@/components/OwnerBadge";
import { useSession } from "@/components/Providers";
import { ApiError, api, timeAgo } from "@/lib/client/api";
import { EloChange, RatingInfo, StatsInfo } from "@/lib/client/types";
import { MODE_INFO } from "@/lib/ai/bots";
import { Mode, RatingCategory } from "@/lib/engine/types";

const CATEGORIES: { id: RatingCategory; label: string }[] = [
  { id: "bullet", label: "Bullet" },
  { id: "blitz", label: "Blitz" },
  { id: "rapid", label: "Rapid" },
];
import styles from "../profile.module.css";

interface ProfileData {
  id: string;
  kind: "user" | "guest";
  name: string;
  country: string;
  avatar: string | null;
  createdAt: number;
  streak: number;
  bestStreak: number;
  ratings: Record<Mode, RatingInfo>;
  stats: Record<Mode, StatsInfo>;
  ratingsByCategory: Record<Mode, Record<RatingCategory, RatingInfo>> | null;
  statsByCategory: Record<Mode, Record<RatingCategory, StatsInfo>> | null;
}

interface RecentGame {
  id: string;
  mode: Mode;
  tcId: string;
  date: number;
  color: "w" | "b";
  opponent: { name: string; rating: number; country: string };
  winner: "w" | "b" | null;
  reason: string;
  moves: number;
  elo: EloChange | null;
}

interface HistoryPoint {
  mode: Mode;
  category: RatingCategory | null;
  date: number;
  rating: number;
}

interface ProfileResponse {
  profile: ProfileData;
  recent: RecentGame[];
  history: HistoryPoint[];
}

function sparkline(values: number[]) {
  if (!values.length) return null;
  const width = 320;
  const height = 92;
  const padX = 6;
  const padY = 11;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const step = values.length > 1 ? (width - padX * 2) / (values.length - 1) : 0;
  const points = values.map((value, index) => {
    const ratio = span === 0 ? 0.5 : (value - min) / span;
    return {
      x: values.length === 1 ? width / 2 : padX + index * step,
      y: padY + (height - padY * 2) * (1 - ratio),
    };
  });
  const line = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const area = `M${points[0].x},${height - padY} L${line} L${points[points.length - 1].x},${height - padY} Z`;
  return { line, area, points, min, max };
}

function RatingTrend({ values }: { values: number[] }) {
  const series = sparkline(values);
  if (!series) return <span className={styles.trendEmpty} aria-hidden="true">—</span>;
  const last = series.points[series.points.length - 1];
  return (
    <svg className={styles.trend} viewBox="0 0 320 92" aria-hidden="true">
      <polyline
        points={series.line}
        fill="none"
        stroke="#81b64c"
        strokeWidth={1.6}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={last.x} cy={last.y} r={7} fill="#c9f29a" />
    </svg>
  );
}

export default function ProfilePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const router = useRouter();
  const { profile: me } = useSession();
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [graphMode, setGraphMode] = useState<Mode>("standard");
  const [graphCategory, setGraphCategory] = useState<RatingCategory>("blitz");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!id) {
      setStatus("missing");
      return;
    }
    let stop = false;
    setStatus("loading");
    api<ProfileResponse>(`/api/profile/${encodeURIComponent(id)}`)
      .then((res) => {
        if (stop) return;
        setData(res);
        setStatus("ready");
        const categoryGames = (category: RatingCategory) =>
          MODE_INFO.reduce(
            (sum, mode) => sum + (res.profile.ratingsByCategory?.[mode.id]?.[category]?.games ?? 0),
            0,
          );
        const bestCategory = (["bullet", "blitz", "rapid"] as const).reduce(
          (winner, category) =>
            categoryGames(category) > categoryGames(winner) ? category : winner,
          "blitz" as RatingCategory,
        );
        if (categoryGames(bestCategory) > 0) setGraphCategory(bestCategory);
        const best = MODE_INFO.reduce((winner, mode) => {
          const games =
            res.profile.ratingsByCategory?.[mode.id]?.[bestCategory]?.games ??
            res.profile.ratings[mode.id].games;
          const winGames =
            res.profile.ratingsByCategory?.[winner.id]?.[bestCategory]?.games ??
            res.profile.ratings[winner.id].games;
          return games > winGames ? mode : winner;
        }, MODE_INFO[0]);
        setGraphMode(best.id);
      })
      .catch((err) => {
        if (stop) return;
        setStatus(err instanceof ApiError && err.status === 404 ? "missing" : "error");
      });
    return () => {
      stop = true;
    };
  }, [id, reload]);

  const profile = data?.profile;
  const points = useMemo(
    () =>
      data
        ? data.history.filter(
            (point) => point.mode === graphMode && point.category === graphCategory,
          )
        : [],
    [data, graphMode, graphCategory],
  );
  const graph = useMemo(() => sparkline(points.map((point) => point.rating)), [points]);
  const isSelf = !!me && !!profile && me.id === profile.id && me.kind === profile.kind;

  if (status === "loading") {
    return (
      <>
        <div className="page-head">
          <div>
            <div className="eyebrow">Player profile</div>
            <h1 className="page-title">Player profile</h1>
          </div>
        </div>
        <div className="card card-pad">
          <p className="muted small">Loading profile…</p>
        </div>
      </>
    );
  }

  if (status === "missing" || status === "error" || !data || !profile) {
    return (
      <div className={`card card-pad ${styles.centerState}`}>
        <div className={styles.stateIcon}>
          <Icon name="user" size={26} />
        </div>
        <h1>{status === "missing" ? "Player not found" : "Could not load this profile"}</h1>
        <p>
          {status === "missing"
            ? "This player may have been removed, or the link is wrong."
            : "Check your connection and try again."}
        </p>
        <div className="row gap-8" style={{ justifyContent: "center" }}>
          {status === "error" && (
            <button className="btn btn-primary btn-sm" onClick={() => setReload((value) => value + 1)}>
              Try again
            </button>
          )}
          <Link href="/leaderboard" className="btn btn-secondary btn-sm">
            <Icon name="trophy" size={14} /> Back to leaderboard
          </Link>
        </div>
      </div>
    );
  }

  const totalGames = MODE_INFO.reduce((sum, mode) => sum + profile.ratings[mode.id].games, 0);
  const totalWins = MODE_INFO.reduce((sum, mode) => sum + profile.stats[mode.id].wins, 0);
  const joined = new Date(profile.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const graphName = MODE_INFO.find((mode) => mode.id === graphMode)!.name;

  return (
    <>
      <div className="page-head">
        <div className={styles.head}>
          <Avatar
            name={profile.name}
            size={76}
            kind={profile.kind}
            accent="#81b64c"
            src={profile.avatar}
            rating={profile.ratings.standard.rating}
          />
          <div className={styles.identity}>
            <div className="eyebrow">Player profile</div>
            <h1 className={`page-title ${styles.name}`}>{profile.name}</h1>
            <p className="page-sub">
              <span className={styles.meta}>
                {isOwner(profile) && <OwnerBadge size={20} />}
                <Flag code={profile.country} size={16} />
                {profile.country} · Joined {joined}
              </span>
            </p>
          </div>
        </div>
        <div className={styles.headActions}>
          <span className={`chip${profile.kind === "user" ? " chip-green" : ""}`}>
            {profile.kind === "guest" ? "GUEST" : "MEMBER"}
          </span>
          {me && !isSelf && (
            <ChallengePlayer
              target={{ id: profile.id, kind: profile.kind, name: profile.name }}
            />
          )}
          <Link href="/leaderboard" className="btn btn-secondary btn-sm">
            <Icon name="chevronLeft" size={14} /> Back to leaderboard
          </Link>
        </div>
      </div>

      <div className={`card card-pad ${styles.statBar}`}>
        <div className={styles.stat}>
          <b><CountUp value={profile.streak} /></b>
          <span>win streak</span>
        </div>
        <div className={styles.stat}>
          <b><CountUp value={profile.bestStreak} /></b>
          <span>best streak</span>
        </div>
        <div className={styles.stat}>
          <b><CountUp value={totalGames} /></b>
          <span>rated games</span>
        </div>
        <div className={styles.stat}>
          <b><CountUp value={totalWins} /></b>
          <span>total wins</span>
        </div>
      </div>

      <div className="panel mode-tabs" style={{ padding: 6, display: "inline-flex", gap: 2, marginBottom: 16 }}>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            className={`tc-tab${graphCategory === c.id ? " active" : ""}`}
            style={{ borderBottom: 0, borderRadius: 5, padding: "7px 13px", marginBottom: 0 }}
            onClick={() => setGraphCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {!profile.ratingsByCategory && (
        <p className="small muted" style={{ marginTop: -6, marginBottom: 12 }}>
          This player has no games since the clock split. The old overall rating shows in each group
          until they play a clock game.
        </p>
      )}

      <div className={styles.modeGrid}>
        {MODE_INFO.map((mode) => {
          const rating =
            profile.ratingsByCategory?.[mode.id]?.[graphCategory] ?? profile.ratings[mode.id];
          const stat =
            profile.statsByCategory?.[mode.id]?.[graphCategory] ?? profile.stats[mode.id];
          const trend = data.history
            .filter((point) => point.mode === mode.id && point.category === graphCategory)
            .map((point) => point.rating);
          return (
            <button
              key={mode.id}
              type="button"
              className={`card card-pad ${styles.modeCard}${graphMode === mode.id ? ` ${styles.modeCardActive}` : ""}`}
              onClick={() => setGraphMode(mode.id)}
              aria-pressed={graphMode === mode.id}
              aria-label={`Show ${mode.name} ${graphCategory} rating history`}
            >
              <span className={styles.modeTop}>
                <ModeEmblem mode={mode.id} size={28} flat />
                <span className={styles.modeName}>{mode.short}</span>
                <span className={styles.modeRight}>
                  <RatingTrend values={trend} />
                  <b className={styles.modeRating}>
                    <CountUp value={rating.rating} />
                  </b>
                </span>
              </span>
              <span className={styles.modeMeta}>
                <span>{graphCategory} · {rating.games} games</span>
                <span>
                  {stat.wins}W · {stat.draws}D · {stat.losses}L
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className={`card card-pad ${styles.graphCard}`}>
        <div className={styles.graphHead}>
          <div>
            <div className="card-title">Rating history</div>
            <div className="small muted">
              {graphName} · {graphCategory} ·{" "}
              {points.length
                ? `last ${points.length} rated game${points.length === 1 ? "" : "s"}`
                : "no rated games yet"}
            </div>
          </div>
          <span className="chip chip-green">
            {(profile.ratingsByCategory?.[graphMode]?.[graphCategory] ?? profile.ratings[graphMode])
              .rating}{" "}
            Elo
          </span>
        </div>
        {graph ? (
          <div>
            <svg
              className={styles.spark}
              viewBox="0 0 320 92"
              role="img"
              aria-label={`${graphName} rating history`}
            >
              <defs>
                <linearGradient id="profile-spark-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#81b64c" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#81b64c" stopOpacity="0" />
                </linearGradient>
              </defs>
              {graph.points.length > 1 && <path d={graph.area} fill="url(#profile-spark-fill)" />}
              <polyline
                points={graph.line}
                fill="none"
                stroke="#81b64c"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              {graph.points.map((point, index) => (
                <circle
                  key={index}
                  cx={point.x}
                  cy={point.y}
                  r={index === graph.points.length - 1 ? 3.6 : 1.8}
                  fill={index === graph.points.length - 1 ? "#c9f29a" : "#81b64c"}
                  stroke={index === graph.points.length - 1 ? "#1f2a12" : "none"}
                  strokeWidth="1.4"
                />
              ))}
            </svg>
            <div className={styles.axis}>
              <span>{graph.min}</span>
              <span>{graph.max}</span>
            </div>
          </div>
        ) : (
          <div className={styles.emptyGraph}>
            No rated {graphCategory} games in {graphName} yet. Play a rated game to start the line.
          </div>
        )}
        <p className="small muted" style={{ marginTop: 10 }}>
          Pick a clock group and a mode card to change the graph.
        </p>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Recent games</span>
          <span className="small muted">
            {data.recent.length ? `${data.recent.length} shown` : "No finished games"}
          </span>
        </div>
        {data.recent.length ? (
          <div className={styles.tableWrap}>
            <table className={`table ${styles.gamesTable}`}>
              <thead>
                <tr>
                  <th>Result</th>
                  <th>Mode</th>
                  <th>Opponent</th>
                  <th>Elo</th>
                  <th>Moves</th>
                  <th>When</th>
                  <th aria-label="Open replay" />
                </tr>
              </thead>
              <tbody>
                {data.recent.map((game) => {
                  const out = game.winner === null ? "draw" : game.winner === game.color ? "win" : "loss";
                  const mode = MODE_INFO.find((item) => item.id === game.mode);
                  const url = `/game/${game.id}?review=1`;
                  return (
                    <tr
                      key={game.id}
                      className={styles.gameRow}
                      role="link"
                      tabIndex={0}
                      aria-label={`${out === "win" ? "Win" : out === "loss" ? "Loss" : "Draw"} against ${game.opponent.name}. Open replay.`}
                      onClick={() => router.push(url)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          router.push(url);
                        }
                      }}
                    >
                      <td>
                        <span className={`result-tag ${out}`}>
                          {out === "win" ? "WIN" : out === "loss" ? "LOSS" : "DRAW"}
                        </span>
                      </td>
                      <td>
                        <span className={styles.modeCell}>
                          <ModeEmblem mode={game.mode} size={18} flat /> {mode?.short ?? game.mode}
                        </span>
                      </td>
                      <td>
                        <span className="player-cell">
                          <Avatar name={game.opponent.name} size={24} kind="guest" accent="#81b64c" />
                          <Flag code={game.opponent.country} size={14} />
                          <span className="nm">{game.opponent.name}</span>
                          <span className="muted small">{game.opponent.rating}</span>
                        </span>
                      </td>
                      <td>
                        <span className={game.elo ? (game.elo.delta >= 0 ? styles.up : styles.down) : "muted"}>
                          {game.elo ? `${game.elo.delta >= 0 ? "+" : ""}${game.elo.delta}` : "—"}
                        </span>
                      </td>
                      <td className="muted">{Math.ceil(game.moves / 2)}</td>
                      <td className={styles.date}>{timeAgo(game.date)}</td>
                      <td>
                        <Icon name="eye" size={14} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.emptyGames}>
            <b>No finished games yet</b>
            <span>Play a bot or a live game to fill this list.</span>
            <Link href="/" className="btn btn-primary btn-sm">
              Play now
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
