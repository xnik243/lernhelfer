// Gegenlesen: Korrekturen einsetzen, ohne dass etwas kaputtgeht. Ohne Server und ohne KI. node server/gegenlesen.test.mjs
import assert from 'node:assert/strict';
import { ausbessern } from './gegenlesen.mjs';
const md = '## A\nDas ist \\(1+1=3\\). Zwei. Zwei.\n```bild\n{"kurven":[{"f":"22 + (x-2018)*2.3"}],"flaechen":[{"oben":"10 - x","unten":"5"}]}\n```\n#### Lösung\nEs sind 40.\n```json\n{"begriffe":[{"begriff":"X","definition":"falsch"}]}\n```';
const antwort = (alt, neu) => JSON.stringify({ korrekturen: [{ alt, neu, warum: 'a[1]}' }] }), n = (alt, neu) => ausbessern(md, antwort(alt, neu)).n;
assert.match(ausbessern(md, antwort('1+1=3', '1+1=2')).text, /\(1\+1=2\\\)/);
assert.match(ausbessern(md, antwort('"falsch"', '"richtig $&"')).text, /richtig \$&/);
assert.equal(n(' Zwei. Zwei.', ''), 1, 'eine Stelle darf wegfallen');
for (const [alt, neu, warum] of [['Zwei.', 'Drei.', 'kommt zweimal vor'], ['gibt es nicht', 'x', 'steht nicht da'], ['#### Lösung', 'Lösung', 'Überschrift weg'], ['Es sind 40.', '', 'leere Lösung'], ['1+1=3\\)', '1+1=2', 'Formelklammer weg'],
  ['"falsch"', '"kaputt', 'JSON kaputt'], ['"falsch"', 'null', 'null im JSON'], ['falsch', '', 'leer im JSON'], ['22 + (x-2018)*2.3', '6*x für x≤2019', 'Kurve mit Worten'], ['"5"}', '"5"', 'Schaubild kaputt']]) {
  const r = ausbessern(md, antwort(alt, neu)); assert.equal(r.text, md, warum); assert.equal(r.offen.length, 1, warum);
}
assert.equal(n('22 + (x-2018)*2.3', '90*(1-exp(-0.2*x))'), 1);
// Quellenzeile, Klammern in einer Formel, Tage: Daran hängt die Anzeige, eine halbe Korrektur macht sie kaputt
const zeilen = '### T\n*Quelle: a.pdf, S. 4*\nEs gilt \\(\\frac{a}{b}\\) und \\[\\{x\\}\\\\[2pt] y\\].\n*Gefragt in: Test 1*\n```json\n{"termine":[{"datum":"2026-11-10"}]}\n```';
for (const [alt, neu, ok] of [['*Quelle: a.pdf, S. 4*', '*Quelle: a.pdf, S. 5*', 1], ['*Quelle: a.pdf, S. 4*', '', 0], ['S. 4*', 'S. 5', 0], ['Test 1*', 'Test 2', 0], ['\n*Gefragt in: Test 1*', '', 1], ['{a}{b}', '{a}{c', 0], ['{a}{b}', '{c}{b}', 1], ['2026-11-10', '2026-11-11', 1], ['2026-11-10', '11. November', 0]])
  assert.equal(ausbessern(zeilen, antwort(alt, neu)).n, ok, `${alt} → ${neu}`);
// Eine falsche Check-Frage lässt sich ausbessern, bleibt aber eine Check-Frage. Andere Überschriften bleiben stehen
const check = '### Bayes\n#### Check: Warum nur 2/3?\nWeil es selten ist.';
for (const [alt, neu, ok] of [['nur 2/3?', 'nur 1/3?', 1], ['Check: Warum nur 2/3?', 'Warum nur 1/3?', 0], ['Warum nur 2/3?', '', 0], ['### Bayes', '### Laplace', 0]])
  assert.equal(ausbessern(check, antwort(alt, neu)).n, ok, `${alt} → ${neu}`);
// LaTeX in JSON: \times ist dort ein Tabulator, \( gar nichts. Beides bleibt eine Formel, ein echter Zeilenumbruch ein Zeilenumbruch
assert.match(ausbessern(md, String.raw`{"korrekturen":[{"alt":"\\(1+1=3\\)","neu":"\\(\frac{2 \times 3}{6}+1=2\\)\nBeispiel"}]}`).text, /\\\(\\frac\{2 \\times 3\}\{6\}\+1=2\\\)\nBeispiel/);
assert.match(ausbessern(md, String.raw`{"korrekturen":[{"alt":"\(1+1=3\)","neu":"\(1+1=2\)"}]}`).text, /\\\(1\+1=2\\\)/);
const eine = antwort('1+1=3', '1+1=2');
for (const x of [eine, 'Text ' + eine, '```json\n' + eine + '\n```', eine.slice(0, -2) + '   \n ', eine.slice(0, -2) + '  \n }']) assert.equal(ausbessern(md, x).n, 1, x);  // das Ende der Liste darf fehlen
assert.equal(ausbessern(md, JSON.stringify({ ...JSON.parse(eine), warum: 'Nachsatz' })).n, 1, 'ein Feld zu viel macht nichts');
for (const x of ['', 'nichts', eine.slice(0, -9)]) assert.throws(() => ausbessern(md, x), /unvollständig/);  // eine halbe Korrektur nicht
assert.equal(ausbessern(md, '{"korrekturen":[]}').text, md);
console.log('Gegenlesen: ok');
