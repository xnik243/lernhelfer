// Beta: Erinnerung an die Lern-Serie. Der Server schickt einen leeren Push; den Text holt der Service Worker frisch,
// so steht drin, was heute wirklich dran ist (und ob die Serie in Gefahr ist).
self.addEventListener('push', e => e.waitUntil(fetch('/api/lerntag/erinnerung', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null)
  .then(t => self.registration.showNotification(t?.titel || 'Deine Minuten für heute', { body: t?.text || 'Deine Serie wartet.', icon: '/icon-180.png', tag: 'lerntag' }))));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(fenster => fenster[0] ? fenster[0].focus() : clients.openWindow('/app#/')));
});
