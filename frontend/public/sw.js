/* BoothOps field app service worker (registered by /user pages in production builds only).
   - app code (/_next/static, icon): cache first, it never changes once built
   - field pages (/user…): network first, then the copy on the phone, then /user/offline
   - field data (/api/v1/m/*, /api/v1/me, /api/v1/messages/threads*): network first, then the last copy on the phone
   Everything else (leader pages, other API calls, uploads) goes straight to the network. */
const VERSION = "v2"; // v2: field pages moved from /m to /user (old v1 page cache is dropped on activate)
const STATIC = `boothops-static-${VERSION}`;
const PAGES = `boothops-pages-${VERSION}`;
const DATA = `boothops-data-${VERSION}`;
const OFFLINE = "/user/offline";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.add(OFFLINE)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  const keep = [STATIC, PAGES, DATA];
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("boothops-") && !keep.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (e) => {
  const msg = e.data || {};
  // sign-in / sign-out: never show one person's data to the next person on a shared phone
  if (msg.type === "clear-data") e.waitUntil(caches.delete(DATA));
  // files the page loaded before this worker took control
  if (msg.type === "cache-urls") e.waitUntil(cacheUrls(msg.urls || []));
});

async function cacheUrls(urls) {
  const staticCache = await caches.open(STATIC);
  const pageCache = await caches.open(PAGES);
  await Promise.all(
    urls.map(async (u) => {
      const url = new URL(u, self.location.origin);
      if (url.origin !== self.location.origin) return;
      const cache = url.pathname.startsWith("/_next/static/") ? staticCache : url.pathname.startsWith("/user") ? pageCache : null;
      if (!cache || (await cache.match(url.href))) return;
      try {
        const res = await fetch(url.href, { credentials: "same-origin" });
        if (res.ok) await cache.put(url.href, res);
      } catch {
        // offline right now: it will be cached on the next visit
      }
    })
  );
}

const isData = (p) => p.startsWith("/api/v1/m/") || p === "/api/v1/me" || p.startsWith("/api/v1/messages/threads");

async function networkFirst(req, cacheName, fallback) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok && !res.redirected) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    if (fallback) {
      const page = await caches.match(fallback);
      if (page) return page;
    }
    throw err;
  }
}

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(STATIC)).put(req, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (p.startsWith("/_next/static/") || p === "/icon.svg" || p === "/manifest.webmanifest") return e.respondWith(cacheFirst(req));
  if (isData(p)) return e.respondWith(networkFirst(req, DATA));
  if (p === "/user" || p.startsWith("/user/")) return e.respondWith(networkFirst(req, PAGES, req.mode === "navigate" ? OFFLINE : null));
});
