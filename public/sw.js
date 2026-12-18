/* VibePass service worker.
 * - Navigations: network-first; offline → last good copy of public pages, else /offline
 *   (which renders the user's saved tickets from on-device storage).
 * - Hashed build assets, icons, fonts: cache-first.
 * - Event images: stale-while-revalidate (bounded).
 * - Never caches API calls, auth, checkout, admin, or non-GET requests.
 */
const VERSION = "v2";
const STATIC_CACHE = `vp-static-${VERSION}`;
const PAGE_CACHE = `vp-pages-${VERSION}`;
const IMAGE_CACHE = `vp-images-${VERSION}`;
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png", "/icons/apple-touch-icon.png"];
const MAX_IMAGES = 60;

const NEVER_CACHE = [/^\/api\//, /^\/auth\//, /^\/checkout/, /^\/admin/, /^\/confirmation/, /^\/dashboard/, /^\/account/];
const CACHEABLE_PAGES = [/^\/$/, /^\/events\/[^/]+$/, /^\/search$/, /^\/marketplace$/, /^\/help$/];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: "reload", credentials: "same-origin" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, PAGE_CACHE, IMAGE_CACHE]);
      for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key);
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  // Sign-out: drop cached pages that may contain account details.
  if (event.data && event.data.type === "CLEAR_USER_DATA") {
    event.waitUntil(caches.delete(PAGE_CACHE));
  }
});

async function trimCache(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function handleNavigation(event, url) {
  const cacheable = CACHEABLE_PAGES.some((re) => re.test(url.pathname));
  try {
    const preload = await event.preloadResponse;
    const response = preload || (await fetch(event.request));
    // Only keep complete, non-redirected 200s (never cache an auth redirect).
    if (cacheable && response.ok && !response.redirected && response.type === "basic") {
      const copy = response.clone();
      event.waitUntil(caches.open(PAGE_CACHE).then((c) => c.put(url.pathname, copy)));
    }
    return response;
  } catch {
    if (cacheable) {
      const cached = await caches.match(url.pathname, { cacheName: PAGE_CACHE });
      if (cached) return cached;
    }
    const offline = await caches.match(OFFLINE_URL, { cacheName: STATIC_CACHE });
    return offline || new Response("You're offline.", { status: 503, headers: { "Content-Type": "text/plain" } });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (NEVER_CACHE.some((re) => re.test(url.pathname)) && request.mode !== "navigate") return;
    if (request.mode === "navigate") {
      if (NEVER_CACHE.some((re) => re.test(url.pathname))) return;
      event.respondWith(handleNavigation(event, url));
      return;
    }
    if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/splash/")) {
      event.respondWith(
        caches.match(request).then(
          (hit) =>
            hit ||
            fetch(request).then((res) => {
              if (res.ok) {
                const copy = res.clone();
                caches.open(STATIC_CACHE).then((c) => c.put(request, copy));
              }
              return res;
            })
        )
      );
    }
    return;
  }

  // Google Fonts (icon font + CSS): cache-first so icons render offline.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then((c) => c.put(request, copy));
            return res;
          })
      )
    );
    return;
  }

  if (request.destination === "image") {
    event.respondWith(
      caches.open(IMAGE_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        const network = fetch(request)
          .then((res) => {
            // Opaque responses carry large quota padding; only cache CORS-readable ones.
            if (res.ok) {
              cache.put(request, res.clone());
              trimCache(IMAGE_CACHE, MAX_IMAGES);
            }
            return res;
          })
          .catch(() => hit);
        return hit || network;
      })
    );
  }
});
