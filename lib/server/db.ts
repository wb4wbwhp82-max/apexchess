import fs from "node:fs/promises";
import path from "node:path";
import { GameState, Mode, RatingCategory } from "../engine/types";

export type PlayerKind = "user" | "guest" | "bot";

export interface Rating {
  rating: number;
  games: number;
}

export interface Stats {
  wins: number;
  losses: number;
  draws: number;
}

export type CategoryRatings = Record<RatingCategory, Rating>;
export type CategoryStats = Record<RatingCategory, Stats>;

export interface Profile {
  id: string;
  kind: "user" | "guest";
  name: string;
  country: string;
  createdAt: number;
  lastSeen: number;
  passwordHash?: string;
  salt?: string;
  avatar?: string;
  ratings: Record<Mode, Rating>;
  stats: Record<Mode, Stats>;
  /** Bullet, blitz and rapid ratings per mode, added after launch. */
  ratingsByCategory?: Record<Mode, CategoryRatings>;
  statsByCategory?: Record<Mode, CategoryStats>;
  /** Current win streak, across all modes. */
  streak?: number;
  bestStreak?: number;
}

export interface GamePlayer {
  kind: PlayerKind;
  id: string;
  name: string;
  country: string;
  rating: number;
  color: "w" | "b";
  avatar?: string | null;
}

export interface EloChange {
  before: number;
  after: number;
  delta: number;
}

export interface GameResult {
  winner: "w" | "b" | null;
  reason: string;
  elo?: Partial<Record<"w" | "b", EloChange>>;
}

export interface GameDoc {
  id: string;
  mode: Mode;
  tcId: string;
  initial: number;
  increment: number;
  rated: boolean;
  players: { w: GamePlayer; b: GamePlayer };
  state: GameState;
  clocks: { w: number; b: number };
  lastAt: number;
  status: "waiting" | "active" | "over";
  createdAt: number;
  finishedAt?: number;
  drawOffer?: "w" | "b" | null;
  result?: GameResult;
  source: "queue" | "duel" | "bot";
  /** Last emote shown in the game, for quick reactions. */
  emote?: { color: "w" | "b"; id: string; at: number } | null;
  /** Online rematch handshake. */
  rematchOffer?: "w" | "b" | null;
  rematchId?: string | null;
  /** Last time each player was seen, for reconnect and the friend-game idle rule. */
  presence?: { w?: number; b?: number };
}

export interface DuelDoc {
  code: string;
  mode: Mode;
  tcId: string;
  host: GamePlayer;
  gameId: string | null;
  createdAt: number;
  /** A direct challenge is for this player only. */
  target?: { kind: "user" | "guest"; id: string; name: string } | null;
}

export interface QueueEntry {
  key: string;
  kind: "user" | "guest";
  profileId: string;
  name: string;
  country: string;
  rating: number;
  mode: Mode;
  tcId: string;
  joinedAt: number;
  /** Last poll from the waiting player. A silent entry leaves the queue. */
  seenAt?: number;
}

/** A waiting player leaves the queue after this long with no poll. */
export const QUEUE_STALE_MS = 60_000;

/** The waiting client writes a fresh `seenAt` at most this often. */
export const QUEUE_HEARTBEAT_MS = 10_000;

/** A match ticket only redirects the paired player into the new game. */
export const MATCH_TICKET_MS = 120_000;

export function queueSeen(entry: QueueEntry): number {
  return entry.seenAt ?? entry.joinedAt;
}

export function queueAlive(entry: QueueEntry, now = Date.now()): boolean {
  return now - queueSeen(entry) <= QUEUE_STALE_MS;
}

export interface MatchTicket {
  gameId: string;
  color: "w" | "b";
  ts: number;
}

export interface DB {
  profiles: Profile[];
  sessions: Record<string, { userId: string; exp: number }>;
  games: GameDoc[];
  duels: Record<string, DuelDoc>;
  queue: QueueEntry[];
  matches: Record<string, MatchTicket>;
}

export const MODES: Mode[] = ["standard", "mutate", "shrink", "royale"];

export function blankRatings(): Record<Mode, Rating> {
  return {
    standard: { rating: 500, games: 0 },
    mutate: { rating: 500, games: 0 },
    shrink: { rating: 500, games: 0 },
    royale: { rating: 500, games: 0 },
  };
}

export function blankStats(): Record<Mode, Stats> {
  return {
    standard: { wins: 0, losses: 0, draws: 0 },
    mutate: { wins: 0, losses: 0, draws: 0 },
    shrink: { wins: 0, losses: 0, draws: 0 },
    royale: { wins: 0, losses: 0, draws: 0 },
  };
}

function emptyDb(): DB {
  return { profiles: [], sessions: {}, games: [], duels: {}, queue: [], matches: {} };
}

function normalize(parsed: Partial<DB>): DB {
  return {
    profiles: parsed.profiles ?? [],
    sessions: parsed.sessions ?? {},
    games: parsed.games ?? [],
    duels: parsed.duels ?? {},
    queue: parsed.queue ?? [],
    matches: parsed.matches ?? {},
  };
}

/** The binding is injected by the Worker. Local `next dev` has no binding and uses the JSON file. */
export interface D1Result {
  success: boolean;
  meta?: { changes?: number };
  results?: unknown[];
}

export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results?: T[] }>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<D1Result[]>;
}

const CLOUDFLARE_CONTEXT = Symbol.for("__cloudflare-context__");

function getD1(): D1Database | null {
  const scope = globalThis as unknown as Record<symbol, unknown>;
  const context = scope[CLOUDFLARE_CONTEXT] as { env?: Record<string, unknown> } | undefined;
  const binding = context?.env?.DB;
  if (!binding || typeof (binding as D1Database).prepare !== "function") return null;
  return binding as D1Database;
}

/** Table-backed counters use this, so they never take the document lock. */
export function getD1Binding(): D1Database | null {
  return getD1();
}

let d1Setup: Promise<void> | null = null;

function ensureD1(db: D1Database): Promise<void> {
  if (!d1Setup) {
    d1Setup = (async () => {
      await db
        .prepare(
          "CREATE TABLE IF NOT EXISTS apex_docs (kind TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (kind, id))",
        )
        .run();
      await db
        .prepare("CREATE TABLE IF NOT EXISTS apex_meta (id INTEGER PRIMARY KEY, locked_until INTEGER NOT NULL)")
        .run();
      await db.prepare("INSERT OR IGNORE INTO apex_meta (id, locked_until) VALUES (1, 0)").run();
    })().catch((error) => {
      d1Setup = null;
      throw error;
    });
  }
  return d1Setup;
}

interface DocRow {
  kind: string;
  id: string;
  json: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function readD1(db: D1Database): Promise<DB> {
  const result = await db.prepare("SELECT kind, id, json FROM apex_docs").all<DocRow>();
  const out = emptyDb();
  for (const row of result.results ?? []) {
    try {
      const value = JSON.parse(row.json);
      if (row.kind === "profile") out.profiles.push(value);
      else if (row.kind === "session") out.sessions[row.id] = value;
      else if (row.kind === "game") out.games.push(value);
      else if (row.kind === "duel") out.duels[row.id] = value;
      else if (row.kind === "queue") out.queue.push(value);
      else if (row.kind === "match") out.matches[row.id] = value;
    } catch {
      // Skip one corrupt row instead of failing every request.
    }
  }
  return out;
}

function docsFromDb(db: DB): Map<string, DocRow> {
  const docs = new Map<string, DocRow>();
  const put = (kind: string, id: string, value: unknown) => {
    docs.set(`${kind}:${id}`, { kind, id, json: JSON.stringify(value) });
  };
  for (const p of db.profiles) put("profile", p.id, p);
  for (const [token, session] of Object.entries(db.sessions)) put("session", token, session);
  for (const g of db.games) put("game", g.id, g);
  for (const [code, duel] of Object.entries(db.duels)) put("duel", code, duel);
  for (const q of db.queue) put("queue", q.key, q);
  for (const [key, ticket] of Object.entries(db.matches)) put("match", key, ticket);
  return docs;
}

/** Serializes writers across Worker isolates. A stale lock expires after 10 seconds. */
async function withD1Lock<T>(db: D1Database, fn: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const now = Date.now();
    const claimed = await db
      .prepare("UPDATE apex_meta SET locked_until = ? WHERE id = 1 AND locked_until < ?")
      .bind(now + 10_000, now)
      .run();
    if ((claimed.meta?.changes ?? 0) > 0) {
      try {
        return await fn();
      } finally {
        await db
          .prepare("UPDATE apex_meta SET locked_until = 0 WHERE id = 1")
          .run()
          .catch(() => undefined);
      }
    }
    await sleep(40 + Math.random() * 60);
  }
  throw new Error("The server is busy. Try again.");
}

async function withD1<T>(db: D1Database, fn: (data: DB) => T | Promise<T>): Promise<T> {
  await ensureD1(db);
  return withD1Lock(db, async () => {
    const data = await readD1(db);
    const before = docsFromDb(data);
    const result = await fn(data);
    prune(data);
    const after = docsFromDb(data);
    const writes: D1Statement[] = [];
    for (const [key, doc] of after) {
      if (before.get(key)?.json !== doc.json) {
        writes.push(
          db
            .prepare(
              "INSERT INTO apex_docs (kind, id, json) VALUES (?, ?, ?) ON CONFLICT(kind, id) DO UPDATE SET json = excluded.json",
            )
            .bind(doc.kind, doc.id, doc.json),
        );
      }
    }
    for (const [key, doc] of before) {
      if (!after.has(key)) {
        writes.push(db.prepare("DELETE FROM apex_docs WHERE kind = ? AND id = ?").bind(doc.kind, doc.id));
      }
    }
    if (writes.length) await db.batch(writes);
    return result;
  });
}

const DB_PATH = () => process.env.APEX_DB_PATH ?? path.join(process.cwd(), "data", "db.json");

let cache: DB | null = null;
let chain: Promise<unknown> = Promise.resolve();

async function readFromDisk(): Promise<DB> {
  try {
    const raw = await fs.readFile(/* turbopackIgnore: true */ DB_PATH(), "utf8");
    return normalize(JSON.parse(raw) as Partial<DB>);
  } catch {
    return emptyDb();
  }
}

async function writeToDisk(db: DB) {
  const target = DB_PATH();
  await fs.mkdir(path.dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db), "utf8");
  await fs.rename(tmp, target);
}

/** One game only. Polling reads this instead of the whole database. */
export async function loadGame(id: string): Promise<GameDoc | null> {
  const d1 = getD1();
  if (d1) {
    await ensureD1(d1);
    const row = await d1
      .prepare("SELECT json FROM apex_docs WHERE kind = 'game' AND id = ?")
      .bind(id)
      .first<{ json: string }>();
    if (!row) return null;
    try {
      return JSON.parse(row.json) as GameDoc;
    } catch {
      return null;
    }
  }
  const db = await loadDb();
  return db.games.find((g) => g.id === id) ?? null;
}

/** Lightweight presence touch for the 25s live-game ping. */
export async function touchGamePresence(id: string, color: "w" | "b"): Promise<void> {
  const d1 = getD1();
  if (d1) {
    await ensureD1(d1);
    const path = color === "w" ? "$.presence.w" : "$.presence.b";
    await d1
      .prepare("UPDATE apex_docs SET json = json_set(json, ?, ?) WHERE kind = 'game' AND id = ?")
      .bind(path, Date.now(), id)
      .run();
    return;
  }
  await withDb((db) => {
    const game = db.games.find((g) => g.id === id);
    if (game) game.presence = { ...(game.presence ?? {}), [color]: Date.now() };
  });
}

/** One session only, for viewers of a live game. */
export async function loadSession(token: string): Promise<{ userId: string; exp: number } | null> {
  const d1 = getD1();
  if (d1) {
    await ensureD1(d1);
    const row = await d1
      .prepare("SELECT json FROM apex_docs WHERE kind = 'session' AND id = ?")
      .bind(token)
      .first<{ json: string }>();
    if (!row) return null;
    try {
      return JSON.parse(row.json) as { userId: string; exp: number };
    } catch {
      return null;
    }
  }
  const db = await loadDb();
  return db.sessions[token] ?? null;
}

export async function loadDb(): Promise<DB> {
  const d1 = getD1();
  if (d1) {
    await ensureD1(d1);
    return readD1(d1);
  }
  if (!cache) cache = await readFromDisk();
  return cache;
}

/** Read one kind of document. List screens do not need to scan the other kinds. */
export async function loadKind<T>(kind: "profile" | "game" | "queue"): Promise<T[]> {
  const d1 = getD1();
  if (d1) {
    await ensureD1(d1);
    const result = await d1
      .prepare("SELECT json FROM apex_docs WHERE kind = ?")
      .bind(kind)
      .all<{ json: string }>();
    const out: T[] = [];
    for (const row of result.results ?? []) {
      try {
        out.push(JSON.parse(row.json) as T);
      } catch {
        // Skip one corrupt row instead of failing the request.
      }
    }
    return out;
  }
  const db = await loadDb();
  if (kind === "profile") return db.profiles as T[];
  if (kind === "game") return db.games as T[];
  return db.queue as T[];
}

/** One match ticket, without reading the whole database. */
export async function loadMatch(key: string): Promise<MatchTicket | null> {
  const d1 = getD1();
  if (d1) {
    await ensureD1(d1);
    const row = await d1
      .prepare("SELECT json FROM apex_docs WHERE kind = 'match' AND id = ?")
      .bind(key)
      .first<{ json: string }>();
    if (!row) return null;
    try {
      return JSON.parse(row.json) as MatchTicket;
    } catch {
      return null;
    }
  }
  const db = await loadDb();
  return db.matches[key] ?? null;
}

/** One duel invite, without reading the whole database. */
export async function loadDuel(code: string): Promise<DuelDoc | null> {
  const d1 = getD1();
  if (d1) {
    await ensureD1(d1);
    const row = await d1
      .prepare("SELECT json FROM apex_docs WHERE kind = 'duel' AND id = ?")
      .bind(code)
      .first<{ json: string }>();
    if (!row) return null;
    try {
      return JSON.parse(row.json) as DuelDoc;
    } catch {
      return null;
    }
  }
  const db = await loadDb();
  return db.duels[code] ?? null;
}

/** Serialized read-modify-write. Keep handlers short; no network inside. */
export function withDb<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const d1 = getD1();
    if (d1) return withD1(d1, fn);
    if (!cache) cache = await readFromDisk();
    const result = await fn(cache);
    prune(cache);
    await writeToDisk(cache);
    return result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run as Promise<T>;
}

function prune(db: DB) {
  const now = Date.now();
  db.queue = db.queue.filter((q) => queueAlive(q, now));
  // Tickets expire fast, so an old game never pulls a player out of a new search.
  for (const key of Object.keys(db.matches)) {
    if (now - db.matches[key].ts > MATCH_TICKET_MS) delete db.matches[key];
  }
  for (const token of Object.keys(db.sessions)) {
    if (db.sessions[token].exp < now) delete db.sessions[token];
  }
  for (const code of Object.keys(db.duels)) {
    if (now - db.duels[code].createdAt > 1000 * 60 * 60 * 6) delete db.duels[code];
  }
  const finished = db.games.filter((g) => g.status === "over");
  if (finished.length > 120) {
    const drop = new Set(
      finished
        .sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0))
        .slice(0, finished.length - 120)
        .map((g) => g.id),
    );
    db.games = db.games.filter((g) => !drop.has(g.id));
  }
  const activeSessions = new Set(
    Object.values(db.sessions)
      .filter((s) => s.exp > now)
      .map((s) => s.userId),
  );
  db.profiles = db.profiles.filter(
    (p) => p.kind === "user" || activeSessions.has(p.id) || now - p.lastSeen < 1000 * 60 * 60 * 24 * 14,
  );
}

export function playerKey(kind: PlayerKind, id: string): string {
  return `${kind}:${id}`;
}
