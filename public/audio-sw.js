// Lightweight audio-only Service Worker:
// Caches versioned audio assets cleanly while bypassing Range requests so
// HTTP 206 Partial Content streaming stays native on Chrome, Firefox, and Safari.
const AUDIO_CACHE = "teacher-audio-sw-v4";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("teacher-audio-sw-") && k !== AUDIO_CACHE)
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
  if (!url.pathname.startsWith("/audio/")) return;
  // Never serve stale manifest.json or lipsync JSON from SW cache!
  if (url.pathname.endsWith(".json")) return;

  // Never intercept byte-range requests (preserves native 206 Partial Content streaming)
  if (req.headers.has("range")) return;

  event.respondWith(
    caches.open(AUDIO_CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      if (cached) return cached;

      const res = await fetch(req);
      if (res.ok && res.status === 200) {
        void cache.put(req, res.clone()).catch(() => {
          // Ignore quota errors on low-storage devices
        });
      }
      return res;
    })
  );
});
