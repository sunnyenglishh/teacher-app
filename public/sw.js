// Consolidated Root PWA + Audio Service Worker
// - No skipWaiting() so an update never swaps files mid-lesson
// - Network-first for HTML navigation (saves offline fallback for '/')
// - Never intercepts HTTP Range requests or .json manifests/shards
// - Cache-first for immutable audio binaries & 3D models & Next static chunks
const ASSETS = "assets-v14";
const PAGES = "pages-v14";

self.addEventListener("install", (event) => {
  if (self.location.hostname === "localhost" || self.location.hostname === "127.0.0.1") {
    self.skipWaiting();
    return;
  }
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) =>
        cache.addAll(["/", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"]).catch(() => {})
      )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                (k.startsWith("teacher-") || k.startsWith("assets-") || k.startsWith("pages-")) &&
                k !== ASSETS &&
                k !== PAGES
            )
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never cache dev server chunks on localhost (Turbopack dev URLs are not content-hashed)
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return;
  if (req.headers.has("range")) return;

  // Always network-fresh for JSON manifests, shards, and lipsync cues
  if (url.pathname.endsWith(".json")) return;

  const isFixedAsset =
    url.pathname.startsWith("/audio/") ||
    url.pathname.startsWith("/models/") ||
    url.pathname.startsWith("/_next/static/");

  if (isFixedAsset) {
    event.respondWith(
      caches.open(ASSETS).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok && res.status === 200) {
          event.waitUntil(cache.put(req, res.clone()).catch(() => {}));
        }
        return res;
      })
    );
    return;
  }

  if (req.mode === "navigate" && url.pathname === "/") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            event.waitUntil(caches.open(PAGES).then((c) => c.put("/", copy)).catch(() => {}));
          }
          return res;
        })
        .catch(() => caches.match("/"))
    );
  }
});
