/* Paramount Place Hotel & Suites — Staff Reservation Push Service Worker */

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'New Room Reservation — Paramount Place',
    body: 'A guest has submitted a bank transfer. Tap to verify and accept.',
    url: '/room-staff',
    tag: 'paramount-reservation-alert',
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    }
  } catch {
    if (event.data) {
      data.body = event.data.text() || data.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/logo.jpg',
      badge: '/logo.jpg',
      tag: data.tag || 'paramount-reservation-alert',
      renotify: true,
      requireInteraction: true,
      silent: false,
      vibrate: [400, 150, 400, 150, 400, 150, 400],
      data: { url: data.url || '/room-staff' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/room-staff';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes('/room-staff') && 'focus' in client) {
          return client.focus();
        }
      }
      for (const client of clientList) {
        if ('navigate' in client && 'focus' in client) {
          return client.navigate(targetUrl).then(() => client.focus());
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
