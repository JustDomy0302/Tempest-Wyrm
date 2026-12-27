// Service worker: makes the game installable and keeps it usable on a weak connection.
// Pages, code and data: network first (a new version shows up at once). Images and sounds: cached copy, refreshed in the background.
const CACHE = "tw-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function refresh(request) {
  const response = await fetch(request);
  if (response.status === 200) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (/\.(webp|png|jpe?g|svg|woff2?|mp3|ogg)$/i.test(url.pathname)) {
    const fresh = refresh(request);
    event.waitUntil(fresh.catch(() => {}));
    event.respondWith(caches.match(request).then((hit) => hit || fresh));
  } else {
    event.respondWith(refresh(request).catch(async () => (await caches.match(request)) || Response.error()));
  }
});
