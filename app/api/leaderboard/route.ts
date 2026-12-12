import { NextRequest, NextResponse } from "next/server";
import { Mode } from "@/lib/engine/types";
import { MODES, loadKind, type Profile } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requested = new URL(req.url).searchParams.get("mode") as Mode | null;
  const mode: Mode = requested && MODES.includes(requested) ? requested : "standard";
  const profiles = await loadKind<Profile>("profile");
  // Guests keep a rating but stay off the ladder. Only members are ranked.
  const humans = profiles
    .filter((p) => p.kind === "user" && p.ratings[mode].games > 0)
    .map((p) => ({
      id: p.id,
      name: p.name,
      kind: p.kind,
      country: p.country,
      avatar: p.avatar ?? null,
      rating: p.ratings[mode].rating,
      games: p.ratings[mode].games,
      wins: p.stats[mode].wins,
      losses: p.stats[mode].losses,
      draws: p.stats[mode].draws,
      streak: p.streak ?? 0,
    }));
  const rows = humans.sort((a, b) => b.rating - a.rating);
  return NextResponse.json({ mode, rows });
}
