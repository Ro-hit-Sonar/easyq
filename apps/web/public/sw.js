// easyQ service worker: shows turn alerts sent with web push and opens the ticket when tapped.
// The payload is { title, body, url, tag } (packages/core NotificationService).

self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

self.addEventListener("push", (event) => {
  let message = { title: "easyQ", body: "Your queue has an update.", url: "/", tag: "easyq" }
  try {
    if (event.data) message = { ...message, ...event.data.json() }
  } catch {
    if (event.data) message.body = event.data.text()
  }
  event.waitUntil(
    self.registration.showNotification(message.title, {
      body: message.body,
      tag: message.tag,
      renotify: true,
      requireInteraction: true,
      vibrate: [300, 150, 300, 150, 300],
      icon: "/icon/192",
      badge: "/icon/192",
      data: { url: message.url },
    }),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => w.url === url)
      if (open) return open.focus()
      return self.clients.openWindow(url)
    }),
  )
})
