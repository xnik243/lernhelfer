// Lernhelfer ohne Netz lesen (Hörsaal, Zug): immer zuerst das Netz, nur ohne Verbindung die letzte Antwort aus dem Gerät.
// 502 und 504 schickt der Proxy davor, während der Server neu startet: Lesen geht dann auch aus dem Gerät. 503 ist die eigene Wartungsseite und geht durch.
// JSON aus dem Konto kommt dabei nie aus dem Gerät: Die App schreibt es gleich danach zurück, und das Gemerkte kennt die letzte Änderung nicht.
// Ausgenommen, was die Fächer zum Lesen brauchen: Kurse und Abgleich schreibt die App nie, das Profil nur mit der sha aus derselben Antwort.
// Mit X-Frisch (beta/bote.html) immer nur das Netz.
// Hängt das Netz (voller Hörsaal), kommt nach WARTEN bzw. WARTEN_DATEN, was im Gerät liegt. Das Netz läuft weiter und frischt den Speicher auf.
// Nur GET und nur App-Dateien und Daten (Ausgaben, Konto); Anmelden, Speichern und KI gehen nie hierüber.
// Abmelden und Anmelden leeren den Speicher (neuLaden in index.html), damit nichts vom vorigen Konto bleibt.
// ponytail: der Speicher wächst mit jeder gelesenen Datei; bei Platzmangel räumt der Browser selbst, sonst Größe deckeln
const SPEICHER = 'lernhelfer';
const APP = /(\/app|\/index\.html|\/skizze\.css|\/icon-180\.png|\/manifest\.webmanifest|\/beta\/fach\.mjs|\/beta\/spaeter\/[\w-]+\.js|\/(lib|fonts)\/[\w.-]+)$/;
const WARTEN = 3000, WARTEN_DATEN = 8000;  // Millisekunden: die App selbst und wer angemeldet ist, dann Ausgaben und Fächer
let HAENGT = 0;  // wann zuletzt vergeblich gewartet wurde und seither keine Antwort kam: Dann wartet die nächste Anfrage nur noch ein Zehntel, sonst summiert es sich
const DATEN = /\/api\/(gh\/|(ich|tarife|mein-tag|ausgaben-vorschau|original\/liste)$)/, GESCHRIEBEN = /\/contents\/(?!(profil|kurse|abgleich)\.json$).*\.json$/;

// Eine neue Fassung der Beta ersetzt die gemerkte erst mit allen Teilen (beta/spaeter), die schon da waren: Sonst fehlen sie ohne Netz. Die vorige bleibt für offene Seiten
async function seiteMerken(c, r, neu) {
  const stand = a => a?.headers.get('etag')?.match(/-(\w+)/)?.[1], v = stand(neu), alt = stand(await c.match(r, { ignoreVary: true }));
  if (v && alt && v !== alt) for (const k of await c.keys()) {
    const p = new URL(k.url), w = p.searchParams.get('v');
    if (!p.pathname.includes('/beta/spaeter/') || w === v) continue;
    if (w !== alt) { await c.delete(k); continue; }
    p.searchParams.set('v', v);
    const teil = await fetch(p);  // scheitert das Netz, bleibt die alte Seite gemerkt; 404: den Teil gibt es nicht mehr
    if (teil.ok) await c.put(p, teil); else if (teil.status !== 404) return;
  }
  await c.put(r, neu);
}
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
  const lager = caches.open(SPEICHER);  // gleich, nicht erst mit der Antwort: Wer sich inzwischen abmeldet, bekäme sonst sein Konto zurück ins Gerät
  let offen = true;
  const netz = fetch(r).then(a => {
    HAENGT = 0; offen = false;
    if ((a.status === 502 || a.status === 504) && !GESCHRIEBEN.test(u.pathname) || a.status === 404 && u.searchParams.has('v')) return gemerkt(a);  // ?v=: ein Teil der vorigen Fassung, für eine Seite, die noch offen ist
    // Sitzung abgelaufen: Auch dann darf vom Konto nichts bleiben. Ein Gast hat keins gemerkt, seine Seite bleibt offline da
    if (a.status === 401) e.waitUntil(caches.open(SPEICHER).then(c => c.delete(new URL('api/ich', self.registration.scope), { ignoreVary: true })).then(da => da && caches.delete(SPEICHER)));
    // „gibt es nicht“ (404) gehört auch dazu: Ohne Netz ist ein fehlender Kalender sonst ein Ladefehler
    if ((a.ok || a.status === 404 && DATEN.test(u.pathname)) && a.type !== 'opaque') { const kopie = a.clone(); e.waitUntil(lager.then(c => u.pathname.endsWith('/app') ? seiteMerken(c, r, kopie) : c.put(schluessel, kopie))); }
    return a;
  }, () => { offen = false; return gemerkt(Response.error()); });
  e.waitUntil(netz.catch(() => {}));
  // Was die App zurückschreibt (GESCHRIEBEN), kommt auch dann nicht aus dem Gerät: Es scheitert wie ohne Netz, und die App liest weiter
  const zaeh = new Promise(ok => setTimeout(() => {
    if (!offen) return;
    HAENGT = Date.now();
    GESCHRIEBEN.test(u.pathname) ? ok(Response.error()) : caches.match(schluessel, { ignoreVary: true }).then(a => a && ok(a));
  }, (/\/api\/gh\//.test(u.pathname) ? WARTEN_DATEN : WARTEN) / (Date.now() - HAENGT < 30e3 && !GESCHRIEBEN.test(u.pathname) ? 10 : 1)));
  e.respondWith(Promise.race([netz, zaeh]));
});
