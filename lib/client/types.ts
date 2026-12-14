import { GameState, Mode, RatingCategory } from "../engine/types";

export interface RatingInfo {
  rating: number;
  games: number;
}

export interface StatsInfo {
  wins: number;
  losses: number;
  draws: number;
}

export type CategoryRatingsInfo = Record<RatingCategory, RatingInfo>;
export type CategoryStatsInfo = Record<RatingCategory, StatsInfo>;

export interface PublicProfile {
  id: string;
  kind: "user" | "guest";
  name: string;
  country: string;
  avatar: string | null;
  ratings: Record<Mode, RatingInfo>;
  stats: Record<Mode, StatsInfo>;
  /** Bullet, blitz and rapid ratings. Null on profiles that have not played since the split. */
  ratingsByCategory?: Record<Mode, CategoryRatingsInfo> | null;
  statsByCategory?: Record<Mode, CategoryStatsInfo> | null;
  streak: number;
  bestStreak: number;
}

export interface MeResponse {
  profile: PublicProfile | null;
  kind?: "user" | "guest";
  countries?: string[];
}

export interface EloChange {
  before: number;
  after: number;
  delta: number;
}

export interface GameView {
  id: string;
  mode: Mode;
  tcId: string;
  initial: number;
  increment: number;
  rated: boolean;
  status: "waiting" | "active" | "over";
  state: GameState;
  clocks: { w: number; b: number };
  lastAt: number;
  createdAt: number;
  drawOffer: "w" | "b" | null;
  result: {
    winner: "w" | "b" | null;
    reason: string;
    elo?: Partial<Record<"w" | "b", EloChange>>;
  } | null;
  source: string;
  you: "w" | "b" | null;
  serverTime: number;
  presence?: { w?: number; b?: number } | null;
  emote?: { color: "w" | "b"; id: string; at: number } | null;
  rematchOffer?: "w" | "b" | null;
  rematchId?: string | null;
  players: Record<
    "w" | "b",
    {
      name: string;
      country: string;
      rating: number;
      kind: "user" | "guest" | "bot";
      avatar?: string | null;
    }
  >;
}

export interface LeaderboardRow {
  id: string;
  name: string;
  kind: "user" | "guest" | "bot";
  country: string;
  avatar?: string | null;
  rating: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  streak?: number;
}

export interface ArchiveRow {
  id: string;
  mode: Mode;
  tcId: string;
  rated: boolean;
  date: number;
  color: "w" | "b";
  opponent: { name: string; rating: number; kind: string; country: string };
  winner: "w" | "b" | null;
  reason: string;
  elo: EloChange | null;
  moves: number;
  finalState: GameState;
}
