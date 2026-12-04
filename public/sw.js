// Minimal service worker: makes the app installable and keeps the app
// shell available offline. Pages, MCP and receipt photos always go to the
// network.
const CACHE = 'basket-v2'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return
  // Only static build assets and icons are cached
  if (!url.pathname.startsWith('/assets/') && !/\.(png|svg|webmanifest)$/.test(url.pathname)) return
  e.respondWith(
    caches.match(e.request).then(
      (hit) =>
        hit ||
        fetch(e.request).then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(e.request, copy))
          return res
        })
    )
  )
})
