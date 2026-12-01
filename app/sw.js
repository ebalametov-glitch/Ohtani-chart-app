/* Only for notifications; nothing is cached. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  let message = {};
  try { message = event.data.json(); } catch (e) { /* still show something: iPhone requires it */ }
  event.waitUntil(self.registration.showNotification(message.title || 'Goal Chart', { body: message.body || '', data: { id: message.id } }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const id = event.notification.data?.id;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async open => {
    if (!open.length) return self.clients.openWindow(id ? './#r=' + encodeURIComponent(id) : './');
    if (id) open[0].postMessage({ remind: id });
    return open[0].focus();
  }));
});
