// Titelseite: was gefragt und gezeichnet wird und wann, ohne Server und ohne KI. node server/titelbild.test.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { alsKi, bildAuftrag, FARBEN, titelbilder, titelFrage, titelLesen, wortStimmt } from './titelbild.mjs';

const md = (schlagzeile, mehr = '') => `*Kopf*\n\n## Auf einen Blick\n- Nur oben\n\n## Zusammenfassung der letzten Einheit\n### Der Köder\nWarum das Kino Popcorn verkauft.\n\`\`\`bild\n<svg>Kurve</svg>\n\`\`\`\n${mehr}\n## Übungsaufgaben\nRechne\n\n\`\`\`json\n${JSON.stringify({ schlagzeile })}\n\`\`\``;

// Die Frage: Fach, Schlagzeile, Themen und Text ohne Schaubilder; was das Konto schon hat, kommt nicht noch einmal
{
  const f = titelFrage('Irgendein Fach', md('Teures Popcorn'), ['ZUFALL: A hand in a bag', 'GRENZEN: A door']);
  assert.match(f, /Subject: Irgendein Fach\nHeadline: Teures Popcorn\nTopics: Der Köder\nContent: .*Warum das Kino Popcorn verkauft\./);
  assert.match(f, /different situation: ZUFALL: A hand in a bag \| GRENZEN: A door\n/);
  for (const weg of ['Kurve', 'Nur oben', 'Rechne']) assert.ok(!f.includes(weg), weg);
  assert.ok(!titelFrage('F', md('x')).includes('Already on other covers'));
  assert.ok(titelFrage('F', md('x', 'Lang. '.repeat(5000))).length < 8000);
  assert.match(titelFrage('F', 'Nur Text, keine Überschrift'), /Content: Nur Text, keine Überschrift/);
}
assert.deepEqual(titelLesen('{"ideas":["x"],"word":" Prüfung","scene":"Students write in\\na hall."}'), { wort: 'PRÜFUNG', szene: 'Students write in a hall' });
assert.equal(titelLesen(JSON.stringify({ word: 'Maß'.normalize('NFD'), scene: 'x' })).wort, 'MASS');
for (const kaputt of ['', 'Hallo Welt', 'null', '[]', '{"word":"Zufall"}', '{"word":"","scene":"x"}', '{"word":"Zwei Wörter","scene":"x"}', '{"word":"A\\"B","scene":"x"}', '{"word":{"x":1},"scene":"y"}']) assert.throws(() => titelLesen(kaputt), kaputt);
{
  const a = bildAuftrag({ wort: 'PRÜFUNG', szene: 'Students write in a hall', farbe: 2 });
  assert.match(a, /Students write in a hall\. Drawn.*and sage green \(#8FB996\) on.*the word "PRÜFUNG" \(the letters P R Ü F U N G\)/);
  assert.doesNotMatch(a, /umlaut|undefined/i, 'das Wort setzt Punkte auf fremde Buchstaben');
}
for (const [gelesen, ok] of [['P-R-Ü-F-U-N-G', true], ['P-R-U\u0308-F-U-N-G\n', true], ['"prüfung"', true], ['P-R-U-F-U-N-G', false], ['P-R-Ü-F-Ü-N-G', false], ['P-R-Ü-F-U-N', false], ['', false]]) assert.equal(wortStimmt(gelesen, 'PRÜFUNG'), ok, gelesen);

const db = new DatabaseSync(':memory:');
db.exec('pragma foreign_keys = on; create table dateien (konto integer not null, pfad text not null, inhalt blob not null, sha text not null, primary key (konto, pfad)); create table konten (id integer primary key); insert into konten values (1), (2), (3)');
let nr = 0, zeit = 1e12, erlaubt = true, gemalt = [], gedruckt = {}, beim = () => {};
const legen = (name, text, konto = 1) => db.prepare('insert into dateien values (?, ?, ?, ?) on conflict (konto, pfad) do update set inhalt = excluded.inhalt, sha = excluded.sha').run(konto, `lernseiten/${name}.md`, Buffer.from(text), 'v' + ++nr);
const start = () => titelbilder({ db, jetzt: () => zeit, darf: () => erlaubt, malen: async (konto, frage, farbe) => {
  const titel = frage.match(/Headline: (.*)/)[1];
  gemalt.push(titel); gedruckt[frage.match(/Subject: (.*)/)[1]] = farbe; await beim(titel);
  return { wort: `WORT ${titel}`, szene: 'x', bild: Buffer.from(`Bild ${titel} ${gemalt.length}`) };
} });
let T = start();
const lauf = async (konto = 1) => { gemalt = []; await T.ziehen(konto); return gemalt; };
const stand = () => { erlaubt = false; const s = T.stand(1).bilder; erlaubt = true; return s; };  // nur ansehen, nichts anstoßen
const fehlerzeilen = []; console.error = x => fehlerzeilen.push(x);

// Zuerst die neueste je Fach, sie steht auf der Startseite. Dann nach Datum, jede einmal. Anderes im Ordner zählt nicht
for (const [n, t] of [['A/2026-10-01', 'A1'], ['A/2026-10-08', 'A2'], ['A/2026-10-15', 'A3'], ['B/2026-10-02', 'B1'], ['B/2026-09-25', 'B0']]) legen(n, md(t));
legen('A/notiz', md('keine Ausgabe')); legen('A/2026-10-15', md('A3'), 2);
assert.deepEqual(await lauf(), ['A3', 'B1', 'A2', 'A1', 'B0']);
assert.deepEqual(await lauf(), [], 'nichts zweimal');
const vorher = stand();
assert.deepEqual(Object.keys(vorher).sort(), ['A/2026-10-01', 'A/2026-10-08', 'A/2026-10-15', 'B/2026-09-25', 'B/2026-10-02']);
assert.equal(Buffer.from(T.bild(1, vorher['A/2026-10-15'])).toString(), 'Bild A3 1');
assert.equal(T.bild(2, vorher['A/2026-10-15']), undefined, 'nur im eigenen Konto');
assert.deepEqual(T.export(1).map(x => x.pfad).sort()[0], 'titelbilder/A/2026-10-01.webp');

// Ergänzt jemand nur etwas in der Ausgabe, bleibt das Bild. Neue Schlagzeile, neues Bild, und bis dahin das alte
legen('A/2026-10-15', md('A3', 'Ein Schaubild mehr')); assert.deepEqual(await lauf(), []); assert.deepEqual(await lauf(), []);
assert.equal(stand()['A/2026-10-15'], vorher['A/2026-10-15']);
legen('A/2026-10-15', md('A3 neu')); assert.equal(stand()['A/2026-10-15'], vorher['A/2026-10-15']);
assert.deepEqual(await lauf(), ['A3 neu']); assert.notEqual(stand()['A/2026-10-15'], vorher['A/2026-10-15']);

// Kein Kontingent: nichts. Konten, die noch nie ein Bild gesehen haben, bekommen mit einer neuen Ausgabe keins
erlaubt = false; legen('A/2026-10-22', md('A4')); assert.deepEqual(await lauf(), []); erlaubt = true;
gemalt = []; T.neueAusgabe(2); assert.deepEqual(gemalt, []); T.neueAusgabe(1); assert.deepEqual(gemalt, ['A4']); assert.equal(T.stand(1).bilder['A/2026-10-22'], '', 'die Antwort wartet nicht auf das Bild, sagt aber, dass es kommt');
await new Promise(ok => setTimeout(ok)); assert.ok(stand()['A/2026-10-22']);

// Eine Ausgabe scheitert: Die anderen kommen trotzdem, sie selbst erst nach einer Stunde wieder, danach immer seltener
let mittendrin;
beim = t => { if (t === 'kaputt') throw new Error('abgelehnt'); if (t === 'D1') mittendrin = T.stand(1).bilder; };
legen('C/2026-10-03', md('kaputt')); legen('D/2026-10-01', md('D1'));
assert.deepEqual(await lauf(), ['kaputt', 'D1']); assert.deepEqual(await lauf(), []);
T = start(); assert.deepEqual(await lauf(), [], 'auch ein Neustart zahlt nicht noch einmal');
assert.deepEqual([mittendrin['C/2026-10-03'], mittendrin['D/2026-10-01']], [undefined, ''], 'auf das gescheiterte wartet niemand');
zeit += 3601e3; assert.deepEqual(await lauf(), ['kaputt']); zeit += 3601e3; assert.deepEqual(await lauf(), []); zeit += 4 * 3600e3; assert.deepEqual(await lauf(), ['kaputt']);
assert.ok(fehlerzeilen.every(z => z === 'Titelbild (Konto 1): abgelehnt'));
// Scheitern zwei hintereinander, liegt es nicht an der Ausgabe: Das Konto wartet eine Stunde, beim nächsten Mal vier, nie mehr als einen Tag. Was schon gescheitert ist, kommt nach den anderen
beim = () => { throw new Error('Guthaben leer'); };
for (const n of [1, 2, 3, 4]) legen(`E/2026-11-0${n}`, md('E' + n));
assert.deepEqual(await lauf(), ['E4', 'E3']); T = start(); assert.deepEqual(await lauf(), []);
zeit += 3601e3; assert.deepEqual(await lauf(), ['E2', 'E1']); beim = () => {}; zeit += 3601e3; assert.deepEqual(await lauf(), []);
zeit += 3 * 3600e3; assert.deepEqual(await lauf(), ['E4', 'E3', 'E2', 'E1']);

// Scheitern gerade die zwei neuesten jedes Mal, bekommen die anderen ihre trotzdem gleich nach der ersten Pause
beim = t => { if (/^L[34]/.test(t)) throw new Error('abgelehnt'); };
for (const n of [1, 2, 3, 4]) legen(`L/2026-11-0${n}`, md('L' + n));
assert.deepEqual(await lauf(), ['L4', 'L3']); zeit += 3601e3; assert.deepEqual(await lauf(), ['L2', 'L1', 'L4', 'L3']);
// Nach einem langen Ausfall geht es spätestens am nächsten Tag weiter, auch wenn nur eine Ausgabe wartet spätestens nach einer Woche
beim = () => { throw new Error('Ausfall'); }; for (let h = 0; h < 90; h++) { zeit += 3600e3; await lauf(); }
beim = () => {}; legen('L/2026-11-05', md('L5')); let h = 0; while (!(await lauf()).includes('L5')) { zeit += 3600e3; h++; } assert.ok(h <= 24, h + ' Stunden');
h = 0; while (Object.keys(stand()).filter(x => x.startsWith('L/')).length < 5) { zeit += 3600e3; await lauf(); h++; } assert.ok(h <= 168, h + ' Stunden');

// Gelöscht oder neu geschrieben, während gezeichnet wird: Das Bild gehört nirgends mehr hin. Mit der Ausgabe geht auch ihr Bild
beim = t => { if (t === 'F1') db.exec("delete from dateien where pfad = 'lernseiten/F/2026-11-01.md'"); if (t === 'F2') legen('F/2026-11-02', md('F2 neu')); };
legen('F/2026-11-01', md('F1')); assert.deepEqual(await lauf(), ['F1']); assert.equal(stand()['F/2026-11-01'], undefined);
legen('F/2026-11-02', md('F2')); assert.deepEqual(await lauf(), ['F2', 'F2 neu']); assert.equal(db.prepare("select wort from titelbild where pfad = 'lernseiten/F/2026-11-02.md'").get().wort, 'WORT F2 neu');
beim = () => {}; db.exec("delete from dateien where pfad = 'lernseiten/D/2026-10-01.md'"); assert.equal(stand()['D/2026-10-01'], undefined);

// Ausgeblendete und zusammengelegte Fächer öffnet niemand: keine Titelseite, bis sie wieder da sind
const profil = p => db.prepare("insert or replace into dateien values (1, 'profil.json', ?, 'p')").run(Buffer.from(typeof p === 'string' ? p : JSON.stringify(p)));
for (const f of ['H', 'I', 'J', 'K', 'K PS']) legen(`${f}/2026-11-01`, md(f));
profil({ aus: ['H'], teile: { I: { '*': 'J' }, K: { PS: 'K PS' } } });
assert.equal(T.stand(1).bilder['H/2026-11-01'], undefined, 'und niemand wartet darauf'); await new Promise(ok => setTimeout(ok));
assert.deepEqual(['H', 'I', 'J', 'K', 'K PS'].map(f => !!stand()[f + '/2026-11-01']), [false, false, true, true, true]);
profil('kaputt'); assert.deepEqual(await lauf(), ['H', 'I']);

// Zwei Läufe zugleich: Es läuft nur einer, und was inzwischen dazukommt, nimmt er mit
legen('G/2026-11-01', md('G1')); beim = t => { if (t === 'G1') { legen('G/2026-11-08', md('G2')); T.neueAusgabe(1); } };
gemalt = []; await Promise.all([T.ziehen(1), T.ziehen(1)]); assert.deepEqual(gemalt, ['G1', 'G2']);

// Jedes Fach behält seine Farbe, auch wenn später eines dazukommt, das im Alphabet davor steht. Erst das neunte teilt sich eine
const quelle = f => db.prepare("insert into dateien values (3, ?, x'7b7d', 'q')").run(`faecher/${f}.json`), soll = o => assert.deepEqual(T.farben(3), o);
beim = () => {}; quelle('Recht'); quelle('Ökonomie'); legen('Biologie/2026-10-01', md('Bio'), 3); soll({ Biologie: 0, Ökonomie: 1, Recht: 2 });
quelle('Anatomie'); soll({ Anatomie: 0, Biologie: 1, Ökonomie: 2, Recht: 3 });  // noch ist nichts gedruckt
await lauf(3); assert.equal(gedruckt.Biologie, 1); quelle('Aa'); soll({ Anatomie: 0, Biologie: 1, Ökonomie: 2, Recht: 3, Aa: 4 });
db.exec("delete from dateien where konto = 3"); legen('Biologie/2026-10-08', md('Bio 2'), 3); await lauf(3); assert.equal(gedruckt.Biologie, 1, 'auch wenn zwischendurch keine Ausgabe da war');
for (const f of 'KLMNOPQ') quelle(f); const alle = Object.values(T.farben(3)); assert.equal(new Set(alle).size, FARBEN.length); assert.equal(alle.length, 11);
assert.deepEqual(T.stand(3).farben, T.farben(3), 'die offene Seite bekommt sie mit den Bildern');
// Umbenannt und zusammengelegt (profil.teile): dieselbe Farbe wie vorher, und die alten Namen nehmen den anderen keine weg
db.prepare("insert into konten values (4)").run(); for (const f of ['Amtstitel', 'Übung dazu', 'Physik']) db.prepare("insert into dateien values (4, ?, x'7b7d', 'q')").run(`faecher/${f}.json`);
db.prepare('insert into fachfarbe values (4, ?, 3)').run('Amtstitel'); db.prepare("insert into dateien values (4, 'profil.json', ?, 'q')").run(Buffer.from(JSON.stringify({ teile: { Amtstitel: { '*': 'Chemie' }, 'Übung dazu': { '*': 'Chemie' } } })));
assert.deepEqual(T.farben(4), { Amtstitel: 3, Chemie: 3, Physik: 0 });
db.exec("insert into titelpause values (3, '', 1, 1); delete from konten where id = 3"); for (const t of ['fachfarbe', 'titelpause']) assert.equal(db.prepare(`select count(*) n from ${t} where konto = 3`).get().n, 0, t);
console.log('Titelbild: ok');

// Kennzeichnung: XMP kommt dazu, das Bild bleibt, zweimal schadet nicht, Fremdes bleibt unberührt
{
  const klein = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64'), m = alsKi(klein);
  assert.equal(m.toString('latin1', 12, 16), 'VP8X'); assert.equal(m[20] & 4, 4); assert.equal(m.readUIntLE(24, 3) + 1, 1); assert.equal(m.readUInt32LE(4), m.length - 8);
  assert.ok(m.includes(klein.subarray(12)) && m.includes('trainedAlgorithmicMedia')); assert.deepEqual(alsKi(m), m);
  assert.deepEqual(alsKi(Buffer.from('RIFF....WEBP1')), Buffer.from('RIFF....WEBP1'));
}
