// node --test server/klausur.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { klausurDran } from '../beta/klausur.mjs';
import { fremdeZahlen, klausurEinordnen, klausurFolien, klausurLesen, klausurLoesen, klausurWieDiese, klausurZuordnen } from './klausur.mjs';
import { PROBE, THEMEN, probeAntwort, probeText } from './klausur.probe.mjs';

const c = (...antworten) => { const fragen = []; return { fach: 'Statistik', studium: 'Studium', heute: '2026-12-31', t: {}, fragen, frage: async m => { fragen.push(m); const a = antworten.length ? antworten.shift() : probeAntwort(m[0].content); return typeof a === 'string' ? a : JSON.stringify(a); } }; };

test('Zerlegen: jede Aufgabe mit Punkten, Vorspann bei allen Teilen, Kennung bleibt gleich', async () => {
  for (const k of PROBE) {
    const d = { datei: k.datei, text: probeText(k) }, [r, mehr] = await klausurLesen(c(), d); assert.equal(mehr, undefined);
    assert.deepEqual(r.aufgaben.map(a => a.nr), k.aufgaben.map(a => a.nr)); assert.equal(r.punkte, 40, k.name); assert.equal(r.ab, 20); assert.equal(r.wann, k.wann); assert.equal(r.fehlt, undefined);
    assert.ok(r.aufgaben.every(a => !a.pruefen), 'alle Zahlen stehen in der Datei');
    for (const a of r.aufgaben.filter(a => a.nr.endsWith('b'))) assert.match(a.vorspann, /Sensitivität/);
    assert.deepEqual((await klausurLesen(c(), d))[0].aufgaben.map(a => a.id), r.aufgaben.map(a => a.id)); assert.equal(new Set(r.aufgaben.map(a => a.id)).size, r.aufgaben.length);
  }
});
test('Zerlegen: Erfundenes fliegt raus, fremde Zahlen fallen auf, Vergessenes wird nachgefragt', async () => {
  const text = 'Prüfung, 20 Punkte\nAufgabe 1: Berechnen Sie den Gewinn bei einer Menge von 1 000 Stück.\nAufgabe 2: Nennen Sie zwei Arten von Kosten.\nAufgabe 3: Was sind Fixkosten?', eins = { nr: '1', text: 'Berechnen Sie den Gewinn bei einer Menge von 1.000 Stück.', beleg: 'Berechnen Sie den Gewinn bei einer Menge', art: 'rechnung', punkte: 10 };
  const k = c({ name: 'Test', wann: '2026-13', punkte: 20, ab: 12, aufgaben: [eins, { nr: '2', text: 'Nennen Sie 7 Arten von Kosten.', beleg: 'Nennen Sie zwei Arten von Kosten', art: 'offen' }, { nr: '9', text: 'Beweisen Sie den Satz von Pythagoras.', beleg: 'Beweisen Sie den Satz', art: 'offen' }] }, { aufgaben: [{ nr: '3', text: 'Was sind Fixkosten?', beleg: 'Was sind Fixkosten', art: 'offen' }] });
  const [r] = await klausurLesen(k, { datei: 'x.pdf', text });
  assert.deepEqual(r.aufgaben.map(a => [a.nr, a.punkte, !!a.geschaetzt, !!a.pruefen]), [['1', 10, false, false], ['2', 5, true, true], ['3', 5, true, false]]);
  assert.match(k.fragen[1].at(-1).content, /nicht in deiner Liste: 3\./); assert.equal(r.wann, null); assert.equal(r.ab, null, 'die 12 steht nirgends');
  await assert.rejects(klausurLesen(c({ aufgaben: [] }, { aufgaben: [] }), { datei: 'x.pdf', text }), /keine Aufgabe/);
  assert.deepEqual(fremdeZahlen('1.800 und 2,5 bei x^{-1}, 17', '1 800 kosten 2,5'), ['17']);
});
const frage = (nr, wort, mehr = {}) => ({ nr, text: wort, beleg: wort.split(' ').slice(0, 6).join(' '), art: 'offen', ...mehr });
test('Zerlegen: Was fehlt, zählt bei den Punkten mit, und eine andere Klausur unter demselben Namen hat andere Kennungen', async () => {
  const text = 'Klausur, 90 Punkte, bestanden ab 45 Punkten\nAufgabe 1: Was sind fixe Kosten im Betrieb eigentlich?', antwort = { name: 'Test', punkte: 90, ab: 45, aufgaben: [frage('1', 'Was sind fixe Kosten im Betrieb eigentlich?', { punkte: 40 })] };
  const [r] = await klausurLesen(c(antwort), { datei: 'x.pdf', text }); assert.deepEqual([r.punkte, r.ab, r.gelesen, r.gekuerzt], [90, 45, 40, undefined], 'mit 40 lesbaren Punkten hat niemand bestanden');
  const [s] = await klausurLesen(c({ ...antwort, punkte: 95 }), { datei: 'x.pdf', text }); assert.equal(s.punkte, 40, 'eine Gesamtzahl, die nirgends steht, zählt nicht');
  const zwei = 'Klausur\nAufgabe 1: Was sind variable Kosten im Betrieb eigentlich?', [t] = await klausurLesen(c({ aufgaben: [frage('1', 'Was sind variable Kosten im Betrieb eigentlich?')] }), { datei: 'x.pdf', text: zwei }); assert.notEqual(t.aufgaben[0].id, r.aufgaben[0].id);
  const [lang] = await klausurLesen(c(antwort), { datei: 'x.pdf', text: text + '\n' + 'x '.repeat(40000) }); assert.equal(lang.gekuerzt, true);
  const laeuft = async bis => (await klausurLesen(c({ ...antwort, laeuft: bis }), { datei: 'x.pdf', text }))[0].laeuft; assert.deepEqual([await laeuft('2027-01-15'), await laeuft('2026-05-01'), await laeuft(true)], ['2027-01-15', undefined, undefined]);
});
test('Zerlegen: Wer nur ein Drittel lesen konnte, hat mit einer richtigen Aufgabe nicht bestanden', async () => {
  const kopf = [1, 2, 3, 4, 5, 6].map(n => `Aufgabe ${n}: Was sind Kosten der Sorte Nummer ${n} im Betrieb eigentlich?`).join('\n'), l = [1, 2].map(n => frage(String(n), `Was sind Kosten der Sorte Nummer ${n} im Betrieb eigentlich?`)), lies = async (j, text) => (await klausurLesen(c(j, { aufgaben: [] }), { datei: 'x.pdf', text }))[0];
  const mit = await lies({ punkte: 90, aufgaben: l }, 'Klausur, 90 Punkte\n' + kopf); assert.deepEqual([mit.punkte, mit.gelesen, mit.aufgaben[0].punkte, mit.fehlt], [90, 30, 15, ['3', '4', '5', '6']]);
  const ohne = await lies({ aufgaben: l }, kopf); assert.deepEqual([ohne.punkte, ohne.gelesen], [6, 2]);
  const lang = await lies({ aufgaben: l }, kopf.split('\n').slice(0, 2).join('\n') + '\n' + 'x '.repeat(60000)); assert.ok(lang.punkte > 3.9 && lang.gelesen === 2, `${lang.punkte}`);
});
test('Zerlegen: eine Sammlung wird zu mehreren Klausuren', async () => {
  const text = 'Prüfung Juni 2025\nAufgabe 1: Was sind fixe Kosten im Betrieb eigentlich?\nPrüfung März 2025\nAufgabe 1: Was sind fixe Kosten im Betrieb eigentlich?\nAufgabe 2: Was sind variable Kosten im Betrieb eigentlich?', k = c({ pruefungen: [{ name: 'Juni 2025', wann: '2025-06', aufgaben: [frage('1', 'Was sind fixe Kosten im Betrieb eigentlich?')] }, { name: 'März 2025', wann: '2025-03', aufgaben: [frage('1', 'Was sind fixe Kosten im Betrieb eigentlich?'), frage('2', 'Was sind variable Kosten im Betrieb eigentlich?')] }, { name: 'leer', aufgaben: [] }] });
  const l = await klausurLesen(k, { datei: 'alle.pdf', text }); assert.deepEqual(l.map(x => [x.name, x.wann, x.aufgaben.length, x.punkte]), [['Juni 2025', '2025-06', 1, 1], ['März 2025', '2025-03', 2, 2]]);
  assert.equal(new Set(l.flatMap(x => x.aufgaben.map(a => a.id))).size, 3); assert.equal(k.fragen.length, 1); assert.equal(l[0].h, l[1].h);
  const halb = await klausurLesen(c({ pruefungen: [1, 2].map(n => ({ name: `Termin ${n}`, aufgaben: [frage('1', 'Was sind fixe Kosten im Betrieb eigentlich?')] })) }), { datei: 'alle.pdf', text: text + 'x '.repeat(40000) }); assert.deepEqual(halb.map(x => [x.name, x.punkte, x.gekuerzt]), [['Termin 1', 1, true]], 'die letzte reißt mittendrin ab');
});
test('Von selbst gelöst werden die neuesten Klausuren, eine Sammlung kostet nicht das ganze Kontingent', () => {
  const x = (wann, n, mehr) => ({ wann, aufgaben: Array(n).fill({}), ...mehr }), je = (K, heute) => Object.entries(K.klausuren).map(([n, k]) => [n, klausurDran(K, heute).filter(a => a.x === k).length]).filter(([, n]) => n), K = { klausuren: { a: x('2024-01', 30), b: x('2026-01', 25), c: x('2025-01', 15), d: x('2023-01', 5, { alle: true }), e: x('2026-06', 9, { laeuft: '2027-01-15' }) } };
  assert.deepEqual(je(K, '2026-12-31'), [['b', 25], ['c', 15], ['d', 5]]); assert.equal(klausurDran(K, '2026-12-31')[0].x, K.klausuren.b, 'die neueste zuerst'); assert.deepEqual(je({ klausuren: { a: x(null, 150) } }, '2026-12-31'), [['a', 40]]);
  assert.deepEqual(je({ klausuren: { a: x('2026-06', 45, { alle: true }), b: x('2026-01', 30) } }, '2026-12-31'), [['a', 45]], 'wer eine ganz lösen lässt, zahlt keine zweite mit');
  assert.equal(klausurDran(K, '2027-01-16')[0].x, K.klausuren.e, 'die Frist ist vorbei');
});
test('Zuordnen: gleiche Muster, gleiches Thema; mit Liste ihre Schlüssel, sonst eigene Namen', async () => {
  const alle = PROBE.flatMap(k => k.aufgaben.map(a => ({ ...a, id: k.name + a.nr, wo: k.name })));
  const frei = await klausurZuordnen(c(), alle, []); assert.deepEqual(frei.themen.map(t => t.name).sort(), [...THEMEN].sort()); assert.deepEqual(frei.zu.get('Juli 20251a'), ['frei|Satz von Bayes']);
  const mit = await klausurZuordnen(c(), alle, [{ key: 'VO1.pdf|Satz von Bayes', titel: 'Satz von Bayes und totale Wahrscheinlichkeit' }]); assert.deepEqual(mit.zu.get('Juli 20251a'), ['VO1.pdf|Satz von Bayes']); assert.deepEqual(mit.zu.get('Juli 20252'), ['frei|Normalverteilung']);
  const da = await klausurZuordnen(c(), alle, [{ key: 'frei|Bayes', titel: 'Satz von Bayes', name: 'Bayes' }]); assert.equal(da.themen.find(t => t.key === 'frei|Bayes').name, 'Bayes', 'ein Thema behält seinen Namen');
});
test('Zuordnen: Ausgelassenes wird nachgefragt, der Rest bleibt', async () => {
  const l = ['a', 'b', 'c'].map(id => ({ id, text: id, wo: id })), k = c({ themen: [{ t: 1, kurz: 'Kosten' }], aufgaben: [{ n: 1, themen: [1] }] }, { themen: [{ t: 1, kurz: 'Anders' }, { t: 2, kurz: 'Preis' }], aufgaben: [{ n: 2, themen: [1, 2] }] }), r = await klausurZuordnen(k, l, []);
  assert.match(k.fragen[1].at(-1).content, /fehlen noch: 2, 3\./); assert.deepEqual([...r.zu], [['a', ['frei|Kosten']], ['b', ['frei|Kosten', 'frei|Preis']]]);
});
test('Einordnen: Was schon ein Thema hat, behält es; heißt eins neu, weiß es, wie es hieß', () => {
  const K = { themen: [{ key: 'frei|Bayes', name: 'Bayes', frueher: [{ key: 'alt|Bayes' }] }, { key: 'frei|Lage', name: 'Lage' }, { key: 'frei|Weg', name: 'Weg' }], klausuren: { x: { aufgaben: [{ id: '1', themen: ['frei|Bayes'] }, { id: '2', themen: ['frei|Bayes', 'frei|Lage'] }, { id: '3', themen: ['frei|Lage'] }, { id: '4', themen: [] }] } }, wie: [{ id: 'w', wie: '1', themen: ['frei|Bayes'] }] };
  klausurEinordnen(K, { zu: new Map([['1', ['VO|Bayes']], ['2', ['VO|Bayes']], ['4', ['frei|Lage']]]), themen: [{ key: 'VO|Bayes', name: 'Satz von Bayes' }, { key: 'frei|Lage', name: 'Lagemaße' }] });
  assert.deepEqual(K.klausuren.x.aufgaben.map(a => a.themen), [['VO|Bayes'], ['VO|Bayes'], ['frei|Lage'], ['frei|Lage']]); assert.deepEqual(K.wie[0].themen, ['VO|Bayes']);
  assert.deepEqual(K.themen.map(t => [t.key, t.name, t.frueher]), [['frei|Lage', 'Lage', undefined], ['VO|Bayes', 'Satz von Bayes', [{ key: 'frei|Bayes', name: 'Bayes', frueher: [{ key: 'alt|Bayes' }] }]]]);
  // Bleibt eine Aufgabe beim alten Thema, weiß das neue es trotzdem; geht eins in einem vorhandenen auf, war das auch schon eines
  const L = { themen: [{ key: 'A' }, { key: 'B' }, { key: 'C' }], klausuren: { x: { aufgaben: [{ id: '1', themen: ['A'] }, { id: '2', themen: ['A'] }, { id: '3', themen: ['B'] }, { id: '4', themen: ['C'] }] } } };
  klausurEinordnen(L, { zu: new Map([['1', ['N']], ['3', ['C']]]), themen: [{ key: 'N', name: 'Neu' }] });
  assert.deepEqual(L.themen, [{ key: 'A' }, { key: 'C', frueher: [{ key: 'C' }, { key: 'B' }] }, { key: 'N', name: 'Neu', frueher: [{ key: 'A' }] }]); assert.doesNotThrow(() => JSON.stringify(L));
});
test('Lösen: einig heißt zweimal, uneinig heißt unsicher, die Lösung aus der Klausur geht vor', async () => {
  const l = PROBE[0].aufgaben.map(({ schritte, ergebnis, zahl, richtig, falle, ...a }) => a), r = await klausurLoesen(c(), l);
  assert.deepEqual(r.map(a => a.sicher), ['zweimal', 'einmal', 'zweimal', 'zweimal', 'zweimal', 'zweimal', 'zweimal']); assert.deepEqual(r[5].richtig, [1]); assert.ok(r.every(a => a.schritte.every(s => s.falsch.length === 2)));
  const wahl = { id: 'w', nr: '1', text: 'Was gilt?', punkte: 1, art: 'auswahl', optionen: ['eins', 'zwei'] }, weg = [{ tun: 'Tun', weg: 'Weg', warum: '', falsch: ['A', 'Tun', 'B', 'C'] }];
  const eins = n => ({ aufgaben: [{ n: 1, schritte: weg, richtig: [n] }] }), zwei = n => ({ aufgaben: [{ n: 1, richtig: [n] }] });
  const [un] = await klausurLoesen(c(eins(1), zwei(2)), [wahl]); assert.equal(un.sicher, 'unsicher'); assert.deepEqual(un.schritte[0].falsch, ['A', 'B']);
  const k = c(eins(2)), [amtlich] = await klausurLoesen(k, [{ ...wahl, richtig: [1] }]); assert.equal(amtlich.sicher, 'klausur'); assert.equal(k.fragen.length, 1); assert.match(k.fragen[0][0].content, /Laut Prüfung richtig: 2/);
  assert.equal((await klausurLoesen(c(eins(1)), [{ ...wahl, richtig: [1] }]))[0].sicher, 'unsicher', 'der Weg führt woandershin als die Lösung der Klausur');
  await assert.rejects(klausurLoesen({ ...c(), frage: async m => { if (/zweiten Weg/.test(m[0].content)) throw Error('gerade voll'); return JSON.stringify(eins(1)); } }, [wahl]), /gerade voll/, 'scheitert das Nachrechnen, ist die Aufgabe nicht „unsicher“, sondern noch offen');
  const rechnung = { id: 'r', nr: '1', text: 'Rechnen Sie.', punkte: 1, art: 'rechnung' }, z = (a, b) => klausurLoesen(c({ aufgaben: [{ n: 1, schritte: weg, zahl: a }] }, { aufgaben: [{ n: 1, zahl: b }] }), [rechnung]).then(l => l[0].sicher);
  assert.deepEqual(await Promise.all([z(0.05, 5), z(100, 100.4), z(100, 120), z(null, 3), z(7, null)]), ['zweimal', 'zweimal', 'unsicher', 'einmal', 'unsicher']);
  const laut = (loesung, zahl) => klausurLoesen(c({ aufgaben: [{ n: 1, schritte: weg, zahl, ergebnis: 'E' }] }), [{ ...rechnung, loesung }]).then(l => l[0].sicher);
  assert.deepEqual(await Promise.all([laut('x = 12,5 €', 12.5), laut('x = 12,5 €', 14), laut('\\(\\frac{1}{4}\\)', 0.25), laut('siehe Skript', 14), laut('−1,5', -1.5)]), ['klausur', 'unsicher', 'klausur', 'einmal', 'klausur']);
  for (const [loesung, zahl] of [['12 500 €', 12500], ["12'500", 12500], ['1 234,56 €', 1234.56], ['\\(12\\,500\\)', 12500], ['\\(z=-1{,}5\\)', -1.5], ['- 5', -5], ['1 234 567', 1234567], ['3 500 €', 3500]]) assert.deepEqual([await laut(loesung, zahl), await laut(loesung, zahl * 1.2)], ['klausur', 'unsicher'], loesung);
  const zweite = { ...rechnung, id: 's' }, fertig = n => ({ n, schritte: weg, zahl: 3 }), aus = (a, b) => klausurLoesen(c({ aufgaben: a.map(fertig) }, { aufgaben: b.map(n => ({ n, zahl: 3 })) }), [rechnung, zweite]).then(l => l.map(x => x.sicher));
  assert.deepEqual([await aus([1], [1, 2]), await aus([1, 2], [2]), await aus([1, 2], [1, 2])], [['zweimal', undefined], [undefined, 'zweimal'], ['zweimal', 'zweimal']], 'was die KI auslässt, bleibt offen');
  const [offen] = await klausurLoesen(c({ aufgaben: [{ n: 1, schritte: weg, ergebnis: 'KI' }] }), [{ ...rechnung, art: 'offen', loesung: 'So steht es da.' }]); assert.deepEqual([offen.sicher, offen.ergebnis], ['klausur', 'So steht es da.']);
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
