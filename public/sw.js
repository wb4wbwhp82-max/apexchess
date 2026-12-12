/* ApexChess service worker.
 * Pages always come from the network, so a deploy shows up at once. Only
 * static files and the offline page are cached.
 */
const VERSION = "apex-v2";
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;
const OFFLINE = "/offline";
const PRECACHE = [OFFLINE, "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await Promise.allSettled(PRECACHE.map((url) => cache.add(url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

function offlineResponse() {
  return caches.match(OFFLINE).then(
    (hit) =>
      hit ||
      new Response("<h1>ApexChess is offline</h1><p>Check your connection and try again.</p>", {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      }),
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;

  // Next.js server data: never cache it.
  if (url.searchParams.has("_rsc") || request.headers.get("RSC") === "1") return;

  if (request.mode === "navigate") {
    event.respondWith(
      // no-store skips the browser HTTP cache, so a deploy shows up at once
      // and an offline visit gets the real offline page.
      fetch(request, { cache: "no-store" }).catch(() => offlineResponse()),
    );
    return;
  }

  const cacheable =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/bots/") ||
    url.pathname.startsWith("/coaches/") ||
    /\.(?:png|jpe?g|webp|avif|svg|gif|ico|woff2?|ttf|css|js|json|webmanifest)$/.test(url.pathname);

  if (!cacheable) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(ASSETS);
      const hit = await cache.match(request);
      if (hit) return hit;
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      } catch {
        return hit || Response.error();
      }
    })(),
  );
});
