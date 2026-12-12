import { Mode } from "../engine/types";
import { Profile, Rating, Stats } from "./db";

export function expectedScore(player: number, opponent: number): number {
  return 1 / (1 + Math.pow(10, (opponent - player) / 400));
}

export function kFactor(games: number): number {
  return games < 30 ? 32 : 16;
}

export interface EloOutcome {
  before: number;
  after: number;
  delta: number;
}

export function computeElo(
  playerRating: number,
  games: number,
  opponentRating: number,
  score: 0 | 0.5 | 1,
): EloOutcome {
  const k = kFactor(games);
  const expected = expectedScore(playerRating, opponentRating);
  // A draw never takes rating away. It can still add points when you hold the lower rating.
  const raw = score === 0.5 ? Math.max(0, k * (score - expected)) : k * (score - expected);
  const delta = raw >= 0 ? Math.round(raw) : -Math.round(Math.abs(raw));
  const after = Math.max(100, playerRating + delta);
  return { before: playerRating, after, delta: after - playerRating };
}

export function settleProfile(
  profile: Profile,
  mode: Mode,
  opponentRating: number,
  score: 0 | 0.5 | 1,
  opts: { free?: boolean } = {},
): { outcome: EloOutcome; rating: Rating; stats: Stats } {
  const rating = profile.ratings[mode];
  // A free result (a resignation before any capture) keeps the rating as it is.
  const outcome = opts.free
    ? { before: rating.rating, after: rating.rating, delta: 0 }
    : computeElo(rating.rating, rating.games, opponentRating, score);
  rating.rating = outcome.after;
  if (!opts.free) rating.games += 1;
  const stats = profile.stats[mode];
  if (score === 1) stats.wins += 1;
  else if (score === 0) stats.losses += 1;
  else stats.draws += 1;
  if (score === 1) {
    profile.streak = (profile.streak ?? 0) + 1;
    profile.bestStreak = Math.max(profile.bestStreak ?? 0, profile.streak);
  } else if (score === 0) {
    profile.streak = 0;
  }
  return { outcome, rating, stats };
}
