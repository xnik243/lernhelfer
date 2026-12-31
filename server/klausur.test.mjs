// node --test server/klausur.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fremdeZahlen, klausurFolien, klausurLesen, klausurLoesen, klausurWieDiese, klausurZuordnen } from './klausur.mjs';
import { PROBE, THEMEN, probeAntwort, probeText } from './klausur.probe.mjs';

const c = (...antworten) => { const fragen = []; return { fach: 'Statistik', studium: 'Studium', heute: '2026-12-31', t: {}, fragen, frage: async m => { fragen.push(m); const a = antworten.length ? antworten.shift() : probeAntwort(m[0].content); return typeof a === 'string' ? a : JSON.stringify(a); } }; };

test('Zerlegen: jede Aufgabe mit Punkten, Vorspann bei allen Teilen, Kennung bleibt gleich', async () => {
  for (const k of PROBE) {
    const d = { datei: k.datei, text: probeText(k) }, r = await klausurLesen(c(), d);
    assert.deepEqual(r.aufgaben.map(a => a.nr), k.aufgaben.map(a => a.nr)); assert.equal(r.punkte, 40, k.name); assert.equal(r.ab, 20); assert.equal(r.wann, k.wann); assert.equal(r.fehlt, undefined);
    assert.ok(r.aufgaben.every(a => !a.pruefen), 'alle Zahlen stehen in der Datei');
    for (const a of r.aufgaben.filter(a => a.nr.endsWith('b'))) assert.match(a.vorspann, /Sensitivität/);
    assert.deepEqual((await klausurLesen(c(), d)).aufgaben.map(a => a.id), r.aufgaben.map(a => a.id)); assert.equal(new Set(r.aufgaben.map(a => a.id)).size, r.aufgaben.length);
  }
});
test('Zerlegen: Erfundenes fliegt raus, fremde Zahlen fallen auf, Vergessenes wird nachgefragt', async () => {
  const text = 'Prüfung, 20 Punkte\nAufgabe 1: Berechnen Sie den Gewinn bei einer Menge von 1 000 Stück.\nAufgabe 2: Nennen Sie zwei Arten von Kosten.\nAufgabe 3: Was sind Fixkosten?', eins = { nr: '1', text: 'Berechnen Sie den Gewinn bei einer Menge von 1.000 Stück.', beleg: 'Berechnen Sie den Gewinn bei einer Menge', art: 'rechnung', punkte: 10 };
  const k = c({ name: 'Test', wann: '2026-13', punkte: 20, ab: 12, aufgaben: [eins, { nr: '2', text: 'Nennen Sie 7 Arten von Kosten.', beleg: 'Nennen Sie zwei Arten von Kosten', art: 'offen' }, { nr: '9', text: 'Beweisen Sie den Satz von Pythagoras.', beleg: 'Beweisen Sie den Satz', art: 'offen' }] }, { aufgaben: [{ nr: '3', text: 'Was sind Fixkosten?', beleg: 'Was sind Fixkosten', art: 'offen' }] });
  const r = await klausurLesen(k, { datei: 'x.pdf', text });
  assert.deepEqual(r.aufgaben.map(a => [a.nr, a.punkte, !!a.geschaetzt, !!a.pruefen]), [['1', 10, false, false], ['2', 5, true, true], ['3', 5, true, false]]);
  assert.match(k.fragen[1].at(-1).content, /nicht in deiner Liste: 3\./); assert.equal(r.wann, null); assert.equal(r.ab, null, 'die 12 steht nirgends');
  await assert.rejects(klausurLesen(c({ aufgaben: [] }, { aufgaben: [] }), { datei: 'x.pdf', text }), /keine Aufgabe/);
  assert.deepEqual(fremdeZahlen('1.800 und 2,5 bei x^{-1}, 17', '1 800 kosten 2,5'), ['17']);
});
test('Zuordnen: gleiche Muster, gleiches Thema; mit Liste ihre Schlüssel, sonst eigene Namen', async () => {
  const alle = PROBE.flatMap(k => k.aufgaben.map(a => ({ ...a, id: k.name + a.nr, wo: k.name })));
  const frei = await klausurZuordnen(c(), alle, []); assert.deepEqual(frei.themen.map(t => t.name).sort(), [...THEMEN].sort()); assert.deepEqual(frei.zu.get('Juli 20251a'), ['frei|Satz von Bayes']);
  const mit = await klausurZuordnen(c(), alle, [{ key: 'VO1.pdf|Satz von Bayes', titel: 'Satz von Bayes und totale Wahrscheinlichkeit' }]); assert.deepEqual(mit.zu.get('Juli 20251a'), ['VO1.pdf|Satz von Bayes']); assert.deepEqual(mit.zu.get('Juli 20252'), ['frei|Normalverteilung']);
});
test('Lösen: einig heißt zweimal, uneinig heißt unsicher, die Lösung aus der Klausur geht vor', async () => {
  const l = PROBE[0].aufgaben.map(({ schritte, ergebnis, zahl, richtig, falle, ...a }) => a), r = await klausurLoesen(c(), l);
  assert.deepEqual(r.map(a => a.sicher), ['zweimal', 'einmal', 'zweimal', 'zweimal', 'zweimal', 'zweimal', 'zweimal']); assert.deepEqual(r[5].richtig, [1]); assert.ok(r.every(a => a.schritte.every(s => s.falsch.length === 2)));
  const wahl = { id: 'w', nr: '1', text: 'Was gilt?', punkte: 1, art: 'auswahl', optionen: ['eins', 'zwei'] }, weg = [{ tun: 'Tun', weg: 'Weg', warum: '', falsch: ['A', 'Tun', 'B', 'C'] }];
  const eins = n => ({ aufgaben: [{ n: 1, schritte: weg, richtig: [n] }] }), zwei = n => ({ aufgaben: [{ n: 1, richtig: [n] }] });
  const [un] = await klausurLoesen(c(eins(1), zwei(2)), [wahl]); assert.equal(un.sicher, 'unsicher'); assert.deepEqual(un.schritte[0].falsch, ['A', 'B']);
  const k = c(eins(2)), [amtlich] = await klausurLoesen(k, [{ ...wahl, richtig: [1] }]); assert.equal(amtlich.sicher, 'klausur'); assert.equal(k.fragen.length, 1); assert.match(k.fragen[0][0].content, /Laut Prüfung richtig: 2/);
  assert.equal((await klausurLoesen(c(eins(1)), [{ ...wahl, richtig: [1] }]))[0].sicher, 'unsicher', 'der Weg führt woandershin als die Lösung der Klausur');
  const rechnung = { id: 'r', nr: '1', text: 'Rechnen Sie.', punkte: 1, art: 'rechnung' }, z = (a, b) => klausurLoesen(c({ aufgaben: [{ n: 1, schritte: weg, zahl: a }] }, { aufgaben: [{ n: 1, zahl: b }] }), [rechnung]).then(l => l[0].sicher);
  assert.deepEqual(await Promise.all([z(0.05, 5), z(100, 100.4), z(100, 120), z(null, 3), z(7, null)]), ['zweimal', 'zweimal', 'unsicher', 'einmal', 'unsicher']);
  assert.deepEqual(await klausurLoesen(c({ aufgaben: [{ n: 1, geht: false }] }, { aufgaben: [] }), [rechnung]), [{ ...rechnung, sicher: 'unsicher', geht: false }]);
});
test('Noch so eine: neue Aufgabe, gleiches Muster, gleich gelöst', async () => {
  const [a] = await klausurLoesen(c(), [{ ...PROBE[0].aufgaben[4], id: 'n', themen: ['t'] }]), neu = await klausurWieDiese(c(), a);
  assert.notEqual(neu.text, a.text); assert.notEqual(neu.id, a.id); assert.deepEqual([neu.wie, neu.themen, neu.sicher], ['n', ['t'], 'zweimal']);
  await assert.rejects(klausurWieDiese(c({ text: a.text }), a), /nichts geworden/);
});
test('Folien: nur die Seiten zu den Themen der Aufgaben', () => {
  const x = { dateien: { 'VO/1.pdf': { themen: [{ titel: 'Bayes', teile: [2] }, { titel: 'Rest', teile: [3] }] } } }, d = [{ datei: 'VO/1.pdf', text: '[Seite 1]\nTitel\n[Seite 2]\nSatz von Bayes\n[Seite 3]\nAnderes' }];
  assert.equal(klausurFolien([{ themen: ['VO/1.pdf|Bayes'] }], x, d), 'Bayes\nSatz von Bayes'); assert.equal(klausurFolien([{ themen: ['frei|Bayes'] }], x, d), '');
});
