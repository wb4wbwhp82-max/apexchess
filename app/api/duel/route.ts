import { NextRequest, NextResponse } from "next/server";
import { identityFromRequest } from "@/lib/server/auth";
import { MODES, loadDb, withDb } from "@/lib/server/db";
import { Mode } from "@/lib/engine/types";
import { newDuelCode } from "@/lib/server/games";
import { ratingCategoryFor, timeControlById } from "@/lib/ai/bots";
import { categoryRating } from "@/lib/server/ratingCategories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SIX_HOURS = 1000 * 60 * 60 * 6;

export async function POST(req: NextRequest) {
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ error: "No session" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as {
    mode?: Mode;
    tcId?: string;
    targetId?: string;
  };
  if (!body.mode || !MODES.includes(body.mode)) {
    return NextResponse.json({ error: "Unknown mode" }, { status: 400 });
  }
  const tc = timeControlById(body.tcId ?? "");
  if (!tc) return NextResponse.json({ error: "Unknown time control" }, { status: 400 });

  const result = await withDb((db) => {
    const targetProfile = body.targetId
      ? db.profiles.find((p) => p.id === body.targetId)
      : undefined;
    if (body.targetId && !targetProfile) {
      return { error: "Player not found", status: 404 } as const;
    }
    if (
      targetProfile &&
      targetProfile.id === identity.profile.id &&
      targetProfile.kind === identity.kind
    ) {
      return { error: "You cannot challenge yourself.", status: 400 } as const;
    }
    const category = ratingCategoryFor(tc.id);
    let code = newDuelCode();
    while (db.duels[code]) code = newDuelCode();
    db.duels[code] = {
      code,
      mode: body.mode!,
      tcId: tc.id,
      host: {
        kind: identity.kind,
        id: identity.profile.id,
        name: identity.profile.name,
        country: identity.profile.country,
        rating: category
          ? categoryRating(identity.profile, body.mode!, category).rating
          : identity.profile.ratings[body.mode!].rating,
        color: "w",
        avatar: identity.profile.avatar ?? null,
      },
      gameId: null,
      createdAt: Date.now(),
      target: targetProfile
        ? { kind: targetProfile.kind, id: targetProfile.id, name: targetProfile.name }
        : null,
    };
    return db.duels[code];
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({
    code: result.code,
    hostName: identity.profile.name,
    targetName: result.target?.name ?? null,
  });
}

/** Pending direct challenges for this player. */
export async function GET(req: NextRequest) {
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ challenges: [] });
  const db = await loadDb();
  const now = Date.now();
  const challenges = Object.values(db.duels)
    .filter(
      (duel) =>
        !duel.gameId &&
        duel.target &&
        duel.target.kind === identity.kind &&
        duel.target.id === identity.profile.id &&
        now - duel.createdAt < SIX_HOURS,
    )
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5)
    .map((duel) => ({
      code: duel.code,
      mode: duel.mode,
      tcId: duel.tcId,
      hostName: duel.host.name,
      createdAt: duel.createdAt,
    }));
  return NextResponse.json({ challenges });
}
