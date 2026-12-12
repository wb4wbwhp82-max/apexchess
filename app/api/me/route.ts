import { NextRequest, NextResponse } from "next/server";
import { guestFromRequest, identityFromRequest, normalizeName, publicProfile, sanitizeAvatar, sanitizeCountry, SUPPORTED_COUNTRIES } from "@/lib/server/auth";
import { withDb } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const name = new URL(req.url).searchParams.get("name") ?? undefined;
  const identity = await identityFromRequest(req, name);
  if (!identity) {
    return NextResponse.json({ profile: null, countries: SUPPORTED_COUNTRIES });
  }
  const { profile, kind } = identity;
  return NextResponse.json({ profile: publicProfile(profile), kind, countries: SUPPORTED_COUNTRIES });
}

export async function PATCH(req: NextRequest) {
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ error: "No session" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    country?: string;
    avatar?: unknown;
  };
  const name = body.name ? normalizeName(body.name, identity.profile.name) : undefined;
  let country: string | undefined;
  if (body.country) {
    country = sanitizeCountry(body.country);
    if (!country) return NextResponse.json({ error: "Unknown country" }, { status: 400 });
  }
  let avatar: string | null | undefined;
  if ("avatar" in body) {
    avatar = sanitizeAvatar(body.avatar);
    if (avatar === undefined) {
      return NextResponse.json({ error: "Use a PNG, JPEG or WebP image under 120 KB." }, { status: 400 });
    }
  }
  const updated = await withDb((db) => {
    const p = db.profiles.find((x) => x.id === identity.profile.id && x.kind === identity.kind);
    if (!p) return null;
    if (name) p.name = name;
    if (country) p.country = country;
    if (avatar === null) delete p.avatar;
    else if (avatar) p.avatar = avatar;
    return p;
  });
  if (!updated) return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  return NextResponse.json({ profile: publicProfile(updated) });
}
