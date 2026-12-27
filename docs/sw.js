const prefix = 'ncre-' + new URL(self.registration.scope).pathname + '-'
const key = prefix + 'a2f4a4bffde2853d'
const files = ["./","./index.html","./icon-192.png","./icon-512.png","./icon.svg","./manifest.webmanifest"]
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(key)
      .then((c) => c.addAll(files))
      .then(() => self.skipWaiting()),
  )
})
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((all) =>
        Promise.all(all.filter((k) => k.startsWith(prefix) && k !== key).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (
    e.request.method !== 'GET' ||
    u.origin !== self.location.origin ||
    !u.href.startsWith(self.registration.scope)
  )
    return
  if (!files.some((f) => new URL(f, self.registration.scope).pathname === u.pathname)) return
  e.respondWith(
    (async () => {
      const c = await caches.open(key)
      try {
        const live = await fetch(e.request)
        if (live.ok) {
          await c.put(u.pathname, live.clone())
          return live
        }
        return (await c.match(u.pathname)) || live
      } catch {
        return (await c.match(u.pathname)) || (await c.match('./index.html')) || Response.error()
      }
    })(),
  )
})
