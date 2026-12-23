// Begriffe im Text finden (beta/netz.js): welche Wortformen zählen und welche nicht. Den Zettel prüft server/test_beta.py im Browser. node beta/netz.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
runInThisContext('const GETRENNT = false;' + readFileSync(new URL('./netz.js', import.meta.url), 'utf8'));  // klassisches Skript wie im Browser

const finde = (namen, ...stuecke) => netzFinde(netzMuster(namen.map(n => ({ id: String(n), begriff: [n].flat()[0], auch: [n].flat().slice(1) }))), stuecke)
  .sort((a, b) => a.i - b.i || a.von - b.von).map(t => stuecke[t.i].slice(t.von, t.bis));
const ja = (name, text, stelle) => assert.deepEqual(finde([name], text), [stelle], `${name} in „${text}“`), nein = (name, text) => assert.deepEqual(finde([name], text), [], `${name} nicht in „${text}“`);

ja('Umsatz', 'Anteil des Umsatzes', 'Umsatzes'); ja('Ergebnis', 'die Ergebnisse', 'Ergebnisse'); ja('Aktien', 'eine Aktie', 'Aktie'); ja('Preise', 'der Preis', 'Preis'); ja('GmbH', 'zwei GmbHs', 'GmbHs');
ja('Variable Kosten', 'bei variablen Kosten', 'variablen Kosten'); ja('Offene Gesellschaft (OG)', 'eine OG', 'OG'); ja('Offene Gesellschaft (OG)', 'der offenen Gesellschaft', 'offenen Gesellschaft');
ja('FlexKapG/FlexCo', 'die FlexCo', 'FlexCo'); ja('Gibbs’s cycle', "Gibbs's cycle", "Gibbs's cycle"); ja(['Leverage', 'Hebel'], 'der Hebel', 'Hebel'); ja('UG (haftungsbeschränkt)', 'eine UG', 'UG'); ja('Determinante 2×2', 'Determinante 2×2.', 'Determinante 2×2');
// anderes Wort, anderer Begriff
nein('Nachfrage', 'der Nachfrager'); nein('Arbeit', 'die Arbeiter'); nein('Kosten', 'Kostenrechnung, Fixkosten, Kosten-Nutzen'); nein('Markt', 'es markt'); nein('Gut', 'Gute Idee, gut'); nein('X', 'X'); nein('Preis', 'Preis- und Mengenplanung');
nein('UG (haftungsbeschränkt)', 'nur haftungsbeschränkt'); nein('Rang (A.*)', 'Rang(AB)'.slice(4));
// je Begriff die erste Stelle; ein kurzer Name nie als Stück eines längeren, auch nicht an dessen zweiter Stelle
assert.deepEqual(finde(['Kosten', 'Variable Kosten'], 'Variable Kosten steigen.', 'Sind variable Kosten höher als Kosten?'), ['Variable Kosten', 'Kosten']);
assert.deepEqual(finde([], 'Text'), []); assert.deepEqual(finde(['Kosten']), []);

// ganzes Semester in einer langen Ausgabe
const viele = Array.from({ length: 1500 }, (_, i) => `Fachbegriff ${i} Beispiel`), t = performance.now();
assert.equal(finde(viele, ...Array.from({ length: 300 }, (_, i) => `Ein Absatz mit Fachbegriff ${i} Beispiel und etwas mehr Text. `.repeat(3))).length, 300);
console.log(`Begriffe finden: alles grün, 1500 Begriffe in 300 Absätzen ${Math.round(performance.now() - t)} ms`);
