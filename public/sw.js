/* Paramount Place Hotel & Suites — Staff & Admin Push Service Worker */

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'Paramount Place Alert',
    body: 'You have a new update waiting in your Paramount Place portal.',
    url: '/room-staff',
    tag: 'paramount-portal-alert',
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
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || 'paramount-portal-alert',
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
  const targetPrefix = targetUrl.startsWith('/admin')
    ? '/admin'
    : targetUrl.startsWith('/room-staff')
    ? '/room-staff'
    : targetUrl;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(targetPrefix) && 'focus' in client) {
          if ('navigate' in client && !client.url.endsWith(targetUrl)) {
            return client.navigate(targetUrl).then(() => client.focus());
          }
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
