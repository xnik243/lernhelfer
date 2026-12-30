// Prüfungsstoff: Belege, Teile und eine Datei mit KI-Attrappe prüfen, ohne Browser. node stoff.test.mjs
import assert from 'node:assert/strict';
import { stoffAltklausur, stoffBereich, stoffBeleg, stoffDatei, stoffQuelle, stoffQuellen, stoffThemen, stoffIndex, stoffMarken, stoffName, stoffTitel, stoffZuordnung, stoffTage, stoffUebung, stoffUebungQuellen, kiJson } from './stoff.mjs';

// LaTeX, das in JSON ein Steuerzeichen ist, bleibt LaTeX, ein echter Zeilenumbruch bleibt einer, auch neben einer Formel
assert.equal(kiJson(String.raw`{"d":"\\(a \neq \frac{1}{2}\\)\nBeispiel\nnull\ne.U. \\(b\ne 0\\)"}`).d, '\\(a \\neq \\frac{1}{2}\\)\nBeispiel\nnull\ne.U. \\(b\\ne 0\\)');
assert.equal(kiJson(String.raw`{"d":"\\(a \ne b\\), \\(\nu\\)\nless is more\ne-Commerce\nu.a."}`).d, '\\(a \\ne b\\), \\(\\nu\\)\nless is more\ne-Commerce\nu.a.');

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

// Formeln: Der Name der Regel steht nicht auf der Folie, der Beleg schon. Ohne echten Beleg fällt auch eine Formel weg
const formel = await stoffDatei({ fach: 'Mathe', studium: '1', heute: '2026-12-04', t, frage: async () => JSON.stringify({ rolle: 'stoff', titel: 'Integralrechnung', ohne: [],
  themen: [{ titel: 'Integralrechnung', teile: [1], beleg: 'Integralrechnung Satz 4.7', punkte: [{ titel: 'Potenzregel \\(\\int x^a\\,dx\\)', teil: 1, beleg: 'Satz 4.7: Potenzen' }, { titel: 'Substitution \\(u=g(x)\\)', teil: 1, beleg: 'Satz 5.1: Substitution' }] }] }) }, { datei: 'VO/T3.pdf', text: '[Seite 1]\nIntegralrechnung Satz 4.7: Potenzen Z xa dx' });
assert.deepEqual([formel.themen[0].punkte.map(p => p.titel), formel.weg], [['Potenzregel \\(\\int x^a\\,dx\\)'], ['Substitution \\(u=g(x)\\)']]);
// Altklausuren: nur Aufgaben mit echtem Beleg, Nummern werden zu Themen-Schlüsseln, unbekannte Nummern fallen weg
const xL = { dateien: { 'VO/a.pdf': { rolle: 'stoff', themen: [{ titel: 'Haftung' }, { titel: 'Elasticity', de: 'Elastizität' }] }, 'VO/b.pdf': { rolle: 'hilfe', themen: [{ titel: 'x' }] } } };
const thL = stoffThemen(xL);
assert.deepEqual(thL.map(t => t.titel), ['Haftung', 'Elasticity (Elastizität)']);
const unlesbar = '(Text nicht lesbar: die PDF ist beschädigt)', guteQ = stoffQuellen([{ datei: 'VO Folien/1.pdf', art: 'folien', text: 'Angebot und Nachfrage' }, { datei: 'VO Folien/2.pdf', art: 'folien', text: unlesbar },
  { datei: 'VO Syllabus/Prüfung.pdf', art: 'syllabus', text: unlesbar }, { datei: 'Hochgeladen/k.pdf', art: 'altklausur', text: unlesbar }]);
assert.deepEqual([guteQ.stoff.map(d => d.datei), guteQ.rahmen, guteQ.alt], [['VO Folien/1.pdf'], [], []], 'was nicht lesbar war, kostet keine KI');
const altQ = stoffQuellen([{ datei: 'Hochgeladen/k1.pdf', art: 'altklausur', text: 'Aufgabe 1: Berechnen Sie die Preiselastizität der Nachfrage bei p = 4.' }]);
assert.equal(altQ.alt.length, 1); assert.equal(altQ.stoff.length, 0, 'Altklausur ist kein Stoff');
const altE = await stoffAltklausur({ fach: 'VWL', studium: 'x', t: {}, frage: async () => JSON.stringify({ aufgaben: [
  { beleg: 'Berechnen Sie die Preiselastizität der Nachfrage', datei: 'k1.pdf', themen: [2, 2, 9] }, { beleg: 'Erklären Sie das Coase-Theorem ausführlich', themen: [1] }] }) },
  { dateien: altQ.alt, themen: thL });
assert.deepEqual(altE.aufgaben.map(a => a.themen), [['VO/a.pdf|Elasticity']], 'Altklausur-Zuordnung');

// PDF-Text mit Ligatur und abgetrenntem Umlaut belegt, was die KI normal schreibt (so fiel „Effizienz von Märkten“ aus dem VWL-Terminplan)
assert.ok(stoffBeleg('19.10. 5 Effizienz von Märkten Mankiw, Kap 7', stoffIndex('19.10./21.10. 5 Eﬃzienz von M¨arkten Mankiw, Kap 7')), 'Ligaturen im Beleg');
// Quelle-Zeilen: „und“ im Dateinamen trennt nicht, zwischen zwei Dateien schon, zwischen Seiten nicht
{ const a = performance.now(); stoffQuelle('vo1.pdf, S. 12345678901234567'); stoffQuelle('a' + ' '.repeat(1e5) + 'b'); assert.ok(performance.now() - a < 500, 'eine kaputte Zeile hält den Server nicht an'); }
assert.deepEqual(stoffQuelle('VO_03_Von Tulpen und Bitcoins.pdf, S. 4–6; vo2.pdf, Folie 3 und 5 und vo9.pdf, S. 1'),
  [{ name: 'vo03vontulpenundbitcoins', nr: [4, 5, 6] }, { name: 'vo2', nr: [3, 5] }, { name: 'vo9', nr: [1] }]);
// Woche und Link: Terminplan vor Ausgabe; die Wiederholung über die halbe Datei verliert gegen den genauen Teil;
// Ausgaben ohne Quelle-Zeile zählen über die Überschrift; eine Datei ohne Termin rutscht zwischen ihre Nachbarn
const ix2 = s => stoffIndex(s);
const tl = [{ datum: '2026-10-12', i: 0, ix: ix2('Angebot und Nachfrage'), quellen: [{ name: 'vo3', nr: [4, 5, 6] }] },
  { datum: '2026-10-16', i: 2, ix: ix2('Preiselastizität der Nachfrage'), quellen: [] },
  { datum: '2026-10-20', i: 1, ix: ix2('Konsumentenrente und Produzentenrente'), quellen: [] },
  { datum: '2026-10-20', i: 3, ix: ix2('Gesamtrente und Effizienz'), quellen: [] },
  { datum: '2026-12-08', i: 0, ix: ix2('Wiederholung'), quellen: [{ name: 'vo3', nr: [...Array(30)].map((_, n) => n + 2) }, { name: 'vo5', nr: [1, 2, 3, 4, 5, 6, 7, 8] }] }];
const zl = stoffZuordnung([
  { d: { datei: 'VO/vo3.pdf' }, e: { titel: 'Angebot', echt: true, themen: [{ titel: 'Nachfragekurve', teile: [5] }, { titel: 'Gleichgewicht', teile: [20] }] } },
  { d: { datei: 'VO/vo4.pdf' }, e: { titel: 'Elastizitäten', echt: true, themen: [{ titel: 'Preiselastizität der Nachfrage', teile: [3] }] } },
  { d: { datei: 'VO/vo5.pdf' }, e: { titel: 'Effizienz', echt: true, themen: [{ titel: 'Konsumentenrente', teile: [2] }, { titel: 'Gesamtrente', teile: [5] }, { titel: 'Marktversagen', teile: [9] }] } },
  { d: { datei: 'VO/vo6.pdf' }, e: { titel: 'Steuern', echt: true, themen: [{ titel: 'Steuerinzidenz', teile: [1] }] } }],
  tl, [{ titel: 'Angebot', datum: '2026-10-12', datei: 'vo3.pdf' }, { titel: 'Elastizitäten', datum: '2026-10-15', datei: 'vo4.pdf' }, { titel: 'Steuern', datum: '2026-10-22', datei: 'vo6.pdf' }]);
assert.deepEqual(zl.map(z => z.datum), ['2026-10-12', '2026-10-15', '2026-10-20', '2026-10-22'], 'Woche aus dem Plan, sonst aus der Ausgabe');
assert.deepEqual(zl[0].ziele, [{ datum: '2026-10-12', i: 0 }, { datum: '2026-12-08', i: 0 }], 'genauer Teil schlägt die Wiederholung');
assert.deepEqual(zl[1].ziele, [{ datum: '2026-10-16', i: 2 }], 'Ausgabe ohne Quelle-Zeile über die Überschrift');
assert.deepEqual(zl[2].ziele.map(z => z?.datum), ['2026-10-20', '2026-10-20', undefined]); assert.equal(zl[2].plan, false);
assert.equal(zl[3].ziele[0], null, 'nichts erfunden: ohne Teil kein Link');
assert.equal(stoffZuordnung([{ d: { datei: 'vo7.pdf' }, e: { titel: 'X', echt: true, themen: [{ titel: 'Y', teile: [1] }] } }], tl)[0].datum, null, 'ohne Plan und Ausgabe kein Termin');
console.log('Zuordnung: ok');
// Der Prüfungstermin steht oft nur auf einer Folie: genau diese Seiten, nicht jede, auf der das Wort vorkommt
{ const { stoffPruefungsSeiten } = await import('./stoff.mjs');
  const s = stoffPruefungsSeiten([{ datei: 'VO/14.pdf', text: '[Seite 25]\nLieferketten\n[Seite 26]\nPrüfung\nErste Möglichkeit: Dienstag 15. Dezember um 14 Uhr.\n[Seite 27]\nPrüfungsmodus: 31 Fragen' }, { datei: 'VO/8.pdf', text: '[Seite 1]\nSorry, ich habe die Klausur verhauen.\n[Seite 2]\nAm 3. Mai 1998 gegründet' }, { datei: 'VO/1.pdf', text: 'Klausur in jeder Prüfungswoche' }]);
  assert.deepEqual(s.map(d => [d.datei, d.art, d.text.trim()]), [['VO/14.pdf', 'folien', '[Seite 26]\nPrüfung\nErste Möglichkeit: Dienstag 15. Dezember um 14 Uhr.'], ['VO/1.pdf', 'folien', 'Klausur in jeder Prüfungswoche']]);
  console.log('Prüfungsseiten: ok'); }
// Proseminar und Übung: Abgaben, Tests und Präsentationen mit Tag. PDFs ziehen Ziffern auseinander, die KI rechnet gern Tage aus, die nirgends stehen
{
  const datei = (name, art, text) => ({ datei: name, art, text });
  const alle = [datei('VO Syllabus/Syllabus.pdf', 'syllabus', 'Prüfung am 1.2.2027'), datei('PS Folien/EH 1.pdf', 'ps', 'Marken'), datei('PS Syllabus/Syllabus_PS.pdf', 'ps', 'Abgabe 7 (Gruppe)\nForschungsprojekt\nDeadline: 1 1 .01 . 2 7 (23:59 Uhr)\nPr¨ asentationen 13.1.2027 und January 20\nAbgabe 8 am 11.01.27\nPS-Tests 60 Punkte')];
  assert.deepEqual(stoffUebungQuellen(alle, false).map(d => d.datei), ['PS Syllabus/Syllabus_PS.pdf'], 'neben einer Vorlesung nur die Übung');
  assert.deepEqual(stoffUebungQuellen([datei('Week 1/Task list 1.docx', 'folien', 'x'), datei('General information/Syllabus.docx', 'folien', 'x')], true).map(d => d.datei), ['General information/Syllabus.docx'], 'reine Übung: auch ohne Kürzel im Ordner');
  assert.deepEqual([...stoffTage('1 1 .01 . 2 7, 0 2 .11. (23:59), 3. Dezember, March 5th, 2027-04-09')].sort(), ['01-11', '03-05', '04-09', '11-02', '12-03']);
  assert.deepEqual([...stoffTage('Präsentationen am 13., 20. und 27. Jänner, Klausur 1./2.2., March 5, 12 and 19, am 12.11., 16.12. um 16:30, 4. Mai')].sort(), ['01-13', '01-20', '01-27', '02-01', '02-02', '03-05', '03-12', '03-19', '05-04', '11-12', '12-16'], 'der Monat steht nur einmal');
  { const an = performance.now(); stoffTage('1,'.repeat(12500)); assert.ok(performance.now() - an < 3000, 'eine lange Zahlenliste hält den Server nicht auf'); }
  assert.equal(stoffUebungQuellen([...Array(9)].map((_, i) => datei(`PS Aufgaben/Aufgabenliste ${i}.pdf`, 'ps', `Liste ${i}`)).concat(datei('PS Organisatorisches/Klausur.pdf', 'ps', 'Klausur am 1.2.')), false)[0].datei, 'PS Organisatorisches/Klausur.pdf', 'Aufgabenlisten verdrängen nichts');
  let gefragt = '';
  const r = await stoffUebung({ fach: 'Marketing', studium: 'Studium', heute: '2026-12-30', t: {}, frage: async m => { gefragt = m[0].content; return JSON.stringify({
    termine: [{ art: 'Abgabe', titel: 'Abgabe 7: Forschungsprojekt', datum: '2027-01-11', zeit: '23:59', beleg: 'Deadline: 11.01.27' }, { art: 'Abgabe', titel: 'Abgabe 8', datum: '2027-01-11', zeit: null, beleg: 'Abgabe 8 am 11.01.27' },
      { art: 'Präsentation', titel: 'Gruppen 1 bis 4', datum: '2027-01-13', zeit: 'null', beleg: 'Präsentationen 13.1.2027' }, { art: 'Präsentation', titel: 'Präsentationen', datum: '2027-01-27', beleg: 'Präsentationen 13.1.2027' },
      { art: 'Quatsch', titel: 'PS-Test', datum: '2027-01-20', beleg: 'PS-Tests 60 Punkte' }, { art: 'Test', titel: 'Alt', datum: '2019-01-20', beleg: 'January 20' }],
    bewertung: [{ text: 'PS-Tests: 60 Punkte', beleg: 'PS-Tests 60 Punkte' }, { text: 'Mitarbeit: 10 Punkte', beleg: 'Mitarbeit bringt zehn Punkte' }] }); } }, { dateien: stoffUebungQuellen(alle, false) });
  assert.deepEqual(r.termine, [{ titel: 'Abgabe 7: Forschungsprojekt und Abgabe 8', datum: '2027-01-11', zeit: '23:59' }, { titel: 'Präsentation: Gruppen 1 bis 4', datum: '2027-01-13', zeit: null }, { titel: 'PS-Test', datum: '2027-01-20', zeit: null }],
    'ein Tag, ein Eintrag; was nicht in den Unterlagen steht oder in einem anderen Jahr liegt, fällt weg');
  assert.deepEqual(r.bewertung, ['PS-Tests: 60 Punkte']);
  assert.ok(gefragt.includes('Forschungsprojekt') && !gefragt.includes('1.2.2027'));
}
