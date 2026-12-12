"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { LogoMark } from "./LogoMark";
import { Avatar } from "./Avatar";
import { useSession, useSettings } from "./Providers";
import { AuthModal } from "./AuthModal";
import { playSound } from "@/lib/client/sound";
import { modeInfo } from "@/lib/ai/bots";
import type { Mode } from "@/lib/engine/types";

const TITLES: Record<string, string> = {
  "/": "Play",
  "/learn": "Learn",
  "/train": "Training",
  "/endgames": "Endgames",
  "/openings": "Openings",
  "/bots": "Bots",
  "/puzzles": "Puzzles",
  "/leaderboard": "Leaderboard",
  "/archive": "Archive",
  "/settings": "Settings",
};

function titleFor(pathname: string): string {
  if (pathname.startsWith("/game")) return "Live game";
  if (pathname.startsWith("/bot/")) return "Bot game";
  if (pathname.startsWith("/duel")) return "Friend game";
  if (pathname.startsWith("/profile/")) return "Player profile";
  if (pathname.startsWith("/puzzles/rush")) return "Puzzle Rush";
  return TITLES[pathname] ?? "ApexChess";
}

export function TopBar() {
  const pathname = usePathname();
  const { profile, isGuest, isUser, openAuth, logout, lastEloChange } = useSession();
  const { settings, update } = useSettings();
  const [menuOpen, setMenuOpen] = useState(false);
  const [eloFlash, setEloFlash] = useState<{ mode: Mode; delta: number; key: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Show the rating change for a moment next to the Elo number.
  useEffect(() => {
    if (!lastEloChange) return;
    setEloFlash(lastEloChange);
    const timer = window.setTimeout(() => {
      setEloFlash((current) => (current && current.key === lastEloChange.key ? null : current));
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [lastEloChange]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menuOpen]);

  const rating = profile?.ratings.standard.rating ?? 500;

  return (
    <header className="topbar">
      <div className="topbar-title">
        <span className="topbar-brand">
          <LogoMark size={22} />
        </span>
        <span className="crumb">ApexChess</span>
        <span>{titleFor(pathname)}</span>
      </div>
      <div className="topbar-actions" ref={menuRef}>
        <button
          className="icon-btn"
          aria-label={settings.sound ? "Mute sounds" : "Unmute sounds"}
          title={settings.sound ? "Mute sounds" : "Unmute sounds"}
          onClick={() => {
            update({ sound: !settings.sound });
            if (!settings.sound) playSound("notify");
          }}
        >
          <Icon name={settings.sound ? "volume" : "mute"} size={19} />
        </button>
        {isGuest && profile && (
          <Link
            href={`/profile/${profile.id}`}
            className="icon-btn"
            aria-label="Your profile"
            title="Your profile"
          >
            <Icon name="user" size={19} />
          </Link>
        )}
        {isGuest && (
          <button className="btn btn-primary btn-sm" onClick={openAuth}>
            <Icon name="user" size={15} />
            <span>Sign up to save rating</span>
          </button>
        )}
        {isUser && profile && (
          <div style={{ position: "relative" }}>
            <button
              className="user-chip"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <Avatar
                name={profile.name}
                size={32}
                kind="user"
                accent="#81b64c"
                src={profile.avatar}
                rating={rating}
              />
              <div style={{ textAlign: "left", lineHeight: 1.2 }}>
                <div className="name">
                  {profile.name}
                  {profile.streak >= 2 && (
                    <span className="streak-chip" title={`${profile.streak} wins in a row`}>
                      <Icon name="flame" size={10} /> {profile.streak}
                    </span>
                  )}
                </div>
                <div className="rating">
                  {rating} Elo
                  {eloFlash && (
                    <span className={`elo-flash ${eloFlash.delta > 0 ? "up" : "down"}`}>
                      {eloFlash.delta > 0 ? "+" : ""}
                      {eloFlash.delta}
                      {eloFlash.mode === "standard" ? "" : ` ${modeInfo(eloFlash.mode).short}`}
                    </span>
                  )}
                </div>
              </div>
              <Icon name="chevronDown" size={14} />
            </button>
            {menuOpen && (
              <div
                style={{
                  position: "absolute",
                  right: 0,
                  top: 46,
                  width: 190,
                  background: "#2b2926",
                  border: "1px solid var(--border)",
                  borderRadius: 7,
                  overflow: "hidden",
                  boxShadow: "0 14px 30px rgba(0,0,0,.35)",
                  zIndex: 80,
                }}
                role="menu"
              >
                <Link
                  href={`/profile/${profile.id}`}
                  className="nav-item"
                  style={{ height: 40 }}
                  onClick={() => setMenuOpen(false)}
                >
                  <Icon name="user" size={17} />
                  <span>Profile</span>
                </Link>
                <Link href="/settings" className="nav-item" style={{ height: 40 }} onClick={() => setMenuOpen(false)}>
                  <Icon name="sliders" size={17} />
                  <span>Settings</span>
                </Link>
                <button
                  className="nav-item"
                  style={{ height: 40, width: "100%" }}
                  onClick={() => {
                    setMenuOpen(false);
                    void logout();
                  }}
                >
                  <Icon name="logout" size={17} />
                  <span>Log out</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      <AuthModal />
    </header>
  );
}
