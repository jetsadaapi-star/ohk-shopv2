// Service worker พื้นฐานสำหรับ PWA — cache public assets แบบ network-first
const CACHE = "ohk-shop-v4";

const PRIVATE_PREFIXES = [
  "/_next",
  "/api",
  "/uploads",
  "/admin",
  "/seller",
  "/account",
  "/cart",
  "/checkout",
  "/order",
  "/login",
];

const PUBLIC_ASSET_EXTENSIONS = [".svg", ".png", ".jpg", ".jpeg", ".webp", ".json", ".webmanifest"];

function startsWithPath(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isPrivatePath(pathname) {
  return PRIVATE_PREFIXES.some((prefix) => startsWithPath(pathname, prefix));
}

function isCacheablePublicAsset(req, url) {
  if (url.origin !== self.location.origin) return false;
  if (req.mode === "navigate") return false;
  if (isPrivatePath(url.pathname)) return false;
  return PUBLIC_ASSET_EXTENSIONS.some((ext) => url.pathname.endsWith(ext));
}

function offlineResponse() {
  return new Response("Offline", {
    status: 503,
    statusText: "Service Unavailable",
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener("message", (e) => {
  if (e.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || !req.url.startsWith("http")) return;
  const url = new URL(req.url);

  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => offlineResponse()));
    return;
  }

  if (!isCacheablePublicAsset(req, url)) return;

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (!res || !res.ok || res.type === "opaqueredirect") return res;
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined));
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        return Response.error();
      }),
  );
});
