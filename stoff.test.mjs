// Prüfungsstoff: Belege, Teile und eine Datei mit KI-Attrappe prüfen, ohne Browser. node stoff.test.mjs
import assert from 'node:assert/strict';
import { stoffAltklausur, stoffBereich, stoffBeleg, stoffDatei, stoffQuellen, stoffThemen, stoffIndex, stoffMarken, stoffName, stoffTitel } from './stoff.mjs';

const folie = `[Seite 1]\nRechtsformwahl: Personen- und Kapitalgesellschaften\n[Seite 2]\nAnlässe für Rechtsformwahl\n‣ Gründung eines Unternehmens\n‣ Rechtsformwechsel bei Wachstum
[Seite 3]\nDie GmbH haftet nur mit dem Gesellschaftsvermögen, die Gesellschafter nicht persönlich.`;
const ix = stoffIndex(folie);
assert.ok(stoffBeleg('Die GmbH haftet nur mit dem Gesellschaftsvermögen', ix), 'wörtlicher Beleg');
assert.ok(stoffBeleg('Die GmbH haftet nur mit ihrem Gesellschaftsvermögen', ix), 'ein Wort anders geht durch');
assert.ok(!stoffBeleg('Die AG haftet mit dem Grundkapital der Aktionäre', ix), 'erfundener Beleg fliegt raus');
assert.ok(!stoffBeleg('', ix), 'ohne Beleg nichts');
assert.ok(stoffTitel('Haftung der GmbH', ix), 'Titel mit Wörtern der Folie');
assert.ok(!stoffTitel('Principal-Agent-Theorie', ix), 'Titel, der nicht in der Datei steht');
const ixL = stoffIndex('Rechenregel loga(x·y)=loga(x)+loga(y) für Logarithmen');  // PDF-Text ohne Tiefstellung
assert.ok(stoffTitel('Rechenregel \\(\\log_a(x \\cdot y)=\\log_a(x)+\\log_a(y)\\)', ixL), 'LaTeX-Befehle zählen nicht als fremde Wörter');
assert.ok(!stoffTitel('Kettenregel \\(\\frac{d}{dx}\\)', ixL), 'erfundener Titel bleibt erfunden, auch mit LaTeX');

const echt = stoffMarken(folie);
assert.equal(echt.echt, true); assert.deepEqual(Object.keys(echt.teile), ['1', '2', '3']);
const ohne = stoffMarken('Zeile\n'.repeat(1000));
assert.equal(ohne.echt, false); assert.ok(Object.keys(ohne.teile).length >= 3, 'ohne Marken: eigene Abschnitte');
assert.ok(Object.values(ohne.teile).join('') === 'Zeile\n'.repeat(1000), 'Abschnitte verlieren nichts');
assert.match(ohne.text, /^\[Abschnitt 1\]/);

assert.equal(stoffBereich([7, 3, 4, 5, 9]), '3–5, 7, 9');
assert.equal(stoffName('VO Folien/VO_04-Rechtsformwahl-261014.pdf'), stoffName('VO_04-Rechtsformwahl-261014'));
assert.notEqual(stoffName('vo1.pdf'), stoffName('vo10.pdf'));

// Eine Datei: Erfundenes fliegt raus, ein vergessener Teil wird nachgefragt und bleibt offen, wenn die Nachfrage nichts bringt
const lang = folie + '\n[Seite 4]\n' + 'Die Kommanditgesellschaft hat Komplementäre und Kommanditisten mit beschränkter Haftung. '.repeat(3);
const antworten = [{ rolle: 'stoff', titel: 'Rechtsformwahl', ohne: [{ teil: 1, grund: 'Titelseite' }, { teil: 99, grund: 'gibt es nicht' }], themen: [
  { titel: 'Anlässe für Rechtsformwahl', teile: [2], beleg: 'Anlässe für Rechtsformwahl', punkte: [{ titel: 'Gründung eines Unternehmens', teil: 2, beleg: 'Gründung eines Unternehmens' },
    { titel: 'Principal-Agent-Theorie', teil: 2, beleg: 'Der Prinzipal beauftragt einen Agenten' }] },
  { titel: 'Haftung der GmbH', teile: [3], beleg: 'Die GmbH haftet nur mit dem Gesellschaftsvermögen', punkte: [] }] }, { themen: [], ohne: [] }];
const fragen = [], t = { was: '' };
const e = await stoffDatei({ fach: 'BWL', studium: '1. Semester', heute: '2026-12-04', t, frage: async m => { fragen.push(m); return '```json\n' + JSON.stringify(antworten.shift()) + '\n```'; } }, { datei: 'VO/VO_01.pdf', text: lang });
assert.deepEqual(e.themen.map(th => th.titel), ['Anlässe für Rechtsformwahl', 'Haftung der GmbH']);
assert.deepEqual(e.themen[0].punkte.map(p => p.titel), ['Gründung eines Unternehmens']); assert.deepEqual(e.weg, ['Principal-Agent-Theorie']);
assert.deepEqual(e.ohne.map(o => o.teil), [1], 'erfundene Teilnummer fliegt raus');
assert.equal(fragen.length, 2, 'fehlender Teil wird einmal nachgefragt'); assert.match(fragen[1].at(-1).content, /: 4\./);
assert.deepEqual(e.offen, [4], 'was danach fehlt, bleibt offen'); assert.ok(e.zeit && e.h);

// Kaputtes JSON: Zeilenumbruch im Text und Komma vor ] repariert die App selbst; ein ungeschütztes Anführungszeichen fragt einmal nach
const gut = { rolle: 'stoff', titel: 'Rechtsformwahl', ohne: [{ teil: 1, grund: 'Titelseite' }], themen: [{ titel: 'Haftung der GmbH', teile: [2, 3, 4], beleg: 'Die GmbH haftet nur mit dem Gesellschaftsvermögen', punkte: [] }] };
const kaputt = [JSON.stringify(gut).replace('Titelseite', 'Titel\nseite').replace(']}]', ']},]'), '{"rolle": "stoff", "titel": "Die "GmbH"", "themen": []}', JSON.stringify(gut)];
const nochmal = [], f2 = async m => { nochmal.push(m); return kaputt.shift(); };
assert.deepEqual((await stoffDatei({ fach: 'BWL', studium: '1', heute: '2026-12-04', t, frage: f2 }, { datei: 'VO/VO_01.pdf', text: lang })).themen.map(th => th.titel), ['Haftung der GmbH']);
assert.equal(nochmal.length, 1, 'repariert ohne Nachfrage');
assert.deepEqual((await stoffDatei({ fach: 'BWL', studium: '1', heute: '2026-12-04', t, frage: f2 }, { datei: 'VO/VO_01.pdf', text: lang })).themen.map(th => th.titel), ['Haftung der GmbH']);
assert.equal(nochmal.length, 3, 'kaputt: einmal nachgefragt'); assert.match(nochmal[2].at(-1).content, /kein gültiges JSON/); assert.equal(nochmal[2].at(-2).role, 'assistant');
// Englische Folien: geprüft wird der englische Titel, "de" kommt zum Anzeigen mit; gleich wie der Titel: weggelassen
const en = '[Seite 1]\nThe Cost-Benefit Principle: take an action if and only if the extra benefits are at least as great as the extra costs. '.repeat(2);
const eng = await stoffDatei({ fach: 'VWL', studium: '1', heute: '2026-12-04', t, frage: async () => JSON.stringify({ rolle: 'stoff', titel: 'Cost-Benefit Principle', de: 'Kosten-Nutzen-Prinzip', ohne: [],
  themen: [{ titel: 'The Cost-Benefit Principle', de: 'Das Kosten-Nutzen-Prinzip', teile: [1], beleg: 'take an action if and only if the extra benefits', punkte: [
    { titel: 'Extra benefits and extra costs', de: 'Zusätzlicher Nutzen und zusätzliche Kosten', teil: 1, beleg: 'the extra benefits are at least as great as the extra costs' },
    { titel: 'Cost-Benefit Principle', de: 'cost-benefit principle', teil: 1, beleg: 'The Cost-Benefit Principle: take an action' }] }] }) }, { datei: 'VO/Ch1.pdf', text: en });
assert.equal(eng.de, 'Kosten-Nutzen-Prinzip'); assert.equal(eng.themen[0].de, 'Das Kosten-Nutzen-Prinzip');
assert.deepEqual(eng.themen[0].punkte.map(p => p.de), ['Zusätzlicher Nutzen und zusätzliche Kosten', undefined]);
await assert.rejects(stoffDatei({ fach: 'BWL', studium: '1', heute: '2026-12-04', t, frage: async () => 'Tut mir leid.' }, { datei: 'VO/VO_01.pdf', text: lang }), /zweiten Versuch/);
console.log('Prüfungsstoff: ok');

// Altklausuren: nur Aufgaben mit echtem Beleg, Nummern werden zu Themen-Schlüsseln, unbekannte Nummern fallen weg
const xL = { dateien: { 'VO/a.pdf': { rolle: 'stoff', themen: [{ titel: 'Haftung' }, { titel: 'Elasticity', de: 'Elastizität' }] }, 'VO/b.pdf': { rolle: 'hilfe', themen: [{ titel: 'x' }] } } };
const thL = stoffThemen(xL);
assert.deepEqual(thL.map(t => t.titel), ['Haftung', 'Elasticity (Elastizität)']);
const altQ = stoffQuellen([{ datei: 'Hochgeladen/k1.pdf', art: 'altklausur', text: 'Aufgabe 1: Berechnen Sie die Preiselastizität der Nachfrage bei p = 4.' }]);
assert.equal(altQ.alt.length, 1); assert.equal(altQ.stoff.length, 0, 'Altklausur ist kein Stoff');
const altE = await stoffAltklausur({ fach: 'VWL', studium: 'x', t: {}, frage: async () => JSON.stringify({ aufgaben: [
  { beleg: 'Berechnen Sie die Preiselastizität der Nachfrage', datei: 'k1.pdf', themen: [2, 2, 9] }, { beleg: 'Erklären Sie das Coase-Theorem ausführlich', themen: [1] }] }) },
  { dateien: altQ.alt, themen: thL });
assert.deepEqual(altE.aufgaben.map(a => a.themen), [['VO/a.pdf|Elasticity']], 'Altklausur-Zuordnung');
