import { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { DB, Profile, blankRatings, blankStats, loadDb, withDb } from "./db";

export const SESSION_COOKIE = "apex_session";
const SESSION_TTL = 1000 * 60 * 60 * 24 * 30;
const COUNTRIES = [
  "US", "GB", "DE", "FR", "BR", "IN", "NO", "JP", "CA", "ES", "PL", "AU",
  "RU", "MA", "NL", "IT", "BE", "IE", "AT", "CH", "SE", "DK", "FI", "IS",
  "PT", "CZ", "GR", "UA", "RO", "HU", "HR", "RS", "BG", "TR", "IL", "CN",
  "KR", "ID", "PH", "VN", "SG", "TH", "NZ", "MX", "AR", "CL", "CO", "PE",
  "UY", "CU", "ZA", "EG", "NG", "GH", "SN", "TN", "DZ", "AE", "SA", "AZ",
  "GE", "KZ", "PK", "BD",
];

const encoder = new TextEncoder();

/** PBKDF2 works in both Node and the Cloudflare Worker runtime. */
async function derive(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations: 10_000, hash: "SHA-256" },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  return derive(password, salt);
}

export async function verifyPassword(password: string, salt: string, hash: string): Promise<boolean> {
  const candidate = await derive(password, salt);
  if (candidate.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ hash.charCodeAt(i);
  }
  return diff === 0;
}

export function normalizeName(raw: string, fallback = "Player"): string {
  const cleaned = String(raw ?? "")
    .replace(/[^\p{L}\p{N} _.-]/gu, "")
    .trim()
    .slice(0, 18);
  return cleaned || fallback;
}

export function newProfile(kind: "user" | "guest", name: string, country?: string): Profile {
  const now = Date.now();
  return {
    id: randomBytes(9).toString("hex"),
    kind,
    name,
    country: country ?? COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)],
    createdAt: now,
    lastSeen: now,
    ratings: blankRatings(),
    stats: blankStats(),
  };
}

export function guestIdFromRequest(req: NextRequest): string | null {
  const header = req.headers.get("x-apex-guest");
  const query = new URL(req.url).searchParams.get("gid");
  const raw = header || query;
  if (!raw) return null;
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(raw)) return null;
  return raw;
}

/** Account from cookie. Read-only lookup. */
export async function accountFromRequest(req: NextRequest): Promise<{ profile: Profile; token: string } | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await loadDb();
  const session = db.sessions[token];
  if (!session || session.exp < Date.now()) return null;
  const profile = db.profiles.find((p) => p.id === session.userId && p.kind === "user");
  if (!profile) return null;
  return { profile, token };
}

/** Guest profile for the request, created on first use. */
export async function guestFromRequest(req: NextRequest, name?: string): Promise<Profile | null> {
  const id = guestIdFromRequest(req);
  if (!id) return null;
  const db = await loadDb();
  const existing = db.profiles.find((p) => p.id === id && p.kind === "guest");
  if (existing) return existing;
  return withDb(async (d) => {
    const again = d.profiles.find((p) => p.id === id && p.kind === "guest");
    if (again) {
      again.lastSeen = Date.now();
      return again;
    }
    const p = newProfile("guest", normalizeName(name ?? "", `Guest${id.slice(-4)}`));
    p.id = id;
    d.profiles.push(p);
    return p;
  });
}

export interface Identity {
  profile: Profile;
  kind: "user" | "guest";
  key: string;
}

export async function identityFromRequest(req: NextRequest, name?: string): Promise<Identity | null> {
  const account = await accountFromRequest(req);
  if (account) return { profile: account.profile, kind: "user", key: `user:${account.profile.id}` };
  const guest = await guestFromRequest(req, name);
  if (guest) return { profile: guest, kind: "guest", key: `guest:${guest.id}` };
  return null;
}

export function createSession(db: DB, userId: string): string {
  const token = randomBytes(24).toString("hex");
  db.sessions[token] = { userId, exp: Date.now() + SESSION_TTL };
  return token;
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}`;
}

export function clearCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

const AVATAR_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/** Image data URL, null to remove, or undefined when the value is not valid. */
export function sanitizeAvatar(value: unknown): string | null | undefined {
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  if (value.length > 160_000 || !AVATAR_PATTERN.test(value)) return undefined;
  return value;
}

export function publicProfile(p: Profile) {
  return {
    id: p.id,
    kind: p.kind,
    name: p.name,
    country: p.country,
    avatar: p.avatar ?? null,
    ratings: p.ratings,
    stats: p.stats,
    ratingsByCategory: p.ratingsByCategory ?? null,
    statsByCategory: p.statsByCategory ?? null,
    streak: p.streak ?? 0,
    bestStreak: p.bestStreak ?? 0,
  };
}

export function sanitizeCountry(code: string | undefined): string | undefined {
  if (!code) return undefined;
  const up = code.toUpperCase();
  return COUNTRIES.includes(up) ? up : undefined;
}

export const SUPPORTED_COUNTRIES = COUNTRIES;
