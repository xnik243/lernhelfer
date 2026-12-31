// node --test beta/klausur.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { eigene, erkennen, gleiche, kann, klausuren, mischen, muster, naechste, reicht, stand, werten } from './klausur.mjs';

const a = (id, punkte, themen, mehr = {}) => ({ id, nr: id, text: `Aufgabe ${id}`, punkte, art: 'rechnung', themen, schritte: [{}, {}, {}, {}], ...mehr });
const K = { themen: ['Rente', 'Steuern', 'Zins', 'Preis'].map(name => ({ key: name, name })), klausuren: {
  'alt.pdf': { name: 'Juli 2025', wann: '2025-07', punkte: 20, ab: 10, aufgaben: [a('a1', 8, ['Rente'], { text: 'Eine Person spart jedes Jahr 200 Euro zu 3 Prozent. Berechnen Sie den Endwert nach 5 Jahren.' }), a('a2', 6, ['Zins']), a('a3', 6, ['Steuern'])] },
  'neu.pdf': { name: 'Februar 2026', wann: '2026-02', punkte: 20, ab: null, aufgaben: [a('b1', 10, ['Rente', 'Zins'], { text: 'Eine Person spart jedes Jahr 450 Euro zu 4 Prozent. Berechnen Sie den Endwert nach 12 Jahren.' }), a('b2', 4, ['Steuern']), a('b3', 6, ['Preis'], { art: 'auswahl', richtig: [0] })] } } };
const w = (da = [], mehr) => ({ verstanden: t => da.includes(t), minuten: () => 5, grenze: null, ...mehr });

test('Stand: verstandene Themen zählen, eine falsche Antwort geht vor', () => {
  const [neu, alt] = klausuren(K);
  assert.deepEqual([neu.name, alt.name], ['Februar 2026', 'Juli 2025'], 'neueste zuerst');
  assert.deepEqual(stand(alt, {}, w(['Rente'])), { je: [true, false, false], punkte: 8, ab: 10, fehlt: 2, bestanden: false });
  assert.equal(stand(neu, {}, w(['Rente'])).punkte, 0, 'zwei Themen: erst wenn beide sitzen');
  assert.equal(stand(neu, {}, w(['Rente', 'Zins'])).bestanden, true, 'ohne Angabe die Hälfte');
  assert.equal(stand(neu, { grenze: 60 }, w(['Rente', 'Zins'])).bestanden, false, 'eigene Grenze');
  assert.equal(stand(neu, {}, w(['Rente', 'Zins'], { grenze: 60 })).bestanden, false, 'Grenze laut Syllabus');
  const A = werten({}, alt.aufgaben[0], false, true, '2026-12-31T10:00');
  assert.equal(kann(alt.aufgaben[0], A, w(['Rente'])), false, 'zuletzt falsch');
  assert.equal(stand(neu, A, w(['Rente', 'Zins'])).punkte, 0, 'und das Thema zählt auch anderswo nicht mehr');
});
test('Stufen: erst der letzte Schritt, dann die Hälfte, dann alles; ab der zweiten sitzt das Thema', () => {
  const [, alt] = klausuren(K), x = alt.aufgaben[0], A = {};
  assert.equal(eigene(x, A), 1);
  werten(A, x, true, false, '1'); assert.equal(eigene(x, A), 2); assert.equal(kann(x, A, w()), false, 'nur der letzte Schritt reicht nicht');
  werten(A, x, true, false, '2'); assert.equal(eigene(x, A), 4); assert.equal(kann(x, A, w()), true);
  werten(A, x, false, true, '3'); assert.equal(eigene(x, A), 2); assert.equal(kann(x, A, w()), false);
  werten(A, x, true, true, '4'); assert.equal(kann(x, A, w()), true);
});
test('Was reicht: genug für jede Klausur und nichts Überflüssiges', () => {
  const r = reicht(K, {}, w());
  assert.equal(r.ganz, true); assert.equal(r.offen, 2);
  for (const k of klausuren(K)) assert.equal(stand(k, {}, w(r.themen)).bestanden, true, k.name);
  for (const t of r.themen) assert.ok(klausuren(K).some(k => !stand(k, {}, w(r.themen.filter(x => x !== t))).bestanden), `${t} braucht es`);
  assert.deepEqual(reicht(K, {}, w(['Rente', 'Zins'])), { themen: [], ganz: true, offen: 0 }, 'schon bestanden');
  const ohne = structuredClone(K); for (const x of ohne.klausuren['neu.pdf'].aufgaben) x.themen = [];
  assert.equal(reicht(ohne, {}, w()).ganz, false, 'Aufgaben ohne Thema: ehrlich sagen, dass es nicht für alle reicht');
});
test('Gleiche Aufgabe mit anderen Zahlen, und was sich daraus sagen lässt', () => {
  const g = gleiche(K);
  assert.deepEqual(g.get('a1').map(x => x.id), ['b1']); assert.equal(g.has('a2'), false);
  const m = muster(K), rente = m.zeilen.find(z => z.key === 'Rente'), preis = m.zeilen.find(z => z.key === 'Preis');
  assert.deepEqual(m.klausuren.map(k => k.name), ['Juli 2025', 'Februar 2026']);
  assert.deepEqual([rente.je, rente.in], [[8, 10], 2]);
  assert.deepEqual(rente.saetze, ['Kam in jeder der 2 Klausuren dran.', 'Zwischen 8 und 10 Punkte.', 'Immer als Rechnung.', 'Eine Aufgabe kam 2-mal fast wortgleich.']);
  assert.deepEqual(preis.saetze, ['Kam in einer von 2 Klausuren dran, Februar 2026.']);
});
test('Die nächsten Aufgaben: was reicht zuerst, keine zweimal, nichts Unsicheres', () => {
  const l = naechste(K, {}, w()), erste = reicht(K, {}, w()).themen[0];
  assert.ok(l[0].themen.includes(erste)); assert.ok(!(l.some(x => x.id === 'a1') && l.some(x => x.id === 'b1')));
  const un = structuredClone(K); un.klausuren['neu.pdf'].aufgaben[2].sicher = 'unsicher';
  assert.deepEqual(naechste(un, {}, w(), 3, 'Preis'), []);
  assert.deepEqual(naechste(K, {}, w(), 3, 'Preis').map(x => x.id), ['b3']);
  const alles = naechste(K, {}, w(['Rente', 'Steuern', 'Zins', 'Preis']));
  assert.equal(alles.length, 3, 'sitzt alles, geht es zum Wiederholen weiter');
});
test('Worum geht es: das richtige Thema und zwei andere', () => {
  const x = naechste(K, {}, w(), 1, 'Preis')[0];
  for (let i = 0; i < 20; i++) { const l = erkennen(x, K); assert.equal(l.length, 3); assert.equal(new Set(l.map(t => t.key)).size, 3); assert.ok(l.some(t => t.key === 'Preis')); }
  assert.equal(erkennen(x, { themen: K.themen.slice(2) }), null);
});
test('Zwei Geräte: die spätere Antwort gilt', () => {
  const l = { VWL: { a: { x: { ok: true, am: '2' } }, t: {} } };
  mischen(l, { VWL: { grenze: 60, a: { x: { ok: false, am: '1' }, y: { ok: true, am: '1' } }, t: { T: { s: 1, am: '1' } } }, BWL: { a: {} } });
  assert.deepEqual(l, { VWL: { grenze: 60, a: { x: { ok: true, am: '2' }, y: { ok: true, am: '1' } }, t: { T: { s: 1, am: '1' } } }, BWL: { a: {} } });
});
