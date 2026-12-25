// Lernhelfer ohne Netz lesen (Hörsaal, Zug): immer zuerst das Netz, nur ohne Verbindung die letzte Antwort aus dem Gerät.
// 502 und 504 schickt der Proxy davor, während der Server neu startet: auch das ist „keine Verbindung“. 503 ist die eigene Wartungsseite und geht durch.
// Mit X-Frisch (beta/bote.html) immer nur das Netz.
// Nur GET und nur App-Dateien und Daten (Ausgaben, Konto); Anmelden, Speichern und KI gehen nie hierüber.
// Abmelden und Anmelden leeren den Speicher (neuLaden in index.html), damit nichts vom vorigen Konto bleibt.
// ponytail: der Speicher wächst mit jeder gelesenen Datei; bei Platzmangel räumt der Browser selbst, sonst Größe deckeln
const SPEICHER = 'lernhelfer';
const APP = /(\/app|\/index\.html|\/skizze\.css|\/icon-180\.png|\/manifest\.webmanifest|\/beta\/fach\.mjs|\/(lib|fonts)\/[\w.-]+)$/;
const DATEN = /\/api\/(gh\/|ich$|tarife$)/;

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
    if (a.status === 502 || a.status === 504) return gemerkt(a);
    // „gibt es nicht“ (404) gehört auch dazu: Ohne Netz ist ein fehlender Kalender sonst ein Ladefehler
    if ((a.ok || a.status === 404 && DATEN.test(u.pathname)) && a.type !== 'opaque') { const kopie = a.clone(); e.waitUntil(caches.open(SPEICHER).then(c => c.put(schluessel, kopie))); }
    return a;
  }, () => gemerkt(Response.error())));
});
