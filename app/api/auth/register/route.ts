import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import {
  createSession,
  guestIdFromRequest,
  hashPassword,
  newProfile,
  normalizeName,
  publicProfile,
  sessionCookie,
} from "@/lib/server/auth";
import { MODES, blankStats, withDb } from "@/lib/server/db";
import { bumpMetric } from "@/lib/server/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
    const username = normalizeName(body.username ?? "", "");
    const password = body.password ?? "";
    if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) {
      return NextResponse.json({ error: "Use 3-16 letters, numbers or underscores." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
    }
    const guestId = guestIdFromRequest(req);

    const result = await withDb(async (db) => {
      if (db.profiles.some((p) => p.kind === "user" && p.name.toLowerCase() === username.toLowerCase())) {
        return { error: "That username is taken." as const };
      }
      const salt = randomBytes(16).toString("hex");
      const profile = newProfile("user", username);
      profile.salt = salt;
      profile.passwordHash = await hashPassword(password, salt);
      const guest = guestId
        ? db.profiles.find((p) => p.id === guestId && p.kind === "guest")
        : undefined;
      if (guest) {
        for (const mode of MODES) {
          if (guest.ratings[mode].games > 0) profile.ratings[mode] = { ...guest.ratings[mode] };
          profile.stats[mode] = { ...guest.stats[mode] };
        }
        if (guest.ratingsByCategory) profile.ratingsByCategory = guest.ratingsByCategory;
        if (guest.statsByCategory) profile.statsByCategory = guest.statsByCategory;
        profile.country = guest.country;
        db.profiles = db.profiles.filter((p) => p.id !== guest.id);
      }
      if (!profile.stats) profile.stats = blankStats();
      db.profiles.push(profile);
      const token = createSession(db, profile.id);
      return { profile, token };
    });

    if ("error" in result) return NextResponse.json({ error: result.error }, { status: 409 });
    await bumpMetric("signup");
    return NextResponse.json(
      { profile: publicProfile(result.profile), kind: "user" },
      { headers: { "Set-Cookie": sessionCookie(result.token) } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "Registration failed.",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}
