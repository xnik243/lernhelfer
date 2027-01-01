// node --test beta/klausur.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { eigene, erkennen, gleiche, kann, klausuren, laeuft, loesbar, mischen, muster, naechste, reicht, stand, umziehen, werten, zahlPasst, grenzeAus } from './klausur.mjs';

const a = (id, punkte, themen, mehr = {}) => ({ id, nr: id, text: `Aufgabe ${id}`, punkte, art: 'rechnung', themen, schritte: [{}, {}, {}, {}], ...mehr });
const K = { themen: ['Rente', 'Steuern', 'Zins', 'Preis'].map(name => ({ key: name, name })), klausuren: {
  'alt.pdf': { name: 'Juli 2025', wann: '2025-07', punkte: 20, ab: 10, aufgaben: [a('a1', 8, ['Rente'], { text: 'Eine Person spart jedes Jahr 200 Euro zu 3 Prozent. Berechnen Sie den Endwert nach 5 Jahren.' }), a('a2', 6, ['Zins']), a('a3', 6, ['Steuern'])] },
  'neu.pdf': { name: 'Februar 2026', wann: '2026-02', punkte: 20, ab: null, aufgaben: [a('b1', 10, ['Rente', 'Zins'], { text: 'Eine Person spart jedes Jahr 450 Euro zu 4 Prozent. Berechnen Sie den Endwert nach 12 Jahren.' }), a('b2', 4, ['Steuern']), a('b3', 6, ['Preis'], { art: 'auswahl', richtig: [0] })] } } };
const w = (da = [], mehr) => ({ verstanden: t => da.includes(t), minuten: () => 5, grenze: null, ...mehr });

test('Stand: verstandene Themen zählen, eine falsche Antwort geht vor', () => {
  const [neu, alt] = klausuren(K);
  assert.deepEqual([neu.name, alt.name], ['Februar 2026', 'Juli 2025'], 'neueste zuerst');
  assert.deepEqual(stand(alt, {}, w(['Rente'])), { je: [true, false, false], strich: [2, 0, 0], punkte: 8, ab: 10, fehlt: 2, bestanden: false });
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
  werten(A, x, true, false, '1'); assert.equal(stand(alt, A, w()).strich[0], 1, 'aber man sieht es schon'); assert.equal(eigene(x, A), 2); assert.equal(kann(x, A, w()), false, 'nur der letzte Schritt reicht nicht');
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
  assert.deepEqual([rente.je, rente.in], [[8, 10], 2]); assert.deepEqual(rente.aufgaben.map(a => a.k.name), ['Juli 2025', 'Februar 2026']);
  assert.deepEqual(rente.saetze, ['Kam in jeder der 2 Klausuren dran.', 'Zwischen 8 und 10 Punkte.', 'Immer als Rechnung.', 'Eine Aufgabe kam 2-mal fast wortgleich.']);
  assert.deepEqual(preis.saetze, ['Kam in einer von 2 Klausuren dran, Februar 2026.']);
  const weg = muster({ ...K, themen: [...K.themen, { key: 'Weg', name: 'Weg' }] }).zeilen; assert.equal(weg.length, 4, 'ein Thema ohne Aufgabe, etwa nach dem Entfernen einer Klausur, stört nicht');
});
test('Die nächsten Aufgaben: was reicht zuerst, keine zweimal, nichts Unsicheres', () => {
  const l = naechste(K, {}, w()), erste = reicht(K, {}, w()).themen[0];
  assert.ok(l[0].themen.includes(erste)); assert.ok(!(l.some(x => x.id === 'a1') && l.some(x => x.id === 'b1')));
  const un = structuredClone(K); un.klausuren['neu.pdf'].aufgaben[2].sicher = 'unsicher';
  assert.deepEqual(naechste(un, {}, w(), 3, 'Preis'), []);
  assert.deepEqual([loesbar(a('x', 1, [], { art: 'auswahl', richtig: [0] })), loesbar(a('x', 1, [], { art: 'auswahl', richtig: [0], schritte: undefined })), loesbar(a('x', 1, [], { art: 'auswahl' }))], [true, false, false], 'steht nur die Lösung in der Datei, fehlt noch der Weg');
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
test('Ein Thema heißt nach neuen Folien anders: Was man kann, zieht mit', () => {
  const bogen = je => ({ klausuren: { x: { name: 'x', aufgaben: Object.entries(je).map(([id, themen]) => ({ id, themen, punkte: 10 })) } } }), kann = { s: 2, ok: true, am: '2' }, nicht = { s: 0, ok: false, am: '1' };
  const nach = (vorher, t, nachher) => umziehen(bogen(nachher), umziehen(bogen(vorher), { t })).t;
  assert.deepEqual(nach({ 1: ['a'], 2: ['a'] }, { a: kann }, { 1: ['A'], 2: ['A'] }).A, kann); assert.deepEqual(nach({ 1: ['a'], 2: ['a'] }, { a: kann }, { 1: ['a'], 2: ['A'] }).A, kann, 'nur eine zieht um');
  for (const t of [{ a: kann, b: nicht }, { b: kann, a: nicht }]) assert.deepEqual(nach({ 1: ['a'], 2: ['b'] }, t, { 1: ['A'], 2: ['A'] }).A, nicht, 'aus zweien eins: das schwächere, egal in welcher Reihenfolge');
  assert.deepEqual(nach({ 1: ['a', 'b'] }, { a: kann }, { 1: ['A'] }).A, { ...kann, s: 1 }, 'b war nie geübt'); const teil = nach({ 1: ['a'] }, { a: kann }, { 1: ['A', 'B'] }); assert.deepEqual([teil.A, teil.B], [kann, kann]);
  assert.deepEqual(nach({ 1: ['a', 'b'], 2: ['b'] }, { b: kann }, { 1: ['a', 'b'], 2: ['b'] }), { b: kann }, 'ohne neue Ordnung ändert sich nichts'); assert.deepEqual(nach({ 1: ['a'], 2: ['b'] }, { a: kann }, { 1: ['b'], 2: ['b'] }), { a: kann }, 'ein vorhandenes Thema erbt nichts');
  // Danach am alten Thema geübt: Das neue hat damit nichts mehr zu tun. Heißt es wieder wie früher, gilt der neuere Stand
  const N = bogen({ 1: ['a'], 2: ['A'] }), A = umziehen(N, umziehen(bogen({ 1: ['a'], 2: ['a'] }), {})); A.t.a = kann; assert.equal(umziehen(N, JSON.parse(JSON.stringify(A))).t.A, undefined);
  assert.deepEqual(umziehen(bogen({ 1: ['a'] }), { t: { a: nicht, b: { ...kann, am: '3' } }, von: { b: ['1'] } }).t.a, { ...kann, am: '3' });
});
test('Läuft die Abgabe noch? Nach der Frist ist es eine alte Klausur wie jede andere', () => {
  assert.deepEqual([laeuft({ laeuft: '2027-01-15' }, '2027-01-15'), laeuft({ laeuft: '2027-01-15' }, '2027-01-16'), laeuft({}, '2027-01-16')], [true, false, false]);
});
test('Ein eingetipptes Ergebnis: Schreibweisen gelten, knapp daneben nicht', () => {
  for (const [s, soll] of [['16,24', 16.24], ['16,2', 16.24], ['0,1624', 16.24], ['16.24 %', 16.24], ['x = −1,5', -1.5], ['1.234,56 €', 1234.56], ['1 234,56', 1234.56], ['1.234', 1234], ['1.234', 1.234], ['1/4', 0.25], ['2,3', 2.28], ['0', 0], ['6.', 6]]) assert.equal(zahlPasst(s, soll), true, `${s} für ${soll}`);
  for (const [s, soll] of [['0,03', 0.02], ['1100', 1104.08], ['1,5', -1.5], ['0', 0.0123], ['7', 6], ['1/3', 0.25], ['500', 5], ['0,05', 500], ['12', 1200]]) assert.equal(zahlPasst(s, soll), false, `${s} für ${soll}`);
  assert.equal(zahlPasst('keine Ahnung', 3), null);
});
test('Ab wann bestanden: nur eine eindeutige Angabe aus dem Syllabus', () => {
  const r = (...t) => grenzeAus(t.map(text => ({ was: 'Bewertung', text })));
  assert.equal(r('Positiv ab 60 % der Punkte', 'Multiple Choice, 20 Fragen'), 60);
  assert.equal(r('Für ein Genügend braucht es 50 %, für ein Gut 75 %'), null); assert.equal(r('Die Klausur zählt 70 %'), null); assert.equal(grenzeAus(undefined), null);
});
