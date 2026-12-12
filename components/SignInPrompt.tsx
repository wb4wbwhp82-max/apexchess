"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { LogoMark } from "./LogoMark";
import { useSession } from "./Providers";

const NUDGE_KEY = "apex.signin.nudge";
const DELAY_MS = 30000;
const GAME_ROUTES = ["/game/", "/bot/", "/duel/"];

function inGame(): boolean {
  return GAME_ROUTES.some((route) => window.location.pathname.startsWith(route));
}

export function SignInPrompt() {
  const { profile, loading, authOpen, openAuth } = useSession();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const mountedAt = useRef(Date.now());

  const dismiss = useCallback(() => {
    try {
      window.sessionStorage.setItem(NUDGE_KEY, "1");
    } catch {
      // session storage is optional
    }
    setOpen(false);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (profile?.kind !== "guest") return;

    const tick = window.setInterval(() => {
      if (Date.now() - mountedAt.current < DELAY_MS) return;
      if (document.querySelector(".modal-backdrop")) return;
      if (inGame()) return;
      try {
        if (window.sessionStorage.getItem(NUDGE_KEY)) return;
      } catch {
        // ignore
      }
      setOpen(true);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [loading, profile]);

  useEffect(() => {
    if (!open) return;
    if (authOpen || profile?.kind !== "guest") setOpen(false);
  }, [open, authOpen, profile]);

  useEffect(() => {
    if (!open) return;
    if (GAME_ROUTES.some((route) => pathname.startsWith(route))) setOpen(false);
  }, [open, pathname]);

  if (!open) return null;

  return (
    <aside className="signin-nudge" role="dialog" aria-label="Save your rating">
      <button className="signin-close" onClick={dismiss} aria-label="Close">
        <Icon name="close" size={14} />
      </button>
      <div className="sn-head">
        <span className="sn-mark" aria-hidden="true">
          <LogoMark size={28} />
        </span>
        <div>
          <div className="sn-title">Keep your progress</div>
          <div className="sn-sub">Playing as {profile?.name ?? "Guest"}</div>
        </div>
      </div>
      <p className="sn-text">
        Sign up free to save your rating, games and puzzle streak on every device.
      </p>
      <div className="sn-actions">
        <button
          className="btn btn-primary btn-sm"
          onClick={() => {
            dismiss();
            openAuth();
          }}
        >
          <Icon name="user" size={14} /> Sign up free
        </button>
        <button className="btn btn-ghost btn-sm" onClick={dismiss}>
          Not now
        </button>
      </div>
    </aside>
  );
}
