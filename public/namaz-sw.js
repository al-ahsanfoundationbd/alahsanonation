/* Al Ahsan Namaz Portal service worker: Web Push + notification clicks. Scope: /namaz */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  const title = data.title || "Al Ahsan Namaz Portal";
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || "",
    icon: "/namaz-icon-192.png",
    badge: "/namaz-icon-192.png",
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    data: { url: data.url || "/namaz" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/namaz", self.location.origin).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if (c.url.startsWith(self.location.origin + "/namaz") && "focus" in c) { c.navigate(url); return c.focus(); }
    }
    return self.clients.openWindow(url);
  })());
});

// When the browser rotates the subscription, the portal re-subscribes on next visit.
self.addEventListener("pushsubscriptionchange", () => {});
