"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon, IconName } from "./Icon";
import { LogoMark } from "./LogoMark";
import { Avatar } from "./Avatar";
import { useSession } from "./Providers";
import { isOwner } from "./OwnerBadge";
import { todayKey } from "@/lib/client/api";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Play", icon: "play" },
  { href: "/modes", label: "Modes", icon: "grid" },
  { href: "/train", label: "Train", icon: "book" },
  { href: "/puzzles", label: "Puzzles", icon: "puzzle" },
  { href: "/bots", label: "Bots", icon: "bot" },
  { href: "/leaderboard", label: "Leaderboard", icon: "trophy" },
  { href: "/archive", label: "Archive", icon: "archive" },
  { href: "/settings", label: "Settings", icon: "sliders" },
];

const SEARCH: { href: string; label: string; icon: IconName; keys: string }[] = [
  { href: "/", label: "Play", icon: "play", keys: "play match game pvp online arena" },
  { href: "/modes", label: "Modes", icon: "grid", keys: "modes rules clips mutate shrink royale guide" },
  { href: "/train", label: "Train", icon: "book", keys: "train learn practice lesson" },
  { href: "/endgames", label: "Endgames", icon: "target", keys: "endgame finish mate" },
  { href: "/openings", label: "Openings", icon: "grid", keys: "opening repertoire start" },
  { href: "/puzzles", label: "Puzzles", icon: "puzzle", keys: "puzzle daily tactic" },
  { href: "/puzzles/rush", label: "Puzzle Rush", icon: "spark", keys: "rush sprint timed" },
  { href: "/bots", label: "Bots", icon: "bot", keys: "bot computer engine ai" },
  { href: "/leaderboard", label: "Leaderboard", icon: "trophy", keys: "leaderboard ranking elo ladder" },
  { href: "/archive", label: "Archive", icon: "archive", keys: "archive history replay games" },
  { href: "/settings", label: "Settings", icon: "sliders", keys: "settings sound theme board profile" },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, isGuest } = useSession();
  const [unsolved, setUnsolved] = useState(false);
  const [query, setQuery] = useState("");
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setUnsolved(window.localStorage.getItem("apex.puzzle.solved") !== todayKey());
    } catch {
      setUnsolved(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (!query) return;
    const onDoc = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) setQuery("");
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [query]);

  const term = query.trim().toLowerCase();
  const results = term
    ? SEARCH.filter((item) => item.label.toLowerCase().includes(term) || item.keys.includes(term)).slice(0, 4)
    : [];

  const go = (href: string) => {
    setQuery("");
    router.push(href);
  };

  const rating = profile?.ratings.standard.rating ?? 500;

  return (
    <aside className="sidebar">
      <Link href="/" className="brand" aria-label="ApexChess home">
        <span className="brand-mark">
          <LogoMark size={36} />
        </span>
        <span className="brand-name">
          APEX<span>CHESS</span>
        </span>
      </Link>
      <nav className="nav-list">
        {NAV.map((item) => {
          const training = ["/train", "/learn", "/endgames", "/openings"];
          const active =
            item.href === "/"
              ? pathname === "/"
              : item.href === "/train"
                ? training.some((route) => pathname.startsWith(route))
                : item.href === "/leaderboard" && pathname.startsWith("/profile")
                  ? true
                  : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-item${active ? " active" : ""}`}
              data-nav={item.icon}
            >
              <i className="nav-icon" aria-hidden="true">
                <Icon name={item.icon} size={20} />
              </i>
              <span>{item.label}</span>
              {item.href === "/puzzles" && unsolved && <i className="nav-dot" aria-label="New daily puzzle" />}
            </Link>
          );
        })}
        {profile && isOwner(profile) && (
          <Link
            href="/metrics"
            className={`nav-item${pathname.startsWith("/metrics") ? " active" : ""}`}
            data-nav="spark"
          >
            <i className="nav-icon" aria-hidden="true">
              <Icon name="spark" size={20} />
            </i>
            <span>Site counts</span>
          </Link>
        )}
        <div className="nav-spacer" />
      </nav>
      <div className="sidebar-dock" ref={dockRef}>
        <form
          className="dock-search"
          onSubmit={(e) => {
            e.preventDefault();
            if (results[0]) go(results[0].href);
          }}
        >
          <Icon name="search" size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search pages"
          />
          {query && (
            <button type="button" className="dock-clear" aria-label="Clear search" onClick={() => setQuery("")}>
              <Icon name="close" size={12} />
            </button>
          )}
          {term && (
            <div className="dock-results" role="listbox">
              {results.length === 0 ? (
                <div className="dock-empty">No page found</div>
              ) : (
                results.map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    className="dock-result"
                    role="option"
                    aria-selected={false}
                    onClick={() => go(item.href)}
                  >
                    <Icon name={item.icon} size={15} />
                    <span>{item.label}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </form>
        <Link
          className="dock-user"
          href={profile ? `/profile/${profile.id}` : "/settings"}
          title="Your profile"
        >
          <Avatar
            name={profile?.name ?? "Guest"}
            size={26}
            kind={isGuest ? "guest" : "user"}
            accent="#81b64c"
            src={profile?.avatar}
            rating={rating}
          />
          <span className="name">{profile?.name ?? "Guest"}</span>
          <span className="elo">{rating}</span>
        </Link>
        <div className="dock-icons">
          <Link href="/leaderboard" className="icon-btn" data-dock="trophy" title="Leaderboard" aria-label="Leaderboard">
            <Icon name="trophy" size={17} />
          </Link>
          <Link href="/archive" className="icon-btn" data-dock="archive" title="Archive" aria-label="Archive">
            <Icon name="archive" size={17} />
          </Link>
          <Link href="/puzzles" className="icon-btn dock-puzzle" data-dock="puzzle" title="Daily puzzle" aria-label="Daily puzzle">
            <Icon name="puzzle" size={17} />
            {unsolved && <i className="dock-badge">1</i>}
          </Link>
          <Link href="/settings" className="icon-btn" data-dock="sliders" title="Settings" aria-label="Settings">
            <Icon name="sliders" size={17} />
          </Link>
        </div>
      </div>
      <div className="sidebar-foot">
        <strong>Play. Mutate. Survive.</strong>
        <span>4 modes · 10x10 arenas</span>
      </div>
    </aside>
  );
}
