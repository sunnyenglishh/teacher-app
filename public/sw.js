// Consolidated Root PWA + Audio Service Worker (single SW — zero dual-scope conflicts!)
// - Always network-first for HTML & .json (never serves stale manifest.json or lipsync cues)
// - Never intercepts HTTP Range requests (preserves 206 Partial Content streaming)
// - Cache-first for immutable audio binary clips (/audio/*.mp3, /audio/opus/*.opus)
const CACHE_NAME = "teacher-pwa-v4";
const AUDIO_CACHE = "teacher-audio-sw-v6";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(["/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"]).catch(() => {})
      )
  );
  self.skipWaiting();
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
                (k.startsWith("teacher-pwa-") && k !== CACHE_NAME) ||
                (k.startsWith("teacher-audio-sw-") && k !== AUDIO_CACHE)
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
  if (req.headers.has("range")) return;

  // Never cache-first JSON manifests or lip-sync cues
  if (url.pathname.endsWith(".json")) return;

  // Cache-first for immutable audio binaries
  if (url.pathname.startsWith("/audio/")) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok && res.status === 200) {
          void cache.put(req, res.clone()).catch(() => {});
        }
        return res;
      })
    );
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/")));
  }
});
