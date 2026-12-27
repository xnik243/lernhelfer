// Lernzettel: Rechnungen prüfen, schreiben und wann, ohne Server und ohne KI. node server/lernzettel.test.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { funde, lernzettel, loeseFrage, PRUEF_KI, pruefFrage, rechenfehler, rechne, schreibFrage, SCHREIB_KI, schreiben, zettelLesen } from './lernzettel.mjs';

for (const [s, v] of [['½ · (10 − 6) · 40', 80], ['1.200 · 1,05^2', 1323], ['−3²', -9], ['45 ÷ 75', 0.6], ['2(3+4)', 14], ['30 %', 0.3], ['2^-1', 0.5], ['ln(1)', 0], ['4P', null], ['', null], ['3 +', null], ['1 ÷ 0', null]]) assert.equal(rechne(s) ?? null, v, s);
for (const [s, falsch] of [['Gewinn: 35 · 32 = 1.120 Euro und 1.120 − 400 = 720.', 0], ['5 · 28 = 141 Euro', 1], ['45 ÷ 75 = 0,6 = 60 %', 0], ['1200 ÷ 1,05^3 ≈ 1036,61', 0], ['1200 ÷ 1,05^3 ≈ 1036,57', 1], ['1 ÷ 3 = 0,33', 0], ['ln(1,15763)/ln(1,05) ≈ 3', 0],
  ['ATC(32) = 12,5 + 3 + 16', 0], ['**P = 8** und Q = 28', 0], ['60 − 4P = −20 + 6P → P = 8', 0], ['\\(3 · 4 = 13\\)', 1], ['Es bleibt 3 < 4', 0],
  ['\\(-2\\cdot 625+2500-400=850\\)', 0], ['\\(-2\\cdot 625+2500-400=851\\)', 1], ['\\(\\frac{1}{2}\\cdot 6\\cdot 6=18\\)', 0], ['\\(\\frac12\\cdot 6\\cdot 6=19\\)', 1], ['\\(\\sqrt{16}+2=6\\)', 0], ['\\(1{,}05^{2}\\approx 1{,}10\\)', 0], ['\\(2^{3}=9\\)', 1]]) assert.equal(rechenfehler(s).length, falsch, s);

const TEXT = '### Kapitel\nEin Satz, der etwas erklärt. '.repeat(1) + 'Noch mehr Stoff. '.repeat(100), md = (text = TEXT) => `*Kopf*\n\n## Auf einen Blick\n- Termin am Montag\n\n## Zusammenfassung der letzten Einheit\n${text}\n\`\`\`bild\n<svg>Kurve</svg>\n\`\`\`\n\n## Übungsaufgaben\n### Aufgabe\nRechne.\n\n\`\`\`json\n{}\n\`\`\`\n`;
{
  const f = schreibFrage('Irgendein Fach', md());
  assert.match(f, /im Fach Irgendein Fach zu behalten/); assert.match(f, /Noch mehr Stoff\./); assert.match(f, /## Übungsaufgaben\n### Aufgabe/);
  for (const weg of ['Kurve', 'Termin am Montag', 'undefined']) assert.ok(!f.includes(weg), weg);
  assert.match(f, /In keinem Schritt wird gerechnet/); assert.match(schreibFrage('F', md(TEXT + '\\(a\\) und \\(b\\), also 2 · 3 = 6')), /Es ist eine Rechenaufgabe/);
}
const roh = (anders = x => x) => JSON.stringify(anders({ aufgabe: { titel: 'Titel', text: 'Angabe', schritte: [1, 2, 3].map(i => ({ frage: `Frage ${i}`, richtig: `Richtig ${i}`, falsch: [[`A${i}`, 'weil A'], [`B${i}`, 'weil B']], zeile: ['Name', '2 · 3 = **6**'] })) },
  zettel: { beispiel: '', zeilen: [1, 2, 3, 4].map(i => ({ name: `Zeile ${i}`, formel: '', merke: 'Merke', falle: 'Falle' })) } }));
const richtige = z => z.aufgabe.schritte.map(s => s.wahl.findIndex(w => w.length === 1) + 1), z0 = zettelLesen(roh());
assert.deepEqual(z0, zettelLesen('```json\n' + roh() + '\n```'), 'gemischt wird immer gleich');
assert.ok(z0.aufgabe.schritte.every(s => s.wahl.filter(w => w.length === 1).length === 1 && s.wahl.length === 3));
for (const kaputt of ['', 'Hallo', '{}', roh(x => { x.aufgabe.schritte[1].falsch = []; return x; }), roh(x => { x.zettel.zeilen = []; return x; }), roh(x => { x.aufgabe.schritte[0].richtig = ''; return x; })]) assert.throws(() => zettelLesen(kaputt), undefined, kaputt.slice(0, 40));
assert.ok(!loeseFrage(z0, 'F', md()).includes('weil A'), 'wer blind nachlöst, sieht die Lösung nicht'); assert.match(pruefFrage(z0, 'F', md()), /weil A/);
assert.throws(() => funde('{"antworten":[1]}', '{"aufgabe":[],"zettel":[]}', z0), /unvollständig/);

// Schreiben: Ein Fund kommt zurück an die KI. Was nach drei Runden strittig ist, fällt weg, und nur das
const spielen = async (antworten, loesen = richtige, pruefen = () => ({ aufgabe: [], zettel: [] })) => {
  const verlauf = []; let n = 0;
  const z = await schreiben(async (m, v) => {
    if (m === SCHREIB_KI) { verlauf.push(v.at(-1).content); return antworten[Math.min(n++, antworten.length - 1)]; }
    assert.equal(m, PRUEF_KI);
    const jetzt = zettelLesen(antworten[Math.min(n, antworten.length) - 1]);
    return JSON.stringify(v[0].content.startsWith('Löse') ? { antworten: loesen(jetzt), gruende: [] } : pruefen(jetzt));
  }, 'F', md());
  return { ...z, verlauf };
};
assert.equal((await spielen([roh()])).runden, 1);
{
  const falsch = roh(x => { x.zettel.zeilen[1].merke = '3 · 3 = 10'; return x; }), z = await spielen([falsch, roh()]);
  assert.equal(z.runden, 2); assert.match(z.verlauf[1], /Zeile 2.*„3 · 3 = 10“ stimmt nicht/); assert.equal(z.zettel.zeilen.length, 4);
  const bleibt = await spielen([falsch]);
  assert.equal(bleibt.runden, 3); assert.deepEqual(bleibt.zettel.zeilen.map(x => x.name), ['Zeile 1', 'Zeile 3', 'Zeile 4']); assert.ok(bleibt.aufgabe);
}
assert.equal((await spielen([roh()], z => richtige(z).map((x, i) => i ? x : 0))).aufgabe, null, 'mehr als eine richtige Antwort');
assert.equal((await spielen([roh()], z => richtige(z).map((x, i) => i ? x : x % 3 + 1))).aufgabe, null, 'eine andere Antwort stimmt');
{
  const z = await spielen([roh()], richtige, z => ({ aufgabe: [{ schritt: 1, antwort: z.aufgabe.schritte[0].wahl.findIndex(w => w[0] === 'A1') + 1, grund: 'x' }], zettel: [{ zeile: 4, grund: 'y' }] }));
  assert.deepEqual(z.aufgabe.schritte.map(s => s.wahl.length), [2, 3, 3]); assert.equal(z.zettel.zeilen.length, 3);
}
await assert.rejects(spielen([roh()], richtige, () => ({ aufgabe: [], zettel: [{ zeile: 1, grund: 'x' }, { zeile: 2, grund: 'x' }] })), /strittig/);

// Speichern: erst beim Öffnen, nie doppelt, neu nur bei neuem Text
const db = new DatabaseSync(':memory:');
db.exec('pragma foreign_keys = on; create table konten (id integer primary key); create table dateien (konto integer not null, pfad text not null, inhalt blob not null, sha text not null, primary key (konto, pfad)); insert into konten values (1), (2)');
let zeit = 1e12, nr = 0, erlaubt = true, aufrufe = [], halt = null, kaputt = false;
const speichern = (pfad, text, konto = 1) => db.prepare('insert into dateien values (?, ?, ?, ?) on conflict (konto, pfad) do update set inhalt = excluded.inhalt, sha = excluded.sha').run(konto, pfad, Buffer.from(text), 's' + ++nr);
const L = lernzettel({ db, darf: () => erlaubt, jetzt: () => zeit, ki: async (konto, m, v) => {
  if (m === SCHREIB_KI) { aufrufe.push(v[0].content.match(/Marke (\w+)/)?.[1]); await halt; if (kaputt) throw new Error('kaputt'); return roh(); }
  return JSON.stringify(v[0].content.startsWith('Löse') ? { antworten: richtige(z0) } : { aufgabe: [], zettel: [] });
} });
const ruhe = async () => { for (let i = 0; i < 40; i++) await new Promise(setImmediate); }, P = d => `lernseiten/Fach/${d}.md`, A = '2026-10-01', B = '2026-10-08', C = '2026-10-15';
speichern(P(A), md(TEXT + 'Marke a')); speichern(P(B), md(TEXT + 'Marke b')); speichern(P(C), md('Kurz')); speichern(P(A), md(TEXT + 'Marke fremd'), 2);
assert.deepEqual(L.stand(1, 'Fach', [A]), { da: {}, kommt: [A] }); L.stand(1, 'Fach', [A, B, C]); L.stand(1, 'Fach', [A]); await ruhe();
assert.deepEqual(aufrufe.sort(), ['a', 'b'], 'zwei Läufe zahlen nichts doppelt, zu wenig Stoff kostet nichts');
{
  const s = L.stand(1, 'Fach', [A, B, C, '2026-01-01', '']); assert.deepEqual(Object.keys(s.da), [A, B, C]); assert.equal(s.da[C], null); assert.equal(s.da[A].zettel.zeilen.length, 4); assert.deepEqual(s.kommt, []);
  assert.deepEqual(L.stand(2, 'Fach', [B]), { da: {}, kommt: [] }, 'fremdes Konto'); assert.equal(L.export(1).length, 2); assert.equal(L.export(1)[0].pfad, `lernzettel/Fach/${A}.json`);
}
aufrufe = []; speichern(P(A), md(TEXT + 'Marke a').replace('Kurve', 'Neue Kurve').replace('Montag', 'Dienstag')); L.stand(1, 'Fach', [A]); await ruhe();
assert.deepEqual(aufrufe, [], 'nur ein Bild oder ein Termin neu: derselbe Lernzettel');
speichern(P(A), md(TEXT + 'Marke neu')); assert.ok(L.stand(1, 'Fach', [A]).da[A], 'bis der neue fertig ist, bleibt der alte'); await ruhe(); assert.deepEqual(aufrufe, ['neu']);
{  // während des Schreibens gelöscht
  let weiter; halt = new Promise(r => { weiter = r; }); speichern(P(B), md(TEXT + 'Marke weg')); L.stand(1, 'Fach', [B]); await ruhe();
  db.prepare('delete from dateien where konto = 1 and pfad = ?').run(P(B)); weiter(); halt = null; await ruhe();
  assert.deepEqual(L.stand(1, 'Fach', [B]), { da: {}, kommt: [] }); assert.equal(L.export(1).length, 1);
}
aufrufe = []; erlaubt = false; speichern(P(B), md(TEXT + 'Marke b2')); assert.deepEqual(L.stand(1, 'Fach', [B]), { da: {}, kommt: [] }, 'kein Kontingent'); await ruhe(); assert.deepEqual(aufrufe, []);
{
  erlaubt = kaputt = true; const laut = console.error; console.error = () => {};
  L.stand(1, 'Fach', [B]); await ruhe(); L.stand(1, 'Fach', [B]); await ruhe(); assert.equal(aufrufe.length, 1, 'nach einem Fehler nicht bei jedem Öffnen');
  zeit += 3601e3; kaputt = false; L.stand(1, 'Fach', [B]); await ruhe(); assert.equal(aufrufe.length, 2); assert.ok(L.stand(1, 'Fach', [B]).da[B]); console.error = laut;
}
console.log('Lernzettel: ok');
