"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, getGuestId, getGuestName, setGuestName } from "@/lib/client/api";
import { MeResponse, PublicProfile } from "@/lib/client/types";
import { setSoundEnabled } from "@/lib/client/sound";
import { MetricBeacon } from "./MetricBeacon";
import { CoachId, DEFAULT_COACH } from "@/lib/coaches";
import { Mode, RatingCategory } from "@/lib/engine/types";

export type BoardTheme =
  | "green"
  | "walnut"
  | "midnight"
  | "slate"
  | "sand"
  | "forest"
  | "rose"
  | "night";

export type PieceColor =
  | "classic"
  | "bold"
  | "outline"
  | "minimal"
  | "neon"
  | "gold"
  | "wood"
  | "glass";

export type PieceShape =
  | "classic"
  | "rounded"
  | "sharp"
  | "blocky"
  | "fantasy"
  | "minimal"
  | "chunky"
  | "wire";

export interface AppSettings {
  theme: BoardTheme;
  pieceColor: PieceColor;
  pieceShape: PieceShape;
  sound: boolean;
  coordinates: boolean;
  legalMoves: boolean;
  animations: boolean;
  coach: CoachId;
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: "green",
  pieceColor: "classic",
  pieceShape: "classic",
  sound: true,
  coordinates: true,
  legalMoves: true,
  animations: true,
  coach: DEFAULT_COACH,
};

const SETTINGS_KEY = "apex.settings.v1";

interface SessionValue {
  profile: PublicProfile | null;
  loading: boolean;
  isGuest: boolean;
  isUser: boolean;
  countries: string[];
  refresh: () => Promise<void>;
  applyRating: (
    mode: Mode,
    rating: number,
    delta?: number,
    category?: RatingCategory | null,
  ) => void;
  lastEloChange: { mode: Mode; delta: number; key: number } | null;
  logout: () => Promise<void>;
  updateProfile: (patch: { name?: string; country?: string; avatar?: string | null }) => Promise<void>;
  authOpen: boolean;
  openAuth: () => void;
  closeAuth: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

interface SettingsValue {
  settings: AppSettings;
  update: (patch: Partial<AppSettings>) => void;
}

const SettingsContext = createContext<SettingsValue | null>(null);

interface ToastItem {
  id: number;
  text: string;
}

const ToastContext = createContext<{ showToast: (t: string) => void } | null>(null);

export function Providers({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [countries, setCountries] = useState<string[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [lastEloChange, setLastEloChange] = useState<{ mode: Mode; delta: number; key: number } | null>(null);
  const loadedRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const name = getGuestName();
      const data = await api<MeResponse>(`/api/me?name=${encodeURIComponent(name)}`);
      setProfile(data.profile);
      if (data.countries) setCountries(data.countries);
    } catch {
      setProfile((p) => p);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    getGuestId();
    void refresh();
  }, [refresh]);

  // Show the new Elo as soon as the game says it changed. The server result is
  // the source of truth, so the header does not wait for the next profile load.
  const applyRating = useCallback(
    (mode: Mode, rating: number, delta = 0, category?: RatingCategory | null) => {
      setProfile((p) => {
        if (!p) return p;
        if (category) {
          const base = p.ratingsByCategory ?? {
            standard: {
              bullet: p.ratings.standard,
              blitz: p.ratings.standard,
              rapid: p.ratings.standard,
            },
            mutate: {
              bullet: p.ratings.mutate,
              blitz: p.ratings.mutate,
              rapid: p.ratings.mutate,
            },
            shrink: {
              bullet: p.ratings.shrink,
              blitz: p.ratings.shrink,
              rapid: p.ratings.shrink,
            },
            royale: {
              bullet: p.ratings.royale,
              blitz: p.ratings.royale,
              rapid: p.ratings.royale,
            },
          };
          const modeRatings = base[mode];
          if (modeRatings[category].rating === rating) return p;
          return {
            ...p,
            ratingsByCategory: {
              ...base,
              [mode]: { ...modeRatings, [category]: { ...modeRatings[category], rating } },
            },
          };
        }
        const current = p.ratings[mode];
        if (!current || current.rating === rating) return p;
        return { ...p, ratings: { ...p.ratings, [mode]: { ...current, rating } } };
      });
      if (delta !== 0) setLastEloChange({ mode, delta, key: Date.now() });
    },
    [],
  );

  // Another tab may have finished a rated game. Refresh this one when it is
  // shown again, but not more than once every 20 seconds.
  useEffect(() => {
    let last = 0;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - last < 20_000) return;
      last = Date.now();
      void refresh();
    };
    const onWin = (event: StorageEvent) => {
      if (event.key === "apex.win") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("storage", onWin);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("storage", onWin);
    };
  }, [refresh]);

  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setProfile(null);
    setLoading(true);
    await refresh();
  }, [refresh]);

  const updateProfile = useCallback(async (patch: { name?: string; country?: string; avatar?: string | null }) => {
    const data = await api<{ profile: PublicProfile }>("/api/me", {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    setProfile(data.profile);
    if (data.profile.kind === "guest" && patch.name) setGuestName(patch.name);
  }, []);

  const sessionValue = useMemo<SessionValue>(
    () => ({
      profile,
      loading,
      isGuest: profile?.kind === "guest",
      isUser: profile?.kind === "user",
      countries,
      refresh,
      applyRating,
      lastEloChange,
      logout,
      updateProfile,
      authOpen,
      openAuth: () => setAuthOpen(true),
      closeAuth: () => setAuthOpen(false),
    }),
    [profile, loading, countries, refresh, applyRating, lastEloChange, logout, updateProfile, authOpen],
  );

  // settings
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        setSettings({ ...DEFAULT_SETTINGS, ...parsed });
      }
    } catch {
      // ignore
    }
    setSettingsLoaded(true);
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    setSoundEnabled(settings.sound);
  }, [settings, settingsLoaded]);

  const update = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(1);
  const showToast = useCallback((text: string) => {
    const id = idRef.current++;
    setToasts((prev) => [...prev, { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2400);
  }, []);

  return (
    <SessionContext.Provider value={sessionValue}>
      <SettingsContext.Provider value={{ settings, update }}>
        <ToastContext.Provider value={{ showToast }}>
          {children}
          <div className="toast-wrap">
            {toasts.map((t) => (
              <div className="toast" key={t.id}>
                {t.text}
              </div>
            ))}
          </div>
          <MetricBeacon />
        </ToastContext.Provider>
      </SettingsContext.Provider>
    </SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession outside provider");
  return ctx;
}

export function useSettings(): SettingsValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings outside provider");
  return ctx;
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast outside provider");
  return ctx;
}
