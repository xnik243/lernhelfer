// Titelbild: was gefragt und gezeichnet wird und wann, ohne Server und ohne KI. node server/titelbild.test.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { bildAuftrag, motivFrage, motivLesen, titelbilder } from './titelbild.mjs';

const md = (schlagzeile, mehr = '') => `*Kopf*\n\n## Auf einen Blick\n- Nur oben\n\n## Zusammenfassung der letzten Einheit\n### Der Köder\nWarum das Kino Popcorn verkauft.\n\`\`\`bild\n<svg>Kurve</svg>\n\`\`\`\n${mehr}\n## Übungsaufgaben\nRechne\n\n\`\`\`json\n${JSON.stringify({ schlagzeile })}\n\`\`\``;

// Die Frage: Fach, Schlagzeile, Themen und Text ohne Schaubilder; was das Konto schon hat, kommt nicht noch einmal
{
  const f = motivFrage('Irgendein Fach', md('Teures Popcorn'), ['a tulip bulb', 'a stopwatch']);
  assert.match(f, /Subject: Irgendein Fach\nHeadline: Teures Popcorn\nTopics: Der Köder\nContent: .*Warum das Kino Popcorn verkauft\./);
  assert.match(f, /choose something else: a tulip bulb; a stopwatch\n/);
  for (const weg of ['Kurve', 'Nur oben', 'Rechne']) assert.ok(!f.includes(weg), weg);
  assert.ok(!motivFrage('F', md('x')).includes('Already used'));
  assert.ok(motivFrage('F', md('x', 'Lang. '.repeat(5000))).length < 8000);
  assert.match(motivFrage('F', 'Nur Text, keine Überschrift'), /Content: Nur Text, keine Überschrift/);
}
assert.deepEqual(motivLesen('{"candidates":["x"],"object":" A door\\nwedge, lying on white paper. ","mark":"the wedge."}'), { ding: 'A door wedge', marke: 'the wedge' });
for (const kaputt of ['', 'Hallo Welt', 'null', '[]', '{"object":"A door"}', '{"object":{"x":1},"mark":"y"}']) assert.throws(() => motivLesen(kaputt), kaputt);
assert.match(bildAuftrag({ ding: 'A door wedge', marke: 'the wedge' }), /One single subject: A door wedge\..*drawn over the wedge,/);

const db = new DatabaseSync(':memory:');
db.exec('pragma foreign_keys = on; create table dateien (konto integer not null, pfad text not null, inhalt blob not null, sha text not null, primary key (konto, pfad))');
let nr = 0, zeit = 1e12, erlaubt = true, gemalt = [], beim = () => {};
const legen = (name, text, konto = 1) => db.prepare('insert into dateien values (?, ?, ?, ?) on conflict (konto, pfad) do update set inhalt = excluded.inhalt, sha = excluded.sha').run(konto, `lernseiten/${name}.md`, Buffer.from(text), 'v' + ++nr);
const T = titelbilder({ db, jetzt: () => zeit, darf: () => erlaubt, malen: async (konto, frage) => {
  const titel = frage.match(/Headline: (.*)/)[1];
  gemalt.push(titel); await beim(titel);
  return { ding: `Ding ${titel}`, bild: Buffer.from(`Bild ${titel} ${gemalt.length}`) };
} });
const lauf = async (konto = 1) => { gemalt = []; await T.ziehen(konto); return gemalt; };
const stand = () => { erlaubt = false; const s = T.stand(1); erlaubt = true; return s; };  // nur ansehen, nichts anstoßen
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
gemalt = []; T.neueAusgabe(2); assert.deepEqual(gemalt, []); T.neueAusgabe(1); assert.deepEqual(gemalt, ['A4']); assert.equal(T.stand(1)['A/2026-10-22'], '', 'die Antwort wartet nicht auf das Bild, sagt aber, dass es kommt');
await new Promise(ok => setTimeout(ok)); assert.ok(stand()['A/2026-10-22']);

// Eine Ausgabe scheitert: Die anderen kommen trotzdem, sie selbst erst nach einer Stunde wieder, danach immer seltener
let mittendrin;
beim = t => { if (t === 'kaputt') throw new Error('abgelehnt'); if (t === 'D1') mittendrin = T.stand(1); };
legen('C/2026-10-03', md('kaputt')); legen('D/2026-10-01', md('D1'));
assert.deepEqual(await lauf(), ['kaputt', 'D1']); assert.deepEqual(await lauf(), []);
assert.deepEqual([mittendrin['C/2026-10-03'], mittendrin['D/2026-10-01']], [undefined, ''], 'auf das gescheiterte wartet niemand');
zeit += 3601e3; assert.deepEqual(await lauf(), ['kaputt']); zeit += 3601e3; assert.deepEqual(await lauf(), []); zeit += 4 * 3600e3; assert.deepEqual(await lauf(), ['kaputt']);
assert.ok(fehlerzeilen.every(z => z === 'Titelbild (Konto 1): abgelehnt'));
// Scheitern zwei hintereinander, liegt es nicht an der Ausgabe: Das Konto wartet eine Stunde
beim = () => { throw new Error('Guthaben leer'); };
for (const n of [1, 2, 3, 4]) legen(`E/2026-11-0${n}`, md('E' + n));
assert.deepEqual(await lauf(), ['E4', 'E3']); assert.deepEqual(await lauf(), []);
beim = () => {}; zeit += 3601e3; assert.deepEqual(await lauf(), ['E4', 'E3', 'E2', 'E1']);

// Gelöscht oder neu geschrieben, während gezeichnet wird: Das Bild gehört nirgends mehr hin. Mit der Ausgabe geht auch ihr Bild
beim = t => { if (t === 'F1') db.exec("delete from dateien where pfad = 'lernseiten/F/2026-11-01.md'"); if (t === 'F2') legen('F/2026-11-02', md('F2 neu')); };
legen('F/2026-11-01', md('F1')); assert.deepEqual(await lauf(), ['F1']); assert.equal(stand()['F/2026-11-01'], undefined);
legen('F/2026-11-02', md('F2')); assert.deepEqual(await lauf(), ['F2', 'F2 neu']); assert.equal(db.prepare("select ding from titelbild where pfad = 'lernseiten/F/2026-11-02.md'").get().ding, 'Ding F2 neu');
beim = () => {}; db.exec("delete from dateien where pfad = 'lernseiten/D/2026-10-01.md'"); assert.equal(stand()['D/2026-10-01'], undefined);

// Zwei Läufe zugleich: Es läuft nur einer, und was inzwischen dazukommt, nimmt er mit
legen('G/2026-11-01', md('G1')); beim = t => { if (t === 'G1') { legen('G/2026-11-08', md('G2')); T.neueAusgabe(1); } };
gemalt = []; await Promise.all([T.ziehen(1), T.ziehen(1)]); assert.deepEqual(gemalt, ['G1', 'G2']);
console.log('Titelbild: ok');
