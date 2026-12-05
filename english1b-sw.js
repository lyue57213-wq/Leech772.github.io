const ROOT = new URL("./", self.location.href).pathname;
const CACHE_PREFIX = "english1b-offline-" + ROOT + "-";
const CACHE = CACHE_PREFIX + "v1";
const dayPages = ["day1.html", "day1-quiz.html", "day1-words.html", "day2.html", "day2-words.html", "day3.html"];
const pages = new Set([
  "/index.html", "/english1b/index.html", "/english1b/all.html",
  ...dayPages.flatMap(page => ["/" + page, "/english1b/" + page])
]);
const assets = new Set([
  "/english1b/offline.js",
  "/oxford100/assets/qchars-pack-0.js",
  "/oxford100/assets/qchars-pack-1.js",
  ...Array.from({ length: 12 }, (_, index) => "/audio-pack-" + index + ".js")
]);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    [...pages, ...assets].map(path => new Request(ROOT + path.slice(1), { cache: "reload" }))
  )));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(CACHE_PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (!url.pathname.startsWith(ROOT)) return;
  const path = "/" + url.pathname.slice(ROOT.length);
  const page = path === "/" ? "/index.html" :
    (path === "/english1b/" || path === "/english1b") ? "/english1b/index.html" : path;
  if (request.mode === "navigate" && pages.has(page)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) {
          try { await cache.put(ROOT + page.slice(1), response.clone()); } catch (error) {}
          return response;
        }
        return (await cache.match(ROOT + page.slice(1))) || response;
      } catch (error) {
        return (await cache.match(ROOT + page.slice(1))) || Response.error();
      }
    })());
  } else if (assets.has(path)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(ROOT + path.slice(1))) || fetch(request);
    })());
  }
});
