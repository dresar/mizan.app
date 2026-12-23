const CACHE_NAME = "mizan-pwa-v3.0.0";
const API_CACHE_NAME = "mizan-api-v3.0.0";

const PRECACHE_ASSETS = [
  "/",
  "/login",
  "/offline.html",
  "/manifest.json",
  "/favicon.ico",
  "/favicon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/default-avatar.jpg",
  "/default-avatar-ustadz.jpg",
  "/default-avatar-ustadzah.jpg",
  "/default-avatar.svg",
  "/default-avatar-ustadz.svg",
  "/default-avatar-ustadzah.svg"
];

const CACHEABLE_API_PREFIXES = [
  "/api/data",
  "/api/categories",
  "/api/classes",
  "/api/settings",
  "/api/notifications",
  "/api/feedback",
  "/api/monitoring/",
  "/api/kmi/",
  "/api/analytics/",
  "/api/rekap/",
  "/api/santri",
  "/api/absensi",
  "/api/penilaian"
];

function isCacheableApiPath(pathname) {
  return CACHEABLE_API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(PRECACHE_ASSETS.map((asset) => cache.add(asset)))
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key !== API_CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("sync", (event) => {
  if (event.tag === "mizan-offline-sync") {
    event.waitUntil(
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: "TRIGGER_OFFLINE_SYNC" });
        });
      })
    );
  }
});

self.addEventListener("message", (event) => {
  if (!event.data) return;
  if (event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }
  if (event.data.type === "CACHE_ROUTES" && Array.isArray(event.data.routes)) {
    const routes = event.data.routes.filter((r) => typeof r === "string" && r.startsWith("/"));
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) =>
        Promise.allSettled(
          routes.map((route) =>
            fetch(route, { credentials: "include" }).then((resp) => {
              if (resp && resp.status === 200) {
                return cache.put(route, resp.clone());
              }
              return undefined;
            })
          )
        )
      )
    );
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    if (isCacheableApiPath(url.pathname)) {
      event.respondWith(
        fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const clone = networkResponse.clone();
              caches.open(API_CACHE_NAME).then((cache) => {
                cache.put(event.request, clone).catch(() => void 0);
              }).catch(() => void 0);
            }
            return networkResponse;
          })
          .catch(() =>
            caches.open(API_CACHE_NAME).then((cache) =>
              cache.match(event.request).then((cached) => {
                if (cached) return cached;
                return new Response(JSON.stringify({ success: false, offline: true, error: "Offline" }), {
                  status: 503,
                  statusText: "Service Unavailable",
                  headers: { "Content-Type": "application/json" }
                });
              })
            )
          )
      );
      return;
    }

    event.respondWith(
      fetch(event.request).catch(() =>
        new Response(JSON.stringify({ success: false, offline: true, error: "Offline" }), {
          status: 503,
          statusText: "Service Unavailable",
          headers: { "Content-Type": "application/json" }
        })
      )
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) {
          return cached;
        }
        return fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const clone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, clone).catch(() => void 0);
              }).catch(() => void 0);
            }
            return networkResponse;
          })
          .catch(() => new Response("", { status: 404, statusText: "Not Found" }));
      })
    );
    return;
  }

  const isNavigation =
    event.request.mode === "navigate" ||
    (event.request.headers.get("accept") || "").includes("text/html");

  if (isNavigation) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, clone).catch(() => void 0);
              cache.put(url.pathname, clone.clone()).catch(() => void 0);
            }).catch(() => void 0);
          }
          return networkResponse;
        })
        .catch(async () => {
          const cachedResponse = (await caches.match(event.request)) || (await caches.match(url.pathname));
          if (cachedResponse) {
            return cachedResponse;
          }
          const fallbackIndex = await caches.match("/");
          if (fallbackIndex) return fallbackIndex;
          const fallbackLogin = await caches.match("/login");
          if (fallbackLogin) return fallbackLogin;
          const fallbackOffline = await caches.match("/offline.html");
          if (fallbackOffline) return fallbackOffline;
          return new Response("Offline", {
            status: 503,
            headers: { "Content-Type": "text/plain" }
          });
        })
    );
    return;
  }

  if (url.pathname.endsWith(".txt") || url.searchParams.has("_rsc") || url.pathname.endsWith(".html")) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, clone).catch(() => void 0);
            }).catch(() => void 0);
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) return cached;
          return new Response("", { status: 503, statusText: "Offline" });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, clone).catch(() => void 0);
            }).catch(() => void 0);
          }
          return networkResponse;
        })
        .catch(() => new Response("", { status: 404, statusText: "Not Found" }));
    })
  );
});
