// Prüfungsstoff: Belege, Teile und Quelle-Zeilen prüfen, ohne Browser. node stoff.test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const stueck = name => html.match(new RegExp(`^(?:const|function) ${name}\\b[\\s\\S]*?^(?=const |function |async function |//)`, 'm'))[0];
const { stoffIndex, stoffBeleg, stoffTitel, stoffMarken, stoffBereich, stoffName } = new Function(
  [...['tWorte', 'stoffName', 'stoffZahlen', 'stoffBereich', 'stoffMarken', 'stoffIndex', 'stoffBeleg', 'stoffTitel'].map(stueck),
    'return { stoffIndex, stoffBeleg, stoffTitel, stoffMarken, stoffBereich, stoffName };'].join('\n'))();

const folie = `[Seite 1]\nRechtsformwahl: Personen- und Kapitalgesellschaften\n[Seite 2]\nAnlässe für Rechtsformwahl\n‣ Gründung eines Unternehmens\n‣ Rechtsformwechsel bei Wachstum
[Seite 3]\nDie GmbH haftet nur mit dem Gesellschaftsvermögen, die Gesellschafter nicht persönlich.`;
const ix = stoffIndex(folie);
assert.ok(stoffBeleg('Die GmbH haftet nur mit dem Gesellschaftsvermögen', ix), 'wörtlicher Beleg');
assert.ok(stoffBeleg('Die GmbH haftet nur mit ihrem Gesellschaftsvermögen', ix), 'ein Wort anders geht durch');
assert.ok(!stoffBeleg('Die AG haftet mit dem Grundkapital der Aktionäre', ix), 'erfundener Beleg fliegt raus');
assert.ok(!stoffBeleg('', ix), 'ohne Beleg nichts');
assert.ok(stoffTitel('Haftung der GmbH', ix), 'Titel mit Wörtern der Folie');
assert.ok(!stoffTitel('Principal-Agent-Theorie', ix), 'Titel, der nicht in der Datei steht');

const echt = stoffMarken(folie);
assert.equal(echt.echt, true); assert.deepEqual(Object.keys(echt.teile), ['1', '2', '3']);
const ohne = stoffMarken('Zeile\n'.repeat(1000));
assert.equal(ohne.echt, false); assert.ok(Object.keys(ohne.teile).length >= 3, 'ohne Marken: eigene Abschnitte');
assert.ok(Object.values(ohne.teile).join('') === 'Zeile\n'.repeat(1000), 'Abschnitte verlieren nichts');
assert.match(ohne.text, /^\[Abschnitt 1\]/);

assert.equal(stoffBereich([7, 3, 4, 5, 9]), '3–5, 7, 9');
assert.equal(stoffName('VO Folien/VO_04-Rechtsformwahl-261014.pdf'), stoffName('VO_04-Rechtsformwahl-261014'));
assert.notEqual(stoffName('vo1.pdf'), stoffName('vo10.pdf'));
console.log('Prüfungsstoff: ok');
