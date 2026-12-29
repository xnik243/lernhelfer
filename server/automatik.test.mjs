// Auftrag der Automatik: ohne Server und ohne KI. node server/automatik.test.mjs
import assert from 'node:assert/strict';
import { autoAuftrag, einordnenAuftrag, einordnenLesen, kursnamenAuftrag, kursnamenLesen, quellenVon } from './automatik.mjs';
const T = (datei, text, art = 'folien') => ({ datei, text, art, neu: '2026-11-10', von: 'F' }), lang = 'Frage 1 mit Text. '.repeat(80);
const x = { fach: 'F', art: 'VO', tag: '2026-11-10', titel: 'Kosten', teile: [T('VO/a.pdf', 'STOFF A'), T('VO/kopie.pdf', 'STOFF A')], naechste: { VO: { tag: '2026-11-17', zeit: '10:15', lv: 'VO F' }, PS: null } };
const dateien = [T('VO/a.pdf', 'STOFF A'), T('VO/alt.pdf', 'ALTER STOFF'), T('Syllabus.pdf', 'PLAN'), T('Tests/1.txt', lang + 'EINS', 'test'), T('Tests/10.txt', lang + 'ZEHN', 'test'), T('Tests/leer.txt', 'Startseite', 'test')];
let a = autoAuftrag(x, { dateien });
assert.deepEqual(a.namen, ['VO/kopie.pdf', 'Syllabus.pdf', 'Tests/10.txt', 'Tests/1.txt'], 'Doppeltes einmal, neueste Tests zuerst, leere und alte Unterlagen gar nicht');
assert.ok(a.text.includes('Dienstag, 10. November 2026') && a.text.includes('Laut Kalender ist die nächste VO am Dienstag, 17. November 2026 (2026-11-17) um 10:15') && !a.text.includes('nächste PS am'));
assert.ok(a.text.includes('## Auf einen Blick') && a.text.includes('#### Lösung\n') && a.text.includes('```json') && !a.text.includes('Schritt 1') && !/undefined|\[object/.test(a.text));
assert.ok(!a.unterlagen.includes('ALTER STOFF') && a.unterlagen.includes('=== SYLLABUS: Syllabus.pdf ===\nPLAN'));
assert.deepEqual(a.wahl, { niveau: 'normal', form: 'text' });
const wahl = (fassung, ultra) => ({ ...autoAuftrag(x, { dateien, ultra, profil: { fassung: { F: fassung } } }).wahl });
assert.deepEqual([wahl({ niveau: 'ultra', form: 'fragen' }, false), wahl({ niveau: 'ultra' }, true), wahl({ niveau: 'toString', form: 'constructor' }, true)],
  [{ niveau: 'normal', form: 'fragen' }, { niveau: 'ultra', form: 'text' }, { niveau: 'normal', form: 'text' }], 'die gewählte Fassung gilt auch hier, Ultra nur mit Tarif');
assert.ok(autoAuftrag({ ...x, art: 'Thema' }, { dateien: [] }).text.includes('Neu sind Unterlagen zum Thema „Kosten“.'));
a = autoAuftrag({ ...x, teile: [T('gross.pdf', 'x'.repeat(5e5))] }, { dateien: [T('Tests/2.txt', 'y'.repeat(59000), 'test'), T('Tests/1.txt', 'z'.repeat(59000), 'test')] });
assert.ok(a.unterlagen.length < 262000 && a.namen.length === 3, 'Obergrenzen, und ein langer Test verdrängt die anderen nicht');
const geteilt = { profil: { teile: { S: { VO: 'F' } } }, dateien: [['S', 'VO Syllabus.pdf', 'VOPLAN', 'syllabus'], ['S', 'PS Syllabus.pdf', 'PSPLAN', 'syllabus'], ['F', 'Hochgeladen/Klausur.pdf', lang, 'test']].map(([von, datei, text, art]) => ({ ...T(datei, text, art), von })) };
assert.deepEqual(autoAuftrag(x, geteilt).namen, ['VO/kopie.pdf', 'VO Syllabus.pdf', 'Hochgeladen/Klausur.pdf'], 'aufgeteiltes Fach: nur, was zu diesem Teil gehört, auch aus dem eigenen Ordner');
a = autoAuftrag(x, { dateien, stoff: { 'VO/kopie.pdf': { rolle: 'stoff', themen: [{ titel: 'Fixkosten', punkte: [{ titel: 'Miete als Beispiel' }] }] }, 'VO/alt.pdf': { rolle: 'stoff', themen: [{ titel: 'ALT', punkte: [] }] } } }).text;
assert.ok(a.includes('· Fixkosten: Miete als Beispiel\n') && !a.includes('· ALT') && !a.includes('Geh die Folien der Einheit') && autoAuftrag(x, { dateien }).text.includes('Geh die Folien der Einheit'), 'Prüfungsstoff der Einheit steht im Auftrag, sonst sucht ihn die KI selbst');
assert.deepEqual(quellenVon(['a.pdf', 'VO/a.pdf', 'erfunden.pdf', null], ['VO/a.pdf', 'Syllabus.pdf']), ['VO/a.pdf']); assert.deepEqual(quellenVon('x', ['a.pdf', 'b.pdf']), ['a.pdf']);
console.log('Auftrag der Automatik: ok');
{  // Lohnen sich Wochenausgaben? Gezählt wird ab 1, eine unbrauchbare Antwort ist ein Fehler
  const viele = Array.from({ length: 400 }, (_, i) => ({ datei: `O/${i}.pdf`, text: '[Seite 1]\n' + 'wort '.repeat(1000) })), t = einordnenAuftrag({ fach: 'F', art: 'Thema', dateien: viele });
  assert.ok(t.includes('=== KURS: F ===\n[1] O/0.pdf (5010 Zeichen)\n[Seite 1] wort') && t.includes('[400] O/399.pdf') && t.length < 80000); assert.ok(einordnenAuftrag({ fach: 'F', art: 'VU', dateien: [] }).includes('=== KURS: F (VU) ==='));
  assert.deepEqual(einordnenLesen('```json\n{"kurs":"info","orga":[1,3,9,"x"]}\n```', 3), { kurs: 'info', orga: [0, 2] });
  for (const x of ['', '{"kurs":"nein","orga":[]}', '{"kurs":"stoff"}']) assert.throws(() => einordnenLesen(x, 3));
  const n = kursnamenAuftrag(['2026W1 VO  Titel\nzwei', 'Lernwerkstatt'], ['BWL']);
  assert.ok(n.endsWith('=== KURSLISTE ===\n1. 2026W1 VO Titel zwei\n2. Lernwerkstatt') && n.includes('nimm genau diesen: BWL')); assert.ok(!kursnamenAuftrag(['a']).includes('gibt es schon'));
  assert.deepEqual(kursnamenLesen('{"kurse":[{"nr":1,"fach":" BWL ","art":"vorlesung"},{"nr":2,"fach":"../x","art":"angebot"},{"nr":3,"fach":"C++","art":"uebung"},{"nr":9,"fach":"x","art":"uebung"},{"nr":4,"fach":"Y","art":"?"},null]}', 4), [{ heisst: 'BWL', was: 'vorlesung' }, { was: 'angebot' }, { heisst: 'C++', was: 'uebung' }, undefined]);
  assert.deepEqual(kursnamenLesen('{"kurse":[{"nr":1,"fach":"mathematik","art":"angebot"},{"nr":2,"fach":"Mathematik","art":"vorlesung"}]}', 2), [{ was: 'angebot' }, { heisst: 'Mathematik', was: 'vorlesung' }]);
  for (const x of ['', '{}', '{"kurse":[]}', '{"kurse":[{"nr":1}]}']) assert.throws(() => kursnamenLesen(x, 1));
}
console.log('Einordnung der Fächer: ok');
