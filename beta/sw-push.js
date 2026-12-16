// Beta: Erinnerung an die Lern-Serie. Der Server schickt einen leeren Push; den Text holt der Service Worker frisch,
// Die Vorschau enthält weder den Lernstand noch Fach oder Aufgabentitel.
self.addEventListener('push', e => e.waitUntil(fetch('/api/lerntag/erinnerung', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null)
  .then(t => self.registration.showNotification(t?.titel || 'Lernhelfer', { body: t?.text || 'Deine nächste Lernrunde wartet auf dich.', icon: '/icon-180.png', tag: 'lerntag' }))));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(fenster => fenster[0] ? fenster[0].focus() : clients.openWindow('/app#/')));
});
