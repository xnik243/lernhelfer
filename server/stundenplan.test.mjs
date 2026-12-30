// Stundenplan von selbst: echte Seiten aus LFU:online (stundenplan.probe.*), Antworten aus einer Attrappe
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { ohneDoppelte } from '../beta/fach.mjs';
import { gruppenLesen, stundenplan, sucheLesen, termineLesen } from './stundenplan.mjs';
const seite = readFileSync(new URL('./stundenplan.probe.html', import.meta.url), 'utf8'), ics = readFileSync(new URL('./stundenplan.probe.ics', import.meta.url), 'utf8');
const LV = '2026W846106';
assert.deepEqual(gruppenLesen(seite, LV).map(g => `${g.nr} ${g.wann} ${g.wer}`), ['0 Do 10:15 Muster A., Beispiel B.', '1 Do 15:30 Muster A.', '2 Mi 12:00 Beispiel B.', '3 Mi 15:30 Müller C.', '5 Fr 08:30 Probe D.', '6 Fr 10:15 Probe D.']);
assert.throws(() => gruppenLesen('<title>Wartung</title>', LV)); assert.deepEqual(gruppenLesen('… Die entsprechende Lehrveranstaltung wurde nicht gefunden.', LV), []);
// Suche nach einem Kurs ohne Nummer im Titel: Es zählt nur, was auf genau diesen OLAT-Kurs verweist
const zeile = (nr, titel, kurs) => `<div class="lv-row"> <div class="lv-dicons">${kurs ? ` <a href="https://lms.uibk.ac.at/url/RepositoryEntry/${kurs}/" target="_blank">OLAT</a>` : ''} </div> <div class="lv-details" onclick="x"> <div class="lv-no">${nr}</div> <div class="lv-title"><span class="lv-title-text">${titel}</span> (VO / 2h) <br> Muster A.</div> </div> </div>`;
const treffer = `<input type="text" name="suche_in">${zeile('403100', 'VO Mathematik', '614')}${zeile('403101', 'PS Mathematik', '614')}${zeile('403100', 'VO Mathematik', '614')}${zeile('403200', 'VO Mathematik 2', '6149')}${zeile('403300', 'VO Mathematik für alle')}`;
assert.deepEqual(sucheLesen(treffer, '2026W', '614'), [{ lv: '2026W403100', art: 'VO' }, { lv: '2026W403101', art: 'PS' }]);
assert.deepEqual(sucheLesen(treffer, '2026W', '61'), []); assert.throws(() => sucheLesen('<html>Wartung</html>', '2026W', '614'));
const t = termineLesen(ics, LV, 2);
assert.equal(t.match(/BEGIN:VEVENT/g).length, 2, 'der abgesagte Termin fehlt'); assert.match(t, /DTSTART:20261014T120000\r\nDTEND:20261014T133000\r\nSUMMARY:UE Bauphysik \(LV 846106-2 26W\)/, 'Innsbrucker Zeit');
assert.equal(termineLesen(ics, LV, 3), '', 'fremde Gruppe'); assert.throws(() => termineLesen('<html>', LV, 2));
assert.match(termineLesen(ics.replace(/DTSTART:20261014T/, 'DTSTART:20261028T').replace(/DTEND:20261014T/, 'DTEND:20261028T'), LV, 2), /DTSTART:20261028T110000/, 'Winterzeit');

const db = new DatabaseSync(':memory:');
db.exec('pragma foreign_keys=on;create table konten(id integer primary key);insert into konten values(1),(2),(3);create table dateien(konto integer,pfad text,inhalt blob,primary key(konto,pfad))');
const legen = (id, pfad, x) => db.prepare('insert or replace into dateien values(?,?,?)').run(id, pfad, Buffer.from(typeof x === 'string' || Buffer.isBuffer(x) ? x : JSON.stringify(x)));
const plan = id => { const x = db.prepare("select inhalt from dateien where konto=? and pfad='kalender/LFU.ics'").get(id); return x && Buffer.from(x.inhalt).toString(); };
let anfragen = [], geht = true;
const dienst = createServer((req, res) => {
  anfragen.push(req.url); assert.equal(req.headers['user-agent'], 'Lernhelfer/1.0');
  if (!geht) return req.socket.destroy();
  const q = new URL(req.url, 'http://x').searchParams, nr = q.get('lvnr_id_in'), g = q.get('gruppen_id_in');
  if (q.has('suche_in')) return res.end(q.get('suche_in') === 'Umbau' ? '<html>' : Buffer.from(treffer, 'latin1'));
  if (nr === '111111') return res.end('<html>umgebaut</html>');
  if (g !== null) return res.end(Buffer.from(ics.replaceAll('846106-2', `${nr}-${g}`).replaceAll('Bauphysik', nr === '403100' ? 'Mathematik' : 'Bauphysik')));
  res.end(Buffer.from(nr === '403100' ? seite.replaceAll('846106', nr).split('<thead>').slice(0, 2).join('<thead>') : seite, 'latin1'));
});
await new Promise(r => dienst.listen(0, '127.0.0.1', r));
let zeit = Date.parse('2026-12-24T10:00Z'), darf = true;
const nein = (code, m) => { throw Object.assign(new Error(m), { code }); };
const s = stundenplan({ db, nein, muss: k => k, heute: () => '2026-12-24', ablegen: legen, erlaubt: () => darf, url: `http://127.0.0.1:${dienst.address().port}/`, pause: 1, jetzt: () => zeit });
const kurse = (...l) => ({ kurse: l.map(([lv, titel], i) => ({ kurs: String(i), fach: 'X', lv, titel })) }), laut = console.error;
const mathe = ['2026W403100', '2026W403100 VO Mathematik'], ue = [LV, `${LV} UE Bauphysik`];
// Zwei Konten, dieselbe Vorlesung: eine Anfrage je Seite. Frühere Semester und Kurse ohne Nummer fragt niemand an
legen(1, 'kurse.json', kurse(mathe, ue, ['2026S403100', 'VO Alt'], [undefined, 'Ohne Nummer'])); legen(2, 'kurse.json', kurse(mathe)); legen(3, 'kurse.json', 'kaputt');
await Promise.all([s.lauf(), s.lauf()]);
assert.deepEqual(anfragen.map(a => a.match(/details(_ical)?/)[0] + a.match(/lvnr_id_in=(\d+)/)[1]).sort(), ['details403100', 'details846106', 'details_ical403100']);
assert.match(plan(1), /LV 403100-0 26W/); assert.equal(plan(1), plan(2)); assert.equal(plan(3), undefined);
// Mehrere Gruppen, keine im Titel: einmal fragen
const frage = await s.routen['GET /api/stundenplan']({ k: { id: 1 } });
assert.equal(frage.gruppen.length, 1); assert.deepEqual([frage.gruppen[0].titel, frage.gruppen[0].meine, frage.gruppen[0].gruppen.length], ['UE Bauphysik', [], 6]);
const waehle = (id, b) => s.routen['POST /api/stundenplan']({ k: { id }, b });
await assert.rejects(waehle(1, { lv: LV, gruppe: 4 })); await assert.rejects(waehle(2, { lv: LV, gruppe: 2 })); await assert.rejects(waehle(1, { lv: LV, gruppe: '2 or 1' }));
let r = await waehle(1, { lv: LV, gruppe: 2 }); assert.equal(r.da, true); assert.deepEqual(r.gruppen[0].meine, [2]); assert.match(plan(1), /846106-2 26W/);
r = await waehle(1, { lv: LV, gruppe: 3 }); assert.match(plan(1), /846106-3/); assert.ok(!plan(1).includes('846106-2'), 'umgewählt');
legen(2, 'kurse.json', kurse(mathe, [LV, `${LV}-3 UE Bauphysik`])); anfragen = []; await s.lauf();
assert.match(plan(2), /846106-3/, 'Gruppe aus dem Titel'); assert.deepEqual(anfragen, [], 'am selben Tag keine zweite Anfrage');
// Am nächsten Tag ist das Verzeichnis nicht da: letzter Stand, höchstens zwei Versuche. Danach geht es weiter
console.error = () => {}; zeit += 864e5; geht = false; const vorher = plan(1); await s.lauf(); assert.equal(plan(1), vorher); assert.ok(anfragen.length <= 2, String(anfragen.length));
geht = true; anfragen = []; await s.lauf(); assert.equal(anfragen.length, 2, 'nur die Kalender, die Gruppen erst nach einer Woche'); assert.equal(plan(1), vorher);
// Unerwartete Seite: nur einmal am Tag versuchen, andere Kurse stört es nicht
legen(3, 'kurse.json', kurse(['2026W111111', 'VO Umbau'], mathe)); anfragen = []; await s.lauf(); await s.lauf(); assert.equal(anfragen.length, 1); assert.match(plan(3), /403100-0/); console.error = laut;
// Eine eigene Datei mit diesem Namen bleibt. Ohne Kalender im Tarif entsteht keine
legen(3, 'kalender/LFU.ics', 'BEGIN:VCALENDAR\r\nEND:VCALENDAR'); await s.lauf(); assert.equal(plan(3).length, 30);
db.exec('delete from dateien where konto=2 and pfad glob \'kalender/*\''); darf = false; await s.lauf(); assert.equal(plan(2), undefined);
db.exec('delete from konten where id=1'); assert.equal(db.prepare('select count(*) n from lfu_wahl').get().n, 0);
// Neben eigenen Dateien und dem OLAT-Kalender steht nichts doppelt
const termin = (nummer, datum, lv = 'VO A') => ({ nummer, datum, zeit: '10:00', lv }), zeig = l => l.map(k => k.name + ':' + k.termine.map(x => x.datum).join());
assert.deepEqual(zeig(ohneDoppelte([{ name: 'OLAT', termine: [termin('1', 'a'), termin('2', 'c'), termin('3', 'd', 'VO C'), termin(undefined, 'b', 'VO B')] }, { name: 'LFU', termine: [termin('1', 'z'), termin('2', 'b', 'VO B')] }, { name: 'Uni', termine: [termin('1', 'a')] }])),
  ['Uni:a', 'LFU:b', 'OLAT:d']);
// Die Suche: ein Kurs, eine Anfrage in der Woche. Ohne brauchbare Antwort kommt nichts zurück, und niemand merkt es sich
anfragen = []; const vo = [{ lv: '2026W403100', art: 'VO' }, { lv: '2026W403101', art: 'PS' }];
assert.deepEqual([await s.suchen('614', 'Mathematik'), await s.suchen('614', 'Mathematik'), await s.suchen('x1', 'Mathematik'), await s.suchen('614000', 'IT')], [vo, vo, [], []]);
assert.deepEqual(anfragen, ['/lfuonline_lv.home?sem_id_in=26W&suche_in=Mathematik']);
console.error = () => {}; assert.equal(await s.suchen('77', 'Umbau'), null, 'nicht gewusst ist nicht „gibt es nicht“'); geht = false; assert.equal(await s.suchen('77', 'Umbau'), null); geht = true; console.error = laut; assert.equal(anfragen.length, 3);
zeit += 8 * 864e5; await s.suchen('614', 'Mathematik'); assert.equal(anfragen.length, 4);
dienst.close();
console.log('Stundenplan OK · echte Seite, Suche, Gruppen, ein Abruf für alle Konten, nicht erreichbar, nichts doppelt');
