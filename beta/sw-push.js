// Beta: Mitteilungen aufs Handy. Der Server schickt einen leeren Push; den Text holt der Service Worker frisch.
// Er nennt weder Fach noch Thema, denn er steht auch auf dem gesperrten Bildschirm. ziel: was ein Tipp öffnet.
self.addEventListener('push', e => e.waitUntil(fetch('/api/lerntag/erinnerung', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null)
  .then(t => self.registration.showNotification(t?.titel || 'Lernhelfer', { body: t?.text || 'Deine nächste Frage wartet auf dich.', icon: '/icon-180.png', tag: 'lerntag', renotify: true, data: t?.ziel }))));
self.addEventListener('notificationclick', e => {
  const ziel = new URL('/app' + (e.notification.data || '#/'), location.origin).href, neu = () => clients.openWindow(ziel);
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(([f]) => f ? f.focus().then(() => f.navigate(ziel)).catch(neu) : neu()));
});
