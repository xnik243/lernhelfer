// Netz: das Regelwerk ohne Server und ohne KI prüfen, ein Fall je Regel. node server/netz.test.mjs
import assert from 'node:assert/strict';
import { jsonBlock, netzAuftrag, netzBegriffe, netzId, netzLeer, netzPruefen, netzSicht, netzWeben, netzWeg } from './netz.mjs';

const ausgabe = (fach, datum, begriffe) => ({ fach, datum, text: `*Kopf*\n\n## Auf einen Blick\n- x\n\n\`\`\`json\n${JSON.stringify({ begriffe: begriffe.map(b => typeof b === 'string' ? { begriff: b, definition: `Was ${b} heißt.` } : b) })}\n\`\`\`\n` });
const B = netzBegriffe([ausgabe('Mathe', '2026-10-05', ['Funktion', 'Ableitung', 'Tangente', 'Integral', 'Grenzkosten']), ausgabe('VWL', '2026-10-12', ['Nachfrage', 'Preiselastizität', 'Preiselastizität der Nachfrage', 'Substitut', 'Komplement', 'Grenzkosten'])]);
const n = (name, fach) => B.findIndex(b => b.begriff === name && (!fach || b.fach === fach)) + 1, id = (name, fach) => B[n(name, fach) - 1].id;
const auf = (...l) => ({ baut_auf: l.map(([a, braucht, weil = 'genauer Grund']) => ({ a: typeof a === 'string' ? n(a) : a, braucht: typeof braucht === 'string' ? n(braucht) : braucht, weil })) });
const pruefe = (j, alt = netzLeer(), neu = B) => netzPruefen(j, neu, B, alt), gruende = r => r.weg.map(x => x.grund), faeden = r => r.netz.auf.map(f => `${f.von.split('|')[1]}>${f.zu.split('|')[1]}`);

// Begriffe einlesen: die Kennung passt zu karten.json, die neueste Definition gilt, gleicher Name in zwei Fächern bleibt getrennt
assert.equal(id('Funktion'), 'Mathe|funktion');
assert.equal(B.filter(b => b.begriff === 'Grenzkosten').length, 2);
{ const [b, ...rest] = netzBegriffe([ausgabe('BWL', '2026-11-09', [{ begriff: 'gewinn ', definition: 'neu' }]), ausgabe('BWL', '2026-11-02', [{ begriff: 'Gewinn', definition: 'alt' }, { begriff: 7, definition: 'Zahl' }, { begriff: 'leer' }])]);
  assert.deepEqual([b.definition, b.tage, rest.map(x => x.begriff)], ['neu', ['2026-11-02', '2026-11-09'], ['7']]); }
assert.deepEqual(netzBegriffe([{ fach: 'X', datum: '2026-10-01', text: 'ohne Block' }, { fach: 'X', datum: '2026-10-02', text: '```json\n{kaputt\n```' }]), []);
assert.deepEqual(netzBegriffe([ausgabe('X', '2026-10-01', [{ begriff: { toString: 1 }, definition: 'd' }, { begriff: 'a', definition: ['d'] }, 'gut'])]).map(b => b.begriff), ['gut']);
// Der Block am Ende: nur der letzte, und kaputte Ausgaben halten den Server nicht an (0,4 MB brauchten früher 12 s)
assert.deepEqual(jsonBlock('a ```json\n{1}\n``` b\n```json\n{2}\n```\n'), { vorn: 'a ```json\n{1}\n``` b\n', json: '\n{2}\n' });
assert.deepEqual(jsonBlock('```json\n{}\n``` danach'), { vorn: '```json\n{}\n``` danach', json: '' });
for (const [was, text] of Object.entries({ leerraum: '```json' + ' '.repeat(5e6) + 'x', viele: '```json'.repeat(7e5), zu: '```json' + '``` '.repeat(1e6) + 'x', ende: '```json {}```' + '\n'.repeat(5e6) + 'x', klammern: '```json' + '{'.repeat(5e6) + '}```', kommas: '```json{' + ','.repeat(5e6) + '}```', strich: '```json{"a":"' + '\\'.repeat(5e6) + '"}```', luft: '```json{"a":"' + ' \n'.repeat(2e6) + 'x}```', komma2: '```json{' + ', '.repeat(2e6) + 'x}```', komma3: '```json{,' + ' '.repeat(5e6) + 'x}```' })) {
  const t = performance.now(); netzBegriffe([{ fach: 'X', datum: '2026-10-01', text }]);
  assert.ok(performance.now() - t < 2000, `Block „${was}“: ${Math.round(performance.now() - t)} ms`);
}

// Regel für Regel
assert.deepEqual(gruende(pruefe(auf(['Ableitung', 'Funktion', ''], ['Ableitung', 'Funktion', 'x'.repeat(161)]))), ['ohne brauchbaren Grund', 'ohne brauchbaren Grund']);
assert.deepEqual(gruende(pruefe(auf(['Ableitung', 99], [0, 'Ableitung'], ['Ableitung', 'Ableitung']))), ['unbekannte Nummer', 'unbekannte Nummer', 'zu sich selbst']);
assert.deepEqual(gruende(pruefe(auf(['Ableitung', 'Funktion'], ['Ableitung', 'Funktion']))), ['doppelt']);
assert.deepEqual(gruende(pruefe(auf(['Ableitung', 'Funktion']), netzLeer(), [B[n('Nachfrage') - 1]])), ['kein neuer Begriff']);
assert.deepEqual(gruende(pruefe(auf(['Preiselastizität', 'Nachfrage'], ['Preiselastizität', 'Substitut'], ['Preiselastizität', 'Komplement'], ['Preiselastizität', 'Grenzkosten']))), ['zu viele'], 'höchstens drei Grundlagen');
assert.deepEqual(gruende(pruefe(auf(['Preiselastizität', 'Ableitung'], ['Preiselastizität', 'Integral']))), ['zu viele in andere Fächer']);
{ const r = pruefe(auf(['Ableitung', 'Funktion'], ['Tangente', 'Ableitung'], ['Funktion', 'Tangente'])); assert.deepEqual([gruende(r), faeden(r)], [['Kreis'], ['ableitung>funktion', 'tangente>ableitung']]); }
{ const r = pruefe(auf(['Tangente', 'Funktion'], ['Tangente', 'Ableitung'], ['Ableitung', 'Funktion'])); assert.deepEqual([gruende(r), faeden(r)], [['Abkürzung'], ['tangente>ableitung', 'ableitung>funktion']]); }
{ const paar = (a, b) => ({ a: n(a), b: n(b), weil: 'Unterschied' });
  const r = pruefe({ ...auf(['Preiselastizität', 'Nachfrage']), verwechseln: [paar('Substitut', 'Komplement'), paar('Komplement', 'Substitut'), paar('Substitut', 'Nachfrage'), paar('Nachfrage', 'Preiselastizität'), paar('Ableitung', 'Nachfrage')] });
  assert.deepEqual([r.netz.paare.length, gruende(r)], [1, ['doppelt', 'zu viele', 'baut schon auf', 'Paar über Fächer']]); }

// Doppelte: der ältere Name bleibt, Fäden wandern mit, auch schon vorhandene; über Fächer hinweg nie
{ const g = { gleich: [{ a: n('Preiselastizität der Nachfrage'), b: n('Preiselastizität') }, { a: n('Grenzkosten', 'VWL'), b: n('Grenzkosten', 'Mathe') }] };
  const vorher = pruefe(auf(['Preiselastizität der Nachfrage', 'Nachfrage'], ['Preiselastizität', 'Nachfrage'])).netz, r = pruefe(g, vorher);
  assert.deepEqual([faeden(r), gruende(r)], [['preiselastizität>nachfrage'], ['gleich ungültig']]);
  const p = netzSicht(r.netz, B).punkte.find(x => x.begriff === 'Preiselastizität');
  assert.deepEqual(p.auch, ['Preiselastizität der Nachfrage']);
  // ist der ältere Name nach „Neu erstellen“ weg, übernimmt der andere seine Fäden
  const s = netzSicht(r.netz, B.filter(b => b.begriff !== 'Preiselastizität'));
  assert.deepEqual(s.auf.map(f => [f.von, f.zu]), [['VWL|preiselastizität der nachfrage', 'VWL|nachfrage']]); }
{ // Zusammenlegen darf keinen Kreis ergeben: Preiselastizität → Nachfrage → Preiselastizität der Nachfrage
  const vorher = pruefe(auf(['Preiselastizität', 'Nachfrage'], ['Nachfrage', 'Preiselastizität der Nachfrage'])).netz;
  assert.equal(vorher.auf.length, 2);
  assert.deepEqual(faeden(pruefe({ gleich: [{ a: n('Preiselastizität'), b: n('Preiselastizität der Nachfrage') }] }, vorher)), ['preiselastizität>nachfrage']); }

// „Passt nicht“ bleibt weg, auch wenn die KI den Faden wieder vorschlägt oder der Begriff später mit einem anderen zusammengelegt wird
{ const mit = pruefe(auf(['Preiselastizität der Nachfrage', 'Nachfrage'], ['Ableitung', 'Funktion'])).netz, ohne = netzWeg(mit, 'auf', id('Preiselastizität der Nachfrage'), id('Nachfrage'));
  assert.equal(ohne.auf.length, 1);
  assert.equal(netzWeg(ohne, 'auf', 'gibt|es nicht', 'x|y'), ohne);
  const r = pruefe({ ...auf(['Preiselastizität', 'Nachfrage']), gleich: [{ a: n('Preiselastizität der Nachfrage'), b: n('Preiselastizität') }] }, ohne);
  assert.deepEqual([gruende(r), faeden(r)], [['von Hand entfernt'], ['ableitung>funktion']]); }

// Fäden zu Begriffen, die es nicht mehr gibt, zeigt die App nicht
assert.equal(netzSicht(pruefe(auf(['Ableitung', 'Funktion'])).netz, B.filter(b => b.begriff !== 'Funktion')).auf.length, 0);
// Unsinn von der KI schadet nicht
for (const j of [null, [], {}, { baut_auf: 'x', gleich: [null, 3], verwechseln: [{}] }, { baut_auf: [null, { a: '2', braucht: [1], weil: 5 }] }]) assert.equal(pruefe(j).netz.auf.length, 0);
assert.deepEqual(netzSicht(netzLeer(), []), { punkte: [], auf: [], paare: [] });

// Auftrag: jeder Begriff einmal mit seiner Nummer, fremde Fächer ohne Definition, am Ende nur die neuen
{ const neu = B.filter(b => b.fach === 'VWL').slice(0, 1), [alle, neue] = netzAuftrag(neu, B).split('##### ALLE BEGRIFFE')[1].split('##### NEU');
  assert.match(alle, /^7\. Preiselastizität: Was/m); assert.match(alle, /^1\. Funktion$/m); assert.equal(alle.match(/^\d+\. /gm).length, B.length);
  assert.equal(neue.trim(), '6. Nachfrage'); }

// Weben: nur Neues wird gefragt, je Fach ein Bündel, kaputtes JSON einmal nachgefragt
const ablage = (netz = netzLeer()) => ({ netz, lies() { return this.netz; }, schreib(x) { this.netz = x; } });
{ const fragen = [], antwort = JSON.stringify(auf(['Ableitung', 'Funktion'])), stand = ablage();
  await netzWeben(B, stand, async m => fragen.push(m) === 1 ? 'kein JSON' : '```json\n' + antwort + '\n```');
  assert.deepEqual([fragen.length, stand.netz.auf.length, stand.netz.fertig.length], [3, 1, B.length]);
  await netzWeben(B, stand, () => assert.fail('nichts Neues, also keine Frage')); }
{ // „Passt nicht“, während die KI noch arbeitet: bleibt weg und wird nicht überschrieben
  const alt = pruefe(auf(['Ableitung', 'Funktion'])).netz, stand = ablage({ ...alt, fertig: [] });
  await netzWeben(B, stand, async () => { stand.netz = netzWeg(stand.netz, 'auf', id('Ableitung'), id('Funktion')); return JSON.stringify(auf(['Ableitung', 'Funktion'], ['Tangente', 'Ableitung'])); });
  assert.deepEqual([stand.netz.auf.map(f => f.von), stand.netz.weg.length], [['Mathe|tangente'], 1]); }
{ const zuLang = netzBegriffe([ausgabe('X', '2026-10-01', ['x'.repeat(121), 'kurz', ...Array.from({ length: 3100 }, (_, i) => `b${i}`)])]);
  assert.deepEqual([zuLang[0].begriff, zuLang.length], ['kurz', 3000]); }
{ const viele = netzBegriffe(Array.from({ length: 60 }, (_, i) => ausgabe(`Fach ${i % 5}`, `2026-1${i % 3}-${10 + i % 20}`, Array.from({ length: 25 }, (_, k) => `Begriff ${i}-${k}`))));
  // ein Bündel scheitert: alle anderen laufen durch, der nächste Aufruf fragt nur den Rest; geht gar nichts, ist nach einer Runde Schluss
  const alleBuendel = 5 * Math.ceil(300 / 40), stand = ablage(); let anfragen = 0;
  const reihe = []; await netzWeben(viele, ablage(), async m => { reihe.push(m[0].content.split('##### NEU')[1].match(/Begriff (\d+)-/)[1] % 3); return '{}'; });
  assert.deepEqual([reihe[0], reihe.at(-1)], [2, 0], 'Dezember vor Oktober');
  await assert.rejects(netzWeben(viele, stand, async () => { if (++anfragen === 2) throw new Error('Netz weg'); return '{}'; }), /Netz weg/);
  assert.deepEqual([anfragen, stand.netz.fertig.length], [alleBuendel, 1480]);
  anfragen = 0; await netzWeben(viele, stand, async () => { anfragen++; return '{}'; });
  assert.deepEqual([anfragen, stand.netz.fertig.length], [1, 1500]);
  anfragen = 0; await assert.rejects(netzWeben(viele, ablage(), async () => { anfragen++; throw new Error('Netz weg'); }), /Netz weg/);
  assert.equal(anfragen, 2);
  // 1500 Begriffe mit je drei Vorschlägen: Grenzen halten, und es bleibt schnell
  const z = i => (i * 7919) % viele.length + 1, j = { baut_auf: viele.flatMap((_, i) => [1, 2, 3].map(k => ({ a: i + 1, braucht: z(i * 3 + k), weil: 'Grund' }))) };
  const t = performance.now(), { netz } = netzPruefen(j, viele, viele, netzLeer()), ms = performance.now() - t, je = Map.groupBy(netz.auf, f => f.von);
  assert.equal(viele.length, 1500); assert.ok(Math.max(...[...je.values()].map(l => l.length)) <= 3);
  assert.ok(ms < 5000, `1500 Begriffe brauchten ${ms | 0} ms`);
  console.log(`1500 Begriffe: ${netz.auf.length} Fäden in ${ms | 0} ms, Auftrag ${netzAuftrag(viele.slice(-25), viele).length} Zeichen`); }
assert.equal(netzId('VWL', ' Nachfrage '), 'VWL|nachfrage');
console.log('Netz: alles grün');
