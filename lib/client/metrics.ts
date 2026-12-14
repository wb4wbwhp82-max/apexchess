"use client";

/** A small fire-and-forget count. It must never block a game. */
export function sendMetric(name: "visit" | "game_start"): void {
  if (typeof window === "undefined") return;
  try {
    void fetch("/api/metrics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // A blocked request is not an error the player needs to see.
  }
}

export function sendMetricOnce(name: "visit" | "game_start", key: string): void {
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {
    // Private mode may block storage. Send the count once anyway.
  }
  sendMetric(name);
}
