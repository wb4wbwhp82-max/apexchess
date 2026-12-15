"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { ModeEmblem } from "@/components/ModeEmblem";
import { Modal } from "@/components/Modal";
import { Avatar } from "@/components/Avatar";
import { CountUp } from "@/components/CountUp";
import { Flag } from "@/components/Flag";
import { questsDone, useQuests } from "@/lib/client/quests";
import { useSession, useToast } from "@/components/Providers";
import { BOTS, MODE_INFO, TIME_CONTROLS, modeInfo, timeControlById } from "@/lib/ai/bots";
import { Mode } from "@/lib/engine/types";
import { api, getGuestId } from "@/lib/client/api";
import { copyText } from "@/lib/client/clipboard";
import { LeaderboardRow } from "@/lib/client/types";
import { dailyPuzzle, puzzleNumberForToday } from "@/lib/puzzles";
import { readBotLive } from "@/lib/client/liveGame";

function plainTime(t: { initial: number; increment: number }): string {
  if (t.initial <= 0) return "No clock";
  const minutes = Math.round(t.initial / 60);
  return t.increment > 0 ? `${minutes} min + ${t.increment} sec` : `${minutes} min, no bonus`;
}


const MODE_FEATURES: Record<Mode, string[]> = {
  standard: ["Classic rules"],
  mutate: ["Copy moves"],
  shrink: ["Board shrinks"],
  royale: ["Both twists"],
};

const CATEGORIES = [
  { id: "bullet", label: "Bullet" },
  { id: "blitz", label: "Blitz" },
  { id: "rapid", label: "Rapid" },
  { id: "unlimited", label: "Unlimited" },
] as const;

type QueueState = { status: "waiting"; since: number; waitMs: number };

type ActiveGame = {
  id: string;
  mode: Mode;
  tcId: string;
  rated: boolean;
  moves: number;
  turn: "w" | "b";
  you: "w" | "b";
  opponent: { name: string; rating: number; country: string };
  lastAt: number;
};

type LiveWaiting = {
  profileId: string;
  kind: "user" | "guest";
  name: string;
  rating: number;
  country: string;
  avatar: string | null;
  mode: Mode;
  tcId: string;
  waitMs: number;
};

type LiveGame = {
  id: string;
  mode: Mode;
  tcId: string;
  rated: boolean;
  moves: number;
  lastAt: number;
  players: {
    w: { name: string; rating: number; country: string; avatar: string | null };
    b: { name: string; rating: number; country: string; avatar: string | null };
  };
};

export default function PlayPage() {
  const { profile, loading, openAuth } = useSession();
  const profileId = profile?.id ?? null;
  const { showToast } = useToast();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("standard");
  const [tcId, setTcId] = useState("5+0");
  const [queue, setQueue] = useState<QueueState | null>(null);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [botOfferHidden, setBotOfferHidden] = useState(false);
  // Track the queue seat outside React, so a page hide or unmount can drop it.
  const queueRef = useRef(false);
  const queueMatchedRef = useRef(false);
  queueRef.current = queue !== null;
  const [now, setNow] = useState(Date.now());
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [leaders, setLeaders] = useState<LeaderboardRow[]>([]);
  const [liveGames, setLiveGames] = useState<ActiveGame[]>([]);
  const [live, setLive] = useState<{ waiting: LiveWaiting[]; games: LiveGame[] } | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const [heroGone, setHeroGone] = useState(false);

  const tc = useMemo(() => timeControlById(tcId), [tcId]);
  const category = tc.category;
  const ratedCategory = category === "unlimited" ? null : category;
  const info = modeInfo(mode);
  const ratingInfo = profile
    ? ratedCategory
      ? profile.ratingsByCategory?.[mode]?.[ratedCategory] ?? profile.ratings[mode]
      : profile.ratings[mode]
    : { rating: 500, games: 0 };
  const rating = ratingInfo.rating;
  const games = ratingInfo.games;
  const ratingLabel = ratedCategory ? `${info.short} ${ratedCategory}` : info.short;
  const ratingFor = (modeId: Mode) => {
    if (!profile) return 500;
    return ratedCategory
      ? profile.ratingsByCategory?.[modeId]?.[ratedCategory]?.rating ?? profile.ratings[modeId].rating
      : profile.ratings[modeId].rating;
  };
  const daily = useMemo(() => dailyPuzzle(), []);
  const dailyNumber = useMemo(() => puzzleNumberForToday(), []);
  const botFallback = useMemo(() => {
    return BOTS.reduce((best, b) =>
      Math.abs(b.elo - rating) < Math.abs(best.elo - rating) ? b : best,
    );
  }, [rating]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem("apex.play.tc");
    if (saved && TIME_CONTROLS.some((t) => t.id === saved)) setTcId(saved);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") window.localStorage.setItem("apex.play.tc", tcId);
  }, [tcId]);

  // A link from the Modes page opens Play with that mode already chosen.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("mode");
    if (wanted && MODE_INFO.some((m) => m.id === wanted)) setMode(wanted as Mode);
  }, []);

  useEffect(() => {
    let stop = false;
    api<{ rows: LeaderboardRow[] }>(
      `/api/leaderboard?mode=${mode}&category=${ratedCategory ?? "blitz"}`,
    )
      .then((res) => {
        if (!stop) setLeaders(res.rows.slice(0, 5));
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [mode, ratedCategory]);

  // A short public list of who is waiting and what is being played.
  useEffect(() => {
    let stop = false;
    const load = () => {
      if (document.visibilityState === "hidden") return;
      api<{ waiting: LiveWaiting[]; games: LiveGame[] }>("/api/live")
        .then((res) => {
          if (!stop) setLive({ waiting: res.waiting, games: res.games });
        })
        .catch(() => undefined);
    };
    load();
    const id = window.setInterval(load, 15_000);
    const onVisible = () => load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (!queue) return;
    const tick = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(tick);
  }, [queue]);

  // On a refresh, go straight back to the live game: a PvP game first, then a bot game.
  const resumeRef = useRef(false);
  useEffect(() => {
    if (!profileId) return;
    let stop = false;
    const load = () => {
      if (document.visibilityState === "hidden") return;
      api<{ games: ActiveGame[] }>("/api/games/active")
        .then((res) => {
          if (stop) return;
          setLiveGames(res.games);
          if (resumeRef.current) return;
          if (res.games[0]) {
            resumeRef.current = true;
            router.replace(`/game/${res.games[0].id}`);
            return;
          }
          const bot = readBotLive();
          if (bot) {
            resumeRef.current = true;
            router.replace(bot.url);
          }
        })
        .catch(() => undefined);
    };
    load();
    const id = window.setInterval(load, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, profileId]);

  const modesRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef(false);

  useEffect(() => {
    if (!queue) return;
    if (pollRef.current) return;
    pollRef.current = true;
    const id = window.setInterval(async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await api<{ status: string; gameId?: string; since?: number; waitMs?: number }>(
          `/api/queue?mode=${mode}&tcId=${tcId}`,
        );
        if (res.status === "matched" && res.gameId) {
          window.clearInterval(id);
          queueMatchedRef.current = true;
          router.push(`/game/${res.gameId}`);
          return;
        }
        if (res.status === "idle") {
          setQueue(null);
          setQueueError("The queue closed. Try again.");
        } else if (res.status === "waiting") {
          setQueue((prev) =>
            prev
              ? { status: "waiting", since: res.since ?? prev.since, waitMs: res.waitMs ?? 0 }
              : prev,
          );
        }
      } catch {
        // Keep polling; transient errors are fine.
      }
    }, 1500);
    return () => {
      window.clearInterval(id);
      pollRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue !== null, mode, tcId, router]);

  const leaveQueue = useCallback(() => {
    if (!queueRef.current || queueMatchedRef.current) return;
    queueRef.current = false;
    // keepalive lets the cancel finish after the page goes away.
    void fetch("/api/queue", {
      method: "DELETE",
      keepalive: true,
      headers: { "x-apex-guest": getGuestId() },
      credentials: "same-origin",
    }).catch(() => undefined);
  }, []);

  // Leaving the Play page or closing the tab gives up the queue seat at once,
  // so nobody is paired into a game this player will never open.
  useEffect(() => {
    if (!queue) return;
    window.addEventListener("pagehide", leaveQueue);
    return () => {
      window.removeEventListener("pagehide", leaveQueue);
      leaveQueue();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue !== null, leaveQueue]);

  const startQueueFor = useCallback(
    async (nextMode: Mode, nextTcId: string) => {
      if (!profile) return;
      queueMatchedRef.current = false;
      setQueueError(null);
      setBotOfferHidden(false);
      setQueue({ status: "waiting", since: Date.now(), waitMs: 0 });
      try {
        const res = await api<{ status: string; gameId?: string; since?: number; waitMs?: number }>(
          "/api/queue",
          { method: "POST", body: JSON.stringify({ mode: nextMode, tcId: nextTcId }) },
        );
        if (res.status === "matched" && res.gameId) {
          queueMatchedRef.current = true;
          router.push(`/game/${res.gameId}`);
          return;
        }
        setQueue({ status: "waiting", since: res.since ?? Date.now(), waitMs: res.waitMs ?? 0 });
      } catch (err) {
        setQueue(null);
        setQueueError(err instanceof Error ? err.message : "Could not join the queue.");
      }
    },
    [profile, router],
  );

  const startQueue = useCallback(() => startQueueFor(mode, tcId), [startQueueFor, mode, tcId]);

  const cancelQueue = useCallback(async () => {
    setQueue(null);
    setQueueError(null);
    setBotOfferHidden(false);
    await api("/api/queue", { method: "DELETE" }).catch(() => undefined);
  }, []);

  const playBotFallback = useCallback(async () => {
    await api("/api/queue", { method: "DELETE" }).catch(() => undefined);
    setQueue(null);
    router.push(`/bot/${botFallback.id}?mode=${mode}&tc=${encodeURIComponent(tcId)}&color=random`);
  }, [botFallback.id, mode, router, tcId]);

  const joinWaiting = useCallback(
    (entry: LiveWaiting) => {
      setMode(entry.mode);
      setTcId(entry.tcId);
      void startQueueFor(entry.mode, entry.tcId);
    },
    [startQueueFor],
  );

  const otherWaiting =
    live?.waiting.filter(
      (entry) => !(profile && entry.profileId === profile.id && entry.kind === profile.kind),
    ) ?? [];

  const elapsed = queue ? Math.max(0, now - queue.since) : 0;
  const showBotOffer = elapsed >= 10000 && !botOfferHidden;

  // Show the small rating chip on a phone after the hero scrolls out of view.
  useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setHeroGone(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const dailyStreak = useMemo(() => {
    if (typeof window === "undefined") return 0;
    try {
      const raw = window.localStorage.getItem("apex.puzzle.streak");
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as { count?: number };
      return parsed.count ?? 0;
    } catch {
      return 0;
    }
  }, []);

  return (
    <>
      <section className="arena-hero" aria-label="Welcome" ref={heroRef}>
        <div className="hero-copy">
          <div className="eyebrow">ApexChess arena</div>
          <h1 className="hero-title">
            {profile?.kind === "user" ? `Welcome back, ${profile.name}` : "Welcome to ApexChess"}
          </h1>
          <p className="hero-sub">
            Four ways to play. Classic chess, capture to copy movement, or a 10×10 arena that shrinks
            ring by ring.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary btn-lg" onClick={startQueue} disabled={!profile || loading}>
              <Icon name="play" size={16} filled /> Find game
            </button>
            <Link className="btn btn-secondary btn-lg" href="/bots">
              <Icon name="bot" size={17} /> Play a bot
            </Link>
            <Link className="btn btn-secondary btn-lg" href="/learn">
              <Icon name="book" size={17} /> Learn chess
            </Link>
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <b>{loading ? "…" : <CountUp value={rating} duration={220} skipMount />}</b>
              <span>{ratingLabel} Elo</span>
              <div className="hero-clock" role="group" aria-label="Choose the rating clock">
                {CATEGORIES.filter((c) => c.id !== "unlimited").map((c) => (
                  <button
                    key={c.id}
                    className={`hero-clock-btn${category === c.id ? " active" : ""}`}
                    aria-pressed={category === c.id}
                    onClick={() => {
                      const first = TIME_CONTROLS.find((t) => t.category === c.id);
                      if (first) setTcId(first.id);
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="hero-stat">
              <b>{games}</b>
              <span>rated games</span>
            </div>
            <div className="hero-stat">
              <b className="hero-streak">
                <Icon name="flame" size={14} /> {profile?.streak ?? 0}
              </b>
              <span>win streak</span>
            </div>
            <div className="hero-stat">
              <b>{profile?.kind === "guest" ? "Guest" : "Member"}</b>
              <span>account</span>
            </div>
            {profile?.kind === "guest" && (
              <button className="hero-save" onClick={openAuth}>
                Sign up to save rating
                <Icon name="chevronRight" size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="hero-art" aria-hidden="true">
          <img src="/concepts/hero-mate.webp" alt="" />
        </div>
      </section>

      <button
        className={`hero-rating-dock${heroGone ? " show" : ""}`}
        aria-hidden={!heroGone}
        tabIndex={heroGone ? 0 : -1}
        aria-label={`${category === "unlimited" ? "Overall" : category} rating ${rating}. Back to top`}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <span className="hrd-cat">{category === "unlimited" ? "Overall" : category}</span>
        <b>{loading ? "…" : <CountUp value={rating} duration={220} skipMount />}</b>
        <span className="hrd-unit">Elo</span>
      </button>

      <div className="section-head" ref={modesRef}>
        <div>
          <h2 className="section-title">Pick a mode</h2>
          <p className="small muted">Each mode has its own rating.</p>
        </div>
        <span className="chip chip-green">
          <Icon name="check" size={12} /> {info.short} selected
        </span>
      </div>

      <div className="play-grid">
        <div>
          <div className="mode-grid">
            {MODE_INFO.map((m) => (
              <button
                key={m.id}
                className={`mode-card${mode === m.id ? " selected" : ""}`}
                data-mode={m.id}
                onClick={() => setMode(m.id)}
                aria-pressed={mode === m.id}
              >
                <span className="mode-card-head">
                  <ModeEmblem mode={m.id} size={56} />
                  <span className="mode-card-side">
                    <span
                      className="mode-rating-chip"
                      title={`${m.name} ${ratedCategory ?? "overall"} rating`}
                    >
                      {loading ? "…" : ratingFor(m.id)}
                      {ratedCategory && <small>{ratedCategory}</small>}
                    </span>
                    <span className="mode-check">
                      <Icon name="check" size={12} />
                    </span>
                  </span>
                </span>
                <span className="mode-name">{m.name}</span>
                <span className="mode-tag">{m.tagline}</span>
                <span className="mode-pills">
                  <span className="mode-pill mode-size">
                    {m.size}×{m.size}
                  </span>
                  {MODE_FEATURES[m.id].map((f) => (
                    <span className="mode-pill" key={f}>
                      {f}
                    </span>
                  ))}
                </span>
              </button>
            ))}
          </div>

          <div className="time-panel">
            <div className="row between" style={{ marginBottom: 4 }}>
              <div className="row gap-10">
                <ModeEmblem mode={mode} size={36} flat />
                <div>
                  <div className="card-title" style={{ marginBottom: 3 }}>
                    Time control
                  </div>
                  <div className="small muted">
                    {info.name} · {info.tagline}
                  </div>
                </div>
              </div>
              <span className="chip">{tc.category}</span>
            </div>
            <div className="tc-tabs">
              {CATEGORIES.map((c) => {
                const list = TIME_CONTROLS.filter((t) => t.category === c.id);
                return (
                  <button
                    key={c.id}
                    className={`tc-tab${category === c.id ? " active" : ""}`}
                    onClick={() => setTcId(list[0].id)}
                  >
                    {c.label}
                    <span className="count">{list.length}</span>
                  </button>
                );
              })}
            </div>
            <div className="tc-grid">
              {TIME_CONTROLS.filter((t) => t.category === category).map((t) => (
                <button
                  key={t.id}
                  className={`tc-btn${tcId === t.id ? " selected" : ""}`}
                  onClick={() => setTcId(t.id)}
                >
                  {t.initial > 0 ? t.label : "∞"}
                  <span>{plainTime(t)}</span>
                </button>
              ))}
            </div>
            {queueError && <div className="form-error" style={{ marginTop: 12 }}>{queueError}</div>}
            <div className="play-actions">
              <button
                className="btn btn-primary btn-lg"
                onClick={startQueue}
                disabled={!profile || loading}
              >
                <Icon name="play" size={17} filled />
                Find game
              </button>
              <button className="btn btn-secondary btn-lg" onClick={() => setChallengeOpen(true)}>
                <Icon name="share" size={16} />
                Challenge a friend
              </button>
            </div>
            <p className="small muted" style={{ marginTop: 10 }}>
              {tc.category === "unlimited"
                ? "Find game puts you in the human vs human queue. Unlimited games are unrated. If nobody joins in 10 seconds, you can play a bot or keep waiting."
                : "Find game puts you in the human vs human queue for this mode. We try the same time control first, then the player who waited longest. If nobody joins in 10 seconds, you can play a bot at your level or keep waiting."}
            </p>
          </div>
        </div>

        <div className="side-stack">
          {liveGames[0] && (
            <div className="card resume-card">
              <div className="resume-head">
                <span className="eyebrow">Live game</span>
                <span className="chip chip-green">{liveGames[0].rated ? "Rated" : "Unrated"}</span>
              </div>
              <div className="resume-body">
                <ModeEmblem mode={liveGames[0].mode} size={40} />
                <div className="resume-copy">
                  <b>vs {liveGames[0].opponent.name}</b>
                  <span>
                    <Flag code={liveGames[0].opponent.country} size={13} />{" "}
                    {modeInfo(liveGames[0].mode).short} · {liveGames[0].tcId} ·{" "}
                    {Math.ceil(liveGames[0].moves / 2)} moves
                  </span>
                </div>
              </div>
              <Link href={`/game/${liveGames[0].id}`} className="btn btn-primary btn-sm btn-block">
                <Icon name="play" size={14} filled /> Resume game
              </Link>
            </div>
          )}

          <div className="card live-now">
            <div className="card-head">
              <span className="card-title">Live now</span>
              <span className="chip chip-green">
                <span className="live-dot" /> {otherWaiting.length} waiting
              </span>
            </div>
            {!live ? (
              <div className="live-empty">Checking the lobby…</div>
            ) : otherWaiting.length === 0 && live.games.length === 0 ? (
              <div className="live-empty">
                No one is waiting. Start a game and your name appears here.
              </div>
            ) : (
              <>
                {otherWaiting.map((entry) => (
                  <div className="live-row" key={`${entry.kind}:${entry.profileId}`}>
                    <Avatar
                      name={entry.name}
                      size={26}
                      kind={entry.kind}
                      accent="#81b64c"
                      src={entry.avatar}
                    />
                    <div className="live-copy">
                      <b>{entry.name}</b>
                      <span>
                        <Flag code={entry.country} size={12} /> {modeInfo(entry.mode).short} ·{" "}
                        {entry.tcId}
                      </span>
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={() => joinWaiting(entry)}>
                      Play
                    </button>
                  </div>
                ))}
                {live.games.length > 0 && (
                  <>
                    <div className="live-sub">Games in play</div>
                    {live.games.slice(0, 4).map((g) => (
                      <Link href={`/game/${g.id}`} className="live-row live-game" key={g.id}>
                        <ModeEmblem mode={g.mode} size={24} flat />
                        <div className="live-copy">
                          <b>
                            {g.players.w.name} vs {g.players.b.name}
                          </b>
                          <span>
                            {modeInfo(g.mode).short} · {g.tcId} · {Math.ceil(g.moves / 2)} moves
                          </span>
                        </div>
                        <span className="live-watch">Watch</span>
                      </Link>
                    ))}
                  </>
                )}
              </>
            )}
          </div>

          <div className="mini-puzzle">
            <div className="eyebrow" style={{ marginBottom: 4 }}>
              Daily puzzle #{dailyNumber}
            </div>
            <h3>{daily.name}</h3>
            <p>{daily.subtitle}</p>
            <div className="row gap-8">
              <Link className="btn btn-secondary btn-sm" href="/puzzles">
                Solve puzzle
              </Link>
              {dailyStreak > 0 && (
                <span className="chip chip-orange">
                  <Icon name="flame" size={12} /> {dailyStreak} day{dailyStreak === 1 ? "" : "s"}
                </span>
              )}
            </div>
          </div>

          <DailyQuests />

          <div className="card">
            <div className="card-head">
              <span className="card-title">Play a bot</span>
              <Link href="/bots" className="small link">
                All bots
              </Link>
            </div>
            {BOTS.slice(0, 4).map((b) => (
              <Link
                key={b.id}
                href={`/bot/${b.id}?mode=${mode}&tc=${encodeURIComponent(tcId)}&color=random`}
                className="bot-row"
              >
                <Avatar name={b.name} kind="bot" accent={b.accent} size={30} src={b.image} />
                <div>
                  <div className="name">{b.name}</div>
                  <div className="elo">{b.elo} Elo</div>
                </div>
                <span className="go">
                  <Icon name="chevronRight" size={15} />
                </span>
              </Link>
            ))}
          </div>

          <div className="card">
            <div className="card-head">
              <span className="card-title">{ratingLabel} top players</span>
              <Link href="/leaderboard" className="small link">
                Full table
              </Link>
            </div>
            {leaders.map((row, i) => (
              <div className="leader-mini-row" key={`${row.kind}-${row.id}`}>
                <span className="rank">{i + 1}</span>
                <Avatar
                  name={row.name}
                  size={24}
                  accent="#81b64c"
                  kind={row.kind}
                  src={row.avatar}
                  rating={row.rating}
                />
                <span className="name">{row.name}</span>
                <span className="rating">{row.rating}</span>
              </div>
            ))}
            {leaders.length === 0 && (
              <div className="empty-moves" style={{ padding: 16 }}>
                No players yet.
              </div>
            )}
          </div>

          <div className="card card-pad">
            <div className="row between" style={{ marginBottom: 8 }}>
              <span className="card-title">How rating works</span>
              <Icon name="info" size={15} />
            </div>
            <p className="small muted">
              Each mode has its own rating, and you start at 500. Bullet, blitz and rapid have a
              separate rating in each mode. New players move fast, then settle in. Guests keep their
              rating in this browser. Only members show on the leaderboard. A draw never lowers your
              rating.
            </p>
          </div>
        </div>
      </div>

      <Modal
        open={!!queue}
        onClose={() => undefined}
        title="Finding a game"
        dismissable={false}
      >
        <div className="queue-modal">
          <div className="queue-ring">
            <span>
              {String(Math.floor(elapsed / 60000)).padStart(1, "0")}:
              {String(Math.floor((elapsed / 1000) % 60)).padStart(2, "0")}
            </span>
          </div>
          <div className="queue-title">
            <ModeEmblem mode={mode} size={26} flat /> {info.name} · {plainTime(tc)}
          </div>
          <div className="queue-sub">
            You are in the human vs human queue for this mode. We pair you with the first player
            who joins. The clock can differ from yours. You stay in the queue until a human joins
            or you cancel.
          </div>
          <div className="row gap-8" style={{ justifyContent: "center" }}>
            <span className="chip chip-green">
              <Flag code={profile?.country} size={13} /> {profile?.name ?? "Guest"}
            </span>
            <span className="chip">{rating} Elo</span>
          </div>
          {showBotOffer && (
            <div className="queue-bot">
              <h4>No human opponent yet</h4>
              <p>
                Play vs. <b>{botFallback.name}</b> ({botFallback.elo} Elo) now? The game still counts
                for your {info.short} rating. Or keep waiting for a human.
              </p>
              <div className="row gap-8">
                <button className="btn btn-primary btn-sm" onClick={playBotFallback}>
                  Play vs. {botFallback.name}
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setBotOfferHidden(true)}>
                  Keep waiting
                </button>
              </div>
            </div>
          )}
          <button className="btn btn-secondary" style={{ marginTop: 16 }} onClick={cancelQueue}>
            Cancel search
          </button>
        </div>
      </Modal>

      <ChallengeModal
        open={challengeOpen}
        onClose={() => setChallengeOpen(false)}
        initialMode={mode}
        initialTc={tcId}
        onDone={(gameId) => router.push(`/game/${gameId}`)}
        onCopied={() => showToast("Invite link copied.")}
      />
    </>
  );
}

function DailyQuests() {
  const quests = useQuests();
  const done = questsDone(quests);
  const rows = [
    { key: "play" as const, title: "Play one game", desc: "Bots and live games count.", href: "/bots", icon: "play" as const },
    { key: "win" as const, title: "Win one game", desc: "Any mode, any time control.", href: "/bots", icon: "trophy" as const },
    { key: "puzzle" as const, title: "Solve the daily puzzle", desc: "One mate is enough.", href: "/puzzles", icon: "puzzle" as const },
  ];
  return (
    <div className="card daily-quests">
      <div className="card-head">
        <span className="card-title">Daily quests</span>
        <span className={`chip${done === rows.length ? " chip-green" : ""}`}>{done}/{rows.length}</span>
      </div>
      {rows.map((row) => {
        const complete = quests[row.key];
        return (
          <Link key={row.key} href={row.href} className={`quest-row${complete ? " done" : ""}`}>
            <span className="quest-check">
              <Icon name={complete ? "check" : row.icon} size={14} />
            </span>
            <span className="quest-main">
              <span className="quest-title">{row.title}</span>
              <span className="quest-desc">{complete ? "Complete" : row.desc}</span>
            </span>
            <Icon name="chevronRight" size={14} />
          </Link>
        );
      })}
      <div className="quest-reset">Resets at midnight. New quests every day.</div>
    </div>
  );
}

function ChallengeModal({
  open,
  onClose,
  initialMode,
  initialTc,
  onDone,
  onCopied,
}: {
  open: boolean;
  onClose: () => void;
  initialMode: Mode;
  initialTc: string;
  onDone: (gameId: string) => void;
  onCopied: () => void;
}) {
  const [chMode, setChMode] = useState<Mode>(initialMode);
  const [chTc, setChTc] = useState(initialTc);
  const [link, setLink] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    if (!open) {
      setLink(null);
      setWaiting(false);
      setError("");
    }
  }, [open]);

  useEffect(() => {
    if (!link || !waiting) return;
    const code = link.split("/duel/")[1];
    if (!code) return;
    const id = window.setInterval(async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await api<{ gameId?: string | null }>(`/api/duel/${code}`);
        if (res.gameId) {
          window.clearInterval(id);
          onDone(res.gameId);
        }
      } catch {
        // keep waiting
      }
    }, 1500);
    return () => window.clearInterval(id);
  }, [link, onDone, waiting]);

  const create = async () => {
    setCreating(true);
    setError("");
    try {
      const res = await api<{ code: string }>("/api/duel", {
        method: "POST",
        body: JSON.stringify({ mode: chMode, tcId: chTc }),
      });
      const url = `${window.location.origin}/duel/${res.code}`;
      setLink(url);
      setWaiting(true);
      const copied = await copyText(url);
      if (copied) onCopied();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the link.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Challenge a friend">
      {!link ? (
        <>
          <p className="small muted" style={{ marginBottom: 16 }}>
            Pick the mode and time control. You get one link. When your friend opens it, both of you go
            straight into the match.
          </p>
          {error && <div className="form-error">{error}</div>}
          <div className="field">
            <label>Mode</label>
            <select className="select" value={chMode} onChange={(e) => setChMode(e.target.value as Mode)}>
              {MODE_INFO.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.size}×{m.size})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Time control</label>
            <select className="select" value={chTc} onChange={(e) => setChTc(e.target.value)}>
              {TIME_CONTROLS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.initial > 0 ? t.label : "Unlimited"} · {t.category}
                </option>
              ))}
            </select>
          </div>
          <button className="btn btn-primary btn-block" onClick={create} disabled={creating}>
            <Icon name="share" size={16} />
            {creating ? "Creating link…" : "Create invite link"}
          </button>
          <p className="small muted center" style={{ marginTop: 12 }}>
            Friend links are rated when a clock is used.
          </p>
        </>
      ) : (
        <>
          <div className="puzzle-status ok" style={{ marginBottom: 14 }}>
            Link ready. Send it to your friend. You will enter the match automatically when they join.
          </div>
          <div className="invite-link">
            <input className="input" readOnly value={link} onFocus={(e) => e.target.select()} />
            <button
              className="btn btn-primary"
              onClick={async () => {
                const ok = await copyText(link);
                if (ok) onCopied();
              }}
            >
              <Icon name="copy" size={16} /> Copy
            </button>
          </div>
          <div className="row" style={{ justifyContent: "center", marginTop: 10 }}>
            <span className="chip">
              <span className="queue-ring" style={{ width: 12, height: 12, margin: 0, borderWidth: 1.5 }} />
              Waiting for your friend…
            </span>
          </div>
        </>
      )}
    </Modal>
  );
}
