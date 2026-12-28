// Suchen (beta/suche.js): was ein Wort findet, was zuerst kommt und wie der Auszug aussieht. Die Seite prüft server/test_beta.py im Browser. node beta/suche.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
runInThisContext(readFileSync(new URL('./suche.js', import.meta.url), 'utf8') + ';Object.assign(globalThis,{suchNorm,suchWorte,suchFrage,suchEintrag})');  // klassisches Skript wie im Browser

const titel = (q, ...l) => suchFinden(l.map(([t, text = '']) => suchEintrag(t, text)), suchWorte(q)).treffer.map(x => x.titel), stelle = (q, text, n) => suchStelle(suchEintrag('', text), suchWorte(q), n), zeile = l => l.map(([art, t]) => art === 'mark' ? `[${t}]` : art === 'formel' ? `<${t}>` : t).join('');

// Gleich lang wie der Text, sonst säßen die Markierungen falsch
for (const t of ['Größe', 'Märkte', 'İstanbul', 'Straße é ñ', 'e\u0301', '𝑥²']) assert.equal(suchNorm(t).length, t.length, t);
// Wortformen, Umlaute, Groß und Klein, ß und ss
for (const [q, t] of [['Märkte', 'Markt'], ['markte', 'Märkte'], ['Elastizitäten', 'Elastizität'], ['Konten', 'Konto'], ['Masse', 'Maße'], ['Maße', 'Masse'], ['Kosten', 'Fixkosten'], ['AG', 'Die AG']]) assert.deepEqual(titel(q, [t]), [t], `${q} findet ${t}`);
assert.deepEqual(titel('AG', ['Die Frage', 'Er sagte: Lager, Vertrag']), []);  // kurze Wörter nur am Wortanfang
// Eine Frage sucht nach dem, worum es geht
assert.deepEqual(suchWorte('Was ist eigentlich der Unterschied zwischen Aufwand und Ausgabe?').slice(-2), suchWorte('Aufwand Ausgabe'));
assert.deepEqual(suchWorte('was ist das').length > 0, true);  // nur Füllwörter: lieber die als nichts
assert.deepEqual(titel('Warum ist die Nachfrage unelastisch?', ['Angebot'], ['Nachfrage'], ['Unelastische Nachfrage']), ['Unelastische Nachfrage']);
// steht nirgends alles, zählt, worin das meiste steht; ein Wort, das es nirgends gibt, stört nicht
assert.deepEqual(titel('Nachfrage nach Insulin', ['Nachfrage'], ['Angebot']), ['Nachfrage']);
assert.equal(suchFinden([suchEintrag('Nachfrage', '')], suchWorte('Nachfrage nach Insulin')).voll, false);
// … und ein Wort, das nur nebenbei vorkommt, macht noch keinen Treffer; heißt etwas so, dann schon
assert.deepEqual(titel('Zinsen Insulin', ['Kredit', 'Ohne Zinsen geht es nicht.'], ['Zinsen']), ['Zinsen']);
assert.deepEqual(suchWorte('Wann kam Elastizität dran?'), suchWorte('Elastizität'));
assert.deepEqual(suchWorte('Wie funktioniert ein ETF?'), ['etf']);
// der Name eines Fachs grenzt ein, allein ist er ein Wort wie jedes andere
assert.deepEqual(suchFach(suchWorte('Grenzkosten VWL'), ['BWL', 'VWL', 'VWL PS']), { rest: suchWorte('Grenzkosten'), nur: ['VWL', 'VWL PS'] });
for (const q of ['VWL', 'Grenzkosten']) assert.equal(suchFach(suchWorte(q), ['BWL', 'VWL']), null);
assert.deepEqual(suchFach(suchWorte('Mittelwert Statistik 1'), ['Statistik 2', 'Statistik 1']), { rest: suchWorte('Mittelwert'), nur: ['Statistik 1'] });
assert.equal(suchFach(suchWorte('Fehler 1. Art'), ['Mathematik 1']), null);
// vertippt
const nah = (q, ...l) => suchNah(suchWorte(q), l.map(t => ({ titel: t })))?.statt;
assert.deepEqual(nah('Elastizitet der Nachfrage', 'Elastizität', 'Nachfrage', 'Kosten'), ['Elastizität']);
assert.deepEqual(nah('Grentzkosten', 'Externe Grenzkosten', 'Fixkosten'), ['Grenzkosten']);
for (const q of ['Elastizität', 'Quitte', 'ETF', 'Elefantengras']) assert.equal(nah(q, 'Elastizität', 'Kosten', 'Rente', 'AfA'), undefined, q);
// Reihenfolge: genau so heißen, dann im Titel, dann im Text als Wort, dann als Stück eines Wortes
assert.deepEqual(titel('Noten', ['Geld', 'Es gab mehr Banknoten, Banknoten, Banknoten.'], ['Beurteilung', 'Die Noten zählen.'], ['Noten im Semester'], ['Noten']), ['Noten', 'Noten im Semester', 'Beurteilung', 'Geld']);
// genau dieser Begriff, auch mit Kürzel, zwei auf einmal, der längere geht vor
const genau = (q, ...l) => suchGenau(l.map(t => ({ titel: t })), suchWorte(q)).map(b => b.titel);
assert.deepEqual(genau('Was ist eine AG?', 'Aktiengesellschaft (AG)', 'Aktie'), ['Aktiengesellschaft (AG)']);
assert.deepEqual(genau('variable Kosten', 'Kosten', 'Variable Kosten'), ['Variable Kosten']);
assert.deepEqual(genau('Unterschied Aufwand und Ausgabe', 'Aufwand', 'Ausgabe', 'Ertrag'), ['Aufwand', 'Ausgabe']);
assert.deepEqual(genau('Kosten im Handel senken', 'Kosten'), []);  // da geht es um mehr
// Fragen erkennt die App auch ohne Fragezeichen: Nur dann fragt Enter die KI
for (const q of ['Was ist BIP', 'wie funktioniert ein ETF', 'BIP?', 'erklär mir Elastizität', 'Kosten senken ohne dass jemand kündigt']) assert.ok(suchFrage(q), q);
for (const q of ['Elastizität', 'variable Kosten', 'Wienerwald', 'Wer']) assert.ok(!suchFrage(q), q);
assert.equal(zeile(stelle('Masse', 'Die Maße und die Massen.')), 'Die [Maße] und die [Massen].');
// Auszug: Formeln bleiben ganz und werden nicht durchsucht, Zeichen von Markdown verschwinden
assert.equal(zeile(stelle('Ableitung', '**Die Ableitung** einer [Funktion](x) ist \\(f\'(x)=\\frac{dy}{dx}\\).')), "Die [Ableitung] einer Funktion ist <f'(x)=\\frac{dy}{dx}>.");
assert.deepEqual(titel('frac', ['Bruch', 'Es gilt \\(\\frac{1}{2}\\).']), []);
assert.match(zeile(stelle('Ende', `${'Wort '.repeat(60)}\\(a+b\\) am Ende.`, 60)), /^… .*<a\+b> am \[Ende\]\.$/);
const lang = 'Anfang. ' + 'x'.repeat(20) + ' \\(' + 'a + '.repeat(60) + 'b\\) Schluss folgt.';
assert.ok(zeile(stelle('Anfang', lang, 60)).includes('b>'), 'nie mitten durch eine Formel');
assert.match(zeile(stelle('Ende', `Vorher. \\(${'a + '.repeat(60)}b\\) am Ende.`)), /^… <a \+ .*b> am \[Ende\]\.$/);
for (const q of ['(', '\\', '***', '?', '[', '😀']) assert.doesNotThrow(() => titel(q, ['A (B)', '[x]']), q);

// ein ganzes Studium, bei jedem Buchstaben
const viele = Array.from({ length: 4000 }, (_, i) => suchEintrag(`Begriff ${i}`, 'Ein Absatz mit Kosten, Märkten und Nachfrage. '.repeat(8))), t = performance.now();
suchFinden(viele, suchWorte('Kosten der Nachfrage'));
const ms = performance.now() - t;
assert.ok(ms < 1500, `${ms} ms`);
console.log(`Suchen: alles grün, 4000 Einträge ${Math.round(ms)} ms`);
