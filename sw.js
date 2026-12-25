// Lernhelfer ohne Netz lesen (Hörsaal, Zug): immer zuerst das Netz, nur ohne Verbindung die letzte Antwort aus dem Gerät.
// 502 und 504 schickt der Proxy davor, während der Server neu startet: Lesen geht dann auch aus dem Gerät. 503 ist die eigene Wartungsseite und geht durch.
// JSON aus dem Konto kommt dabei nie aus dem Gerät: Die App schreibt es gleich danach zurück, und das Gemerkte kennt die letzte Änderung nicht.
// Ausgenommen, was die Fächer zum Lesen brauchen: Kurse und Abgleich schreibt die App nie, das Profil nur mit der sha aus derselben Antwort.
// Mit X-Frisch (beta/bote.html) immer nur das Netz.
// Nur GET und nur App-Dateien und Daten (Ausgaben, Konto); Anmelden, Speichern und KI gehen nie hierüber.
// Abmelden und Anmelden leeren den Speicher (neuLaden in index.html), damit nichts vom vorigen Konto bleibt.
// ponytail: der Speicher wächst mit jeder gelesenen Datei; bei Platzmangel räumt der Browser selbst, sonst Größe deckeln
const SPEICHER = 'lernhelfer';
const APP = /(\/app|\/index\.html|\/skizze\.css|\/icon-180\.png|\/manifest\.webmanifest|\/beta\/fach\.mjs|\/(lib|fonts)\/[\w.-]+)$/;
const DATEN = /\/api\/(gh\/|ich$|tarife$)/, GESCHRIEBEN = /\/contents\/(?!(profil|kurse|abgleich)\.json$).*\.json$/;

self.addEventListener('install', e => {
  self.skipWaiting();
  // gleich mitnehmen: Beim ersten Besuch nach einer neuen Fassung läuft die Seite noch unter der alten, die diese Datei nicht kennt
  e.waitUntil(caches.open(SPEICHER).then(c => c.add('beta/fach.mjs')).catch(() => {}));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  const eigen = u.origin === location.origin && (u.pathname === new URL(self.registration.scope).pathname || APP.test(u.pathname) || DATEN.test(u.pathname));
  if (r.method !== 'GET' || r.headers.has('X-Frisch') || !eigen && !(u.origin === 'https://api.github.com' && u.pathname.includes('/contents/'))) return;
  // gh() holt dieselbe Datei mal roh, mal als JSON (mit sha): getrennt merken
  const art = r.headers.get('Accept') || '', schluessel = art.includes('github') ? `${u.href}${u.search ? '&' : '?'}lh=${art.includes('raw') ? 'roh' : 'json'}` : r;
  const gemerkt = sonst => caches.match(schluessel, { ignoreVary: true }).then(a => a || sonst);
  e.respondWith(fetch(r).then(a => {
    if ((a.status === 502 || a.status === 504) && !GESCHRIEBEN.test(u.pathname)) return gemerkt(a);
    // Sitzung abgelaufen: Auch dann darf vom Konto nichts bleiben. Ein Gast hat keins gemerkt, seine Seite bleibt offline da
    if (a.status === 401) e.waitUntil(caches.open(SPEICHER).then(c => c.delete(new URL('api/ich', self.registration.scope), { ignoreVary: true })).then(da => da && caches.delete(SPEICHER)));
    // „gibt es nicht“ (404) gehört auch dazu: Ohne Netz ist ein fehlender Kalender sonst ein Ladefehler
    if ((a.ok || a.status === 404 && DATEN.test(u.pathname)) && a.type !== 'opaque') { const kopie = a.clone(); e.waitUntil(caches.open(SPEICHER).then(c => c.put(schluessel, kopie))); }
    return a;
  }, () => gemerkt(Response.error())));
});
