// Loaded by the Workbox-generated service worker; offline routing stays in Workbox.
self.addEventListener('push', (event) => {
  let body = 'Bạn có thông báo mới.';
  try {
    const data = event.data?.json();
    if (typeof data?.body === 'string') body = data.body.slice(0, 200);
  } catch {
    // A malformed payload still results in a visible notification.
  }
  event.waitUntil(
    self.registration.showNotification('Chupachi', {
      body,
      icon: '/notification-badge.png',
      badge: '/notification-badge.png',
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const existing = windows.find(
        (client) => new URL(client.url).origin === self.location.origin,
      );
      if (existing) return existing.focus();
      return self.clients.openWindow('/');
    })(),
  );
});
