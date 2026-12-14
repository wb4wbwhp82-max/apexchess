import { NextRequest, NextResponse } from "next/server";
import { Mode, RatingCategory } from "@/lib/engine/types";
import { MODES, loadKind, type Profile } from "@/lib/server/db";
import {
  RATED_CATEGORIES,
  categoryRating,
  categoryStats,
  isRatingCategory,
} from "@/lib/server/ratingCategories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const params = new URL(req.url).searchParams;
  const requested = params.get("mode") as Mode | null;
  const mode: Mode = requested && MODES.includes(requested) ? requested : "standard";
  const requestedCategory = params.get("category");
  const category: RatingCategory = isRatingCategory(requestedCategory)
    ? requestedCategory
    : "blitz";

  const profiles = await loadKind<Profile>("profile");
  // Guests keep a rating but stay off the ladder. Only members are ranked.
  const humans = profiles
    .filter((p) => p.kind === "user")
    .map((p) => {
      const rating = categoryRating(p, mode, category);
      const stats = categoryStats(p, mode, category);
      return {
        id: p.id,
        name: p.name,
        kind: p.kind,
        country: p.country,
        avatar: p.avatar ?? null,
        rating: rating.rating,
        games: rating.games,
        wins: stats.wins,
        losses: stats.losses,
        draws: stats.draws,
        streak: p.streak ?? 0,
      };
    })
    .filter((row) => row.games > 0);
  const rows = humans.sort((a, b) => b.rating - a.rating);
  return NextResponse.json({
    mode,
    category,
    categories: RATED_CATEGORIES,
    rows,
  });
}
