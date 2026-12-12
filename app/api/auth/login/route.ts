import { NextRequest, NextResponse } from "next/server";
import { createSession, publicProfile, sessionCookie, verifyPassword } from "@/lib/server/auth";
import { withDb } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
  const username = (body.username ?? "").trim();
  const password = body.password ?? "";

  const result = await withDb(async (db) => {
    const profile = db.profiles.find(
      (p) => p.kind === "user" && p.name.toLowerCase() === username.toLowerCase(),
    );
    if (!profile || !profile.salt || !profile.passwordHash) return null;
    if (!(await verifyPassword(password, profile.salt, profile.passwordHash))) return null;
    profile.lastSeen = Date.now();
    return { profile, token: createSession(db, profile.id) };
  });

  if (!result) return NextResponse.json({ error: "Wrong username or password." }, { status: 401 });
  return NextResponse.json(
    { profile: publicProfile(result.profile), kind: "user" },
    { headers: { "Set-Cookie": sessionCookie(result.token) } },
  );
}
