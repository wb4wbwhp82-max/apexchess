import { Mode, RatingCategory } from "../engine/types";
import { CategoryRatings, CategoryStats, Profile, Rating, Stats } from "./db";

export const RATED_CATEGORIES: { id: RatingCategory; label: string }[] = [
  { id: "bullet", label: "Bullet" },
  { id: "blitz", label: "Blitz" },
  { id: "rapid", label: "Rapid" },
];

export function isRatingCategory(value: string | null | undefined): value is RatingCategory {
  return value === "bullet" || value === "blitz" || value === "rapid";
}

function blankRating(base: number): Rating {
  return { rating: base, games: 0 };
}

function blankStats(): Stats {
  return { wins: 0, losses: 0, draws: 0 };
}

/** Adds the new clock ratings to an old profile. The first value copies the mode rating. */
export function ensureCategoryRatings(profile: Profile): void {
  if (!profile.ratingsByCategory) {
    profile.ratingsByCategory = {} as Record<Mode, CategoryRatings>;
  }
  for (const mode of Object.keys(profile.ratings) as Mode[]) {
    const modeRatings = profile.ratingsByCategory[mode];
    if (!modeRatings) {
      profile.ratingsByCategory[mode] = {
        bullet: blankRating(profile.ratings[mode].rating),
        blitz: blankRating(profile.ratings[mode].rating),
        rapid: blankRating(profile.ratings[mode].rating),
      };
      continue;
    }
    for (const category of RATED_CATEGORIES) {
      if (!modeRatings[category.id]) {
        modeRatings[category.id] = blankRating(profile.ratings[mode].rating);
      }
    }
  }
}

/** Category stats start at zero. Old games are not split by clock. */
export function ensureCategoryStats(profile: Profile): void {
  if (!profile.statsByCategory) {
    profile.statsByCategory = {} as Record<Mode, CategoryStats>;
  }
  for (const mode of Object.keys(profile.stats) as Mode[]) {
    const modeStats = profile.statsByCategory[mode];
    if (!modeStats) {
      profile.statsByCategory[mode] = {
        bullet: blankStats(),
        blitz: blankStats(),
        rapid: blankStats(),
      };
      continue;
    }
    for (const category of RATED_CATEGORIES) {
      if (!modeStats[category.id]) modeStats[category.id] = blankStats();
    }
  }
}

/**
 * The rating for one clock group. Old profiles keep their mode rating until
 * their first game in a clock group. After that, each group has its own count.
 */
export function categoryRating(profile: Profile, mode: Mode, category: RatingCategory): Rating {
  const stored = profile.ratingsByCategory?.[mode]?.[category];
  if (stored) return stored;
  return {
    rating: profile.ratings[mode].rating,
    games: profile.ratingsByCategory ? 0 : profile.ratings[mode].games,
  };
}

export function categoryStats(profile: Profile, mode: Mode, category: RatingCategory): Stats {
  return profile.statsByCategory?.[mode]?.[category] ?? profile.stats[mode];
}
