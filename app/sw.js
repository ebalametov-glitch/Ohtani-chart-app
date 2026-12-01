/* Only for notifications; nothing is cached. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  let message = {};
  try { message = event.data.json(); } catch (e) { /* still show something: iPhone requires it */ }
  event.waitUntil(self.registration.showNotification(message.title || 'Goal Chart', { body: message.body || '' }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(open => (open.length ? open[0].focus() : self.clients.openWindow('./'))));
});
