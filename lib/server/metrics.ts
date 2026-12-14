import fs from "node:fs/promises";
import path from "node:path";
import { getD1Binding } from "./db";

export type MetricName = "visit" | "game_start" | "game_finish" | "signup";

export const METRIC_NAMES: MetricName[] = ["visit", "game_start", "game_finish", "signup"];

export function isMetricName(value: unknown): value is MetricName {
  return typeof value === "string" && (METRIC_NAMES as string[]).includes(value);
}

const DAY_MS = 86_400_000;

function dayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function lastDays(count: number): string[] {
  const out: string[] = [];
  const now = Date.now();
  for (let i = count - 1; i >= 0; i--) out.push(dayKey(new Date(now - i * DAY_MS)));
  return out;
}

let tableReady: Promise<void> | null = null;

function ensureTable(db: ReturnType<typeof getD1Binding>): Promise<void> {
  if (!db) return Promise.resolve();
  if (!tableReady) {
    tableReady = (async () => {
      await db
        .prepare(
          "CREATE TABLE IF NOT EXISTS apex_metrics (day TEXT NOT NULL, name TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, name))",
        )
        .run();
    })().catch((error) => {
      tableReady = null;
      throw error;
    });
  }
  return tableReady;
}

const METRICS_PATH = () =>
  process.env.APEX_DB_PATH
    ? path.join(path.dirname(process.env.APEX_DB_PATH), "metrics.json")
    : path.join(process.cwd(), "data", "metrics.json");

let localChain: Promise<unknown> = Promise.resolve();

type LocalMetrics = Record<string, Partial<Record<MetricName, number>>>;

async function readLocal(): Promise<LocalMetrics> {
  try {
    const raw = await fs.readFile(/* turbopackIgnore: true */ METRICS_PATH(), "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as LocalMetrics) : {};
  } catch {
    return {};
  }
}

async function writeLocal(data: LocalMetrics): Promise<void> {
  const target = METRICS_PATH();
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, JSON.stringify(data), "utf8");
}

/** A count must never break a game. All errors are swallowed. */
export async function bumpMetric(name: MetricName, amount = 1): Promise<void> {
  const step = Math.max(1, Math.min(1000, Math.floor(amount)));
  try {
    const db = getD1Binding();
    if (db) {
      await ensureTable(db);
      await db
        .prepare(
          "INSERT INTO apex_metrics (day, name, count) VALUES (?, ?, ?) ON CONFLICT(day, name) DO UPDATE SET count = count + excluded.count",
        )
        .bind(dayKey(), name, step)
        .run();
      return;
    }
    localChain = localChain.then(async () => {
      const data = await readLocal();
      const day = dayKey();
      const today = data[day] ?? {};
      today[name] = (today[name] ?? 0) + step;
      data[day] = today;
      await writeLocal(data);
    });
    await localChain;
  } catch {
    // Counts are optional. The game, sign-up or page must still work.
  }
}

export interface MetricsReport {
  days: { day: string; counts: Record<MetricName, number> }[];
  totals: Record<MetricName, number>;
}

export async function readMetrics(days = 7): Promise<MetricsReport> {
  const keys = lastDays(days);
  const data = new Map<string, Partial<Record<MetricName, number>>>();
  try {
    const db = getD1Binding();
    if (db) {
      await ensureTable(db);
      const result = await db
        .prepare("SELECT day, name, count FROM apex_metrics WHERE day >= ?")
        .bind(keys[0])
        .all<{ day: string; name: string; count: number }>();
      for (const row of result.results ?? []) {
        if (!isMetricName(row.name)) continue;
        const entry = data.get(row.day) ?? {};
        entry[row.name] = (entry[row.name] ?? 0) + Number(row.count ?? 0);
        data.set(row.day, entry);
      }
    } else {
      const local = await readLocal();
      for (const day of keys) {
        if (local[day]) data.set(day, local[day]);
      }
    }
  } catch {
    // Show zeros instead of an error page.
  }

  const totals = {} as Record<MetricName, number>;
  for (const name of METRIC_NAMES) totals[name] = 0;
  const rows = keys.map((day) => {
    const counts = {} as Record<MetricName, number>;
    for (const name of METRIC_NAMES) {
      counts[name] = data.get(day)?.[name] ?? 0;
      totals[name] += counts[name];
    }
    return { day, counts };
  });
  return { days: rows, totals };
}
