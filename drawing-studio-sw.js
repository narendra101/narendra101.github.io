const CACHE = "drawing-studio-v1";
const SHELL = "/tools/drawing-studio/";
const isAsset = (url) => url.origin === self.location.origin &&
  (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/excalidraw-assets/"));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([SHELL, "/drawing-studio.webmanifest", "/drawing-studio-192.png", "/drawing-studio-512.png"]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("drawing-studio-") && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" && (url.pathname === SHELL || url.pathname === SHELL.slice(0, -1))) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(SHELL, response.clone());
        return response;
      } catch {
        return (await cache.match(SHELL)) || Response.error();
      }
    })());
  } else if (isAsset(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })());
  }
});

// The first page load can precede activation. Cache assets already loaded by it.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "CACHE_DRAWING_ASSETS" || !Array.isArray(event.data.urls)) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const urls = event.data.urls.filter((value) => {
      try { return isAsset(new URL(value)); } catch { return false; }
    });
    await Promise.all(urls.map((url) => cache.add(url).catch(() => {})));
  })());
});
