/**
 * Minimal service worker. Two jobs:
 *   1. Make the app installable (Chrome/Android require a registered worker
 *      with a fetch handler before they offer "Add to home screen").
 *   2. Keep the app shell reachable when the network drops, so a phone that
 *      loses signal courtside shows the UI instead of the browser's dino.
 *
 * Deliberately NOT a full offline app: every pozo lives in Firestore, so
 * cross-origin requests are passed straight through and never cached here —
 * Firestore has its own persistence layer and we must not shadow it.
 *
 * Bump CACHE_VERSION to evict everything on the next deploy.
 */
const CACHE_VERSION = "v2"
const SHELL_CACHE = `pg-shell-${CACHE_VERSION}`
const ASSET_CACHE = `pg-assets-${CACHE_VERSION}`
const SHELL_URL = "/index.html"
const STATIC_FILE = /\.(?:svg|png|jpe?g|webp|ico|woff2?)$/
// Hashed assets pile up with every deploy; keep the most recent ones.
const MAX_ASSETS = 150
const SHELL_WAIT_MS = 3000

// Hosting rewrites any unknown path to index.html with a 200, so a chunk
// from a previous deploy "succeeds" as HTML. Never store that as a script.
function isRealAsset(response) {
  const type = response.headers.get("content-type") ?? ""
  return response.ok && !type.includes("text/html")
}

async function storeShell(response) {
  if (!response.ok) return
  const copy = response.clone()
  const cache = await caches.open(SHELL_CACHE)
  await cache.put(SHELL_URL, copy)
}

async function trimAssets(cache) {
  const keys = await cache.keys()
  await Promise.all(
    keys.slice(0, Math.max(0, keys.length - MAX_ASSETS)).map((k) => cache.delete(k)),
  )
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.add(new Request(SHELL_URL, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== SHELL_CACHE && k !== ASSET_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return

  const url = new URL(request.url)
  // Firestore, Auth, Google Fonts — not ours to cache.
  if (url.origin !== self.location.origin) return

  // Navigations: network first so a fresh deploy is picked up immediately,
  // falling back to the cached shell when the network is unreachable or, with
  // one bar of signal, too slow to be worth a blank screen.
  if (request.mode === "navigate") {
    const network = fetch(request)
    // Also when the cached one was already shown: it's for the next start.
    event.waitUntil(network.then(storeShell).catch(() => {}))
    event.respondWith(
      caches.match(SHELL_URL).then((cached) => {
        if (!cached) return network
        const late = new Promise((resolve) => setTimeout(() => resolve(cached), SHELL_WAIT_MS))
        return Promise.race([network.catch(() => cached), late])
      }),
    )
    return
  }

  // Vite emits content-hashed filenames under /assets, so a hit is always
  // the exact build that asked for it — cache-first is safe and makes stale
  // lazy chunks survive a redeploy instead of 404ing mid-session.
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            if (!isRealAsset(response)) {
              // A chunk that no longer exists: answer 404 so the page's
              // import fails cleanly and the app can reload itself.
              return response.ok ? new Response("", { status: 404 }) : response
            }
            const copy = response.clone()
            caches.open(ASSET_CACHE).then(async (cache) => {
              await cache.put(request, copy)
              await trimAssets(cache)
            })
            return response
          }),
      ),
    )
    return
  }

  // Files copied verbatim from public/ (the icons) keep their names across
  // deploys, so cache-first would pin a stale copy forever. Serve the cached
  // one for speed, refresh it in the background.
  if (STATIC_FILE.test(url.pathname)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        const network = fetch(request)
          .then((response) => {
            if (isRealAsset(response)) void cache.put(request, response.clone())
            return response
          })
          .catch(() => cached ?? Response.error())
        return cached ?? network
      }),
    )
  }
})
