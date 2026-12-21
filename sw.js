// Push only. Leave page and data requests to the network.
function destination(value) {
  try {
    const url = new URL(value, self.location.origin);
    if (url.origin === self.location.origin && !url.username && !url.password) {
      if (url.pathname === "/library.html") return url.href;
      if (url.pathname === "/news.html") {
        url.hash = "news-feed";
        return url.href;
      }
    }
  } catch {}
  return new URL("/news.html#news-feed", self.location.origin).href;
}

async function updateBadge(count) {
  if (!Number.isSafeInteger(count) || count < 0) return;
  try {
    if (count) await navigator.setAppBadge?.(count);
    else await navigator.clearAppBadge?.();
  } catch { /* Badging is optional. Always show the notification. */ }
}

self.addEventListener("push", event => {
  let message;
  try { message = event.data?.json(); } catch {}
  const notification = self.registration.showNotification(message?.title || "RxFlow", {
    body: message?.body || "Open RxFlow to see updates.",
    icon: "/assets/rxflow-192.png?v=2",
    tag: message?.tag || "",
    data: { url: destination(message?.url) }
  });
  event.waitUntil(Promise.all([notification, updateBadge(message?.badge)]));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = destination(event.notification.data?.url);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // An installed app may resume its current page when asked to open a second window.
    // Reuse its window, but don't guess between multiple study sessions.
    const pages = windows.filter(client => client.frameType !== "nested");
    const existing = pages.find(client => client.url === target)
      ?? (pages.length === 1 ? pages[0] : null);
    if (existing) {
      try {
        const page = await existing.navigate(target);
        if (page) {
          // Navigation succeeded. A denied focus request shouldn't open a duplicate.
          try { await page.focus(); } catch {}
          return;
        }
      } catch {}
    }
    return self.clients.openWindow(target);
  })());
});
