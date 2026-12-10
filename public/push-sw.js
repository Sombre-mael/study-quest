// Web Push reception. This file is pulled into the generated service worker by
// workbox (`importScripts`, see vite.config.ts), so it runs inside the PWA's own
// worker: the reminder arrives with the app closed, and tapping it opens the
// quest it talks about.
//
// The payload is written by src/worker/push.ts:
// { title, body, url, tag, vibrate }.

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch (e) {
    // A push with a plain-text body still deserves to be shown.
    payload = { body: event.data ? event.data.text() : '' }
  }

  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'Study Quest'
  const body = typeof payload.body === 'string' ? payload.body : ''
  const url = typeof payload.url === 'string' && payload.url ? payload.url : './'
  // A web notification has no sound of its own: the buzz is all we can ask for,
  // and only Android plays it.
  const vibrate = Array.isArray(payload.vibrate) ? payload.vibrate.filter((n) => typeof n === 'number') : undefined

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      // Icons live beside the service worker, wherever the app is mounted.
      icon: `${self.registration.scope}pwa-192-v2.png`,
      badge: `${self.registration.scope}pwa-192-v2.png`,
      tag: typeof payload.tag === 'string' ? payload.tag : 'study-quest',
      lang: 'fr',
      data: { url },
      ...(vibrate && vibrate.length ? { vibrate } : {}),
    }),
  )
})

// Focus an already open window on the app rather than opening a second copy.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || './', self.registration.scope).href

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of windows) {
        if (!client.url.startsWith(self.registration.scope)) continue
        await client.focus()
        if ('navigate' in client) await client.navigate(target).catch(() => {})
        return
      }
      await self.clients.openWindow(target)
    })(),
  )
})
