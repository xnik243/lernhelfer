// Echte Foliensätze: Dateiauswahl, PC-Schlüssel, Kontogrenze, Versionen, Platzmangel, gleichzeitige Uploads, Löschung. Ohne externe Dienste.
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { text } from 'node:stream/consumers';
import assert from 'node:assert/strict';
import { originalDienst } from './original.mjs';
const db = new DatabaseSync(':memory:'), ordner = mkdtempSync(join(tmpdir(), 'lh-pdf-'));
db.exec(`pragma foreign_keys=on;create table konten(id integer primary key);insert into konten values(1),(2);
  create table dateien(konto integer,pfad text,inhalt blob);create table marken(hash text,konto integer,art text,bis integer)`);
db.prepare("insert into marken values('x',1,'sync',?)").run(Date.now() + 1e6);
const datei = 'VO/Einheit.pdf', fach = 'VWL', pc = { id: 1, nurPc: true }, web = { id: 1 };
const sha256 = s => createHash('sha256').update(s).digest('hex');
db.prepare('insert into dateien values(1,?,?)').run('faecher/VWL.json', Buffer.from(JSON.stringify({ dateien: [{ datei, art: 'folien' }, { datei: 'Tests/Noten.pdf', art: 'folien' }, { datei: 'VO/Aufgabe.pdf', art: 'test' }] })));
const nein = (n, t) => { throw Object.assign(Error(t), { code: n }); };
const muss = (k, p = false) => { if (!k) nein(401); if (k.nurPc && !p) nein(401); return k; };
let app = false, mitten;  // app: Die Windows-App holt die Kurse; mitten: läuft, während der Inhalt unterwegs ist
const d = originalDienst({ db, nein, json: (r, t, v) => { r.j = v; }, atomar: fn => fn(), lies: async r => { mitten?.(); return r.body; }, muss, ordner, limit: 36,
  gesperrt: k => { if (k?.nurPc && app) nein(403, 'Windows-App'); } });
const list = (k = pc) => d.routen['GET /api/original/liste']({ k });
assert.deepEqual(list().dateien.map(x => x.datei), [datei], 'nur gemeldete Folien, keine Tests');
assert.throws(() => list(null), { code: 401 });
const upload = async (data, path = datei, k = pc) => {
  const body = Buffer.from(data), hash = sha256(body);
  await d.original({ body, method: 'PUT' }, {}, k, new URL('http://localhost/?' + new URLSearchParams({ hash, fach, datei: path, teile: 1, n: 0 })));
  return hash;
};
const holen = async (k, hash, range) => {
  const res = new PassThrough(), kopf = {};
  res.writeHead = (status, h) => Object.assign(kopf, h, { status });
  await d.original({ method: 'GET', headers: { range } }, res, k, new URL('http://localhost/?hash=' + hash));
  return { kopf, inhalt: await text(res) };
};
const read = async (k, hash) => (await holen(k, hash)).inhalt;
await assert.rejects(upload('%PDF-1.6 test', 'Tests/Noten.pdf'), { code: 403 });
await assert.rejects(upload('%PDF-1.6 test', 'VO/Fremd.pdf', web), { code: 403 }, 'mit Anmeldung nur Gemeldetes und Hochgeladen/');
await assert.rejects(upload('%PDF-1.6 test', 'Hochgeladen/A.pdf'), { code: 403 }, 'PC-Schlüssel nie unter Hochgeladen/');
await assert.rejects(upload('kein pdf'), { code: 400 });
const one = await upload('%PDF-1.6 v1'); await upload('%PDF-1.6 v1'); await upload('%PDF-1.6 v1', datei, web);  // die Windows-App lädt mit der Anmeldung hoch
assert.equal(d.stand(1).originale.length, 1);
assert.equal(d.stand(1).pdf, true);
assert.equal(list().dateien[0].hash, one);
assert.ok(existsSync(join(ordner, '1', one + '.pdf')), 'liegt auf der Platte');
await assert.rejects(read({ id: 2 }, one), { code: 404 });
for (const [range, status, inhalt, stelle] of [[undefined, 200, '%PDF-1.6 v1'], ['bytes=0-3', 206, '%PDF', 'bytes 0-3/11'], ['bytes=9-', 206, 'v1', 'bytes 9-10/11'], ['bytes=9-999', 206, 'v1', 'bytes 9-10/11'],
  ['bytes=11-', 416, '', 'bytes */11'], ['bytes=5-2', 416, '', 'bytes */11'], ['bytes=0-1,4-5', 200, '%PDF-1.6 v1']]) {  // für einzelne Folien in der Ausgabe
  const x = await holen(web, one, range);
  assert.deepEqual([x.kopf.status, x.inhalt, x.kopf['Content-Range']], [status, inhalt, stelle], `Stück ${range}`);
  if (status !== 416) assert.equal(x.kopf['Content-Length'], inhalt.length);
}
await assert.rejects(holen({ id: 2 }, one, 'bytes=0-3'), { code: 404 }, 'auch Stücke nur aus dem eigenen Konto');
await assert.rejects(read(pc, one), { code: 401 }, 'PC-Schlüssel liest keine PDFs');
const danach = () => new Promise(ok => setTimeout(ok, 5));  // die Reihenfolge der Fassungen ist die Uhrzeit
await danach(); const two = await upload('%PDF-1.6 v2'); await danach();
mitten = () => { app = true; };  // die Windows-App beginnt, während das PC-Programm noch hochlädt: Seine ältere Fassung darf nicht die neueste werden
await assert.rejects(upload('%PDF-1.6 v1'), { code: 403 });
assert.throws(() => list(), { code: 403 }); assert.equal(list(web).dateien[0].hash, two); await upload('%PDF-1.6 v2', datei, web);
app = false; mitten = undefined;
assert.equal(d.stand(1).originale.length, 2);
assert.equal(await read(web, one), '%PDF-1.6 v1');
const wo = (hash, k = web) => d.routen['GET /api/original/wo']({ k, q: new URLSearchParams(hash && { hash }) }).dateien;
assert.deepEqual([wo(one), wo(two), wo('x'), wo(), wo(two, { id: 2 }), wo(undefined, { id: 2 })].map(l => l.map(x => ({ ...x }))), [[], [{ fach, datei, hash: two }], [], [{ fach, datei, hash: two }], [], []], 'nur die neueste Fassung, nur das eigene Konto, ohne Kennung alle');
assert.throws(() => wo(two, pc), { code: 401 });
await assert.rejects(upload('%PDF-1.6 mehr als der freie Platz'), { code: 413 });
assert.ok(d.stand(1).warnung);
assert.equal(await read(web, two), '%PDF-1.6 v2');
// Zwei Übertragungen gleichzeitig (PC und Browser, zwei PCs): Keine nimmt der anderen Blöcke weg, auch nicht bei vollem Speicher
const zwei = { id: 2 }, stueckweise = (text, teile) => {
  const body = Buffer.from(text), hash = sha256(body), g = Math.ceil(body.length / teile);
  return { hash, teil: n => d.original({ body: body.subarray(n * g, (n + 1) * g), method: 'PUT' }, {}, zwei,
    new URL('http://localhost/?' + new URLSearchParams({ hash, fach, datei: `Hochgeladen/${hash.slice(0, 8)}.pdf`, teile, n }))) };
};
const a = stueckweise('%PDF-a', 2), b = stueckweise('%PDF-b', 2);
await stueckweise('%PDF-a', 4).teil(2);  // Rest eines Abbruchs mit anderer Blockgröße stört nicht
await a.teil(0); await b.teil(0); await a.teil(1); await b.teil(1);
assert.equal(await read(zwei, a.hash) + await read(zwei, b.hash), '%PDF-a%PDF-b', 'zwei Dateien verschränkt');
const c = stueckweise('%PDF-c', 3);
await c.teil(0); await c.teil(1); await c.teil(0); await c.teil(2); await c.teil(1); await c.teil(2);
assert.equal(await read(zwei, c.hash), '%PDF-c', 'dieselbe Datei von zwei Geräten');
const klein = stueckweise('%PDF-k', 2), gross = stueckweise('%PDF- zu gross fuer den Rest', 2);
await klein.teil(0); await gross.teil(0);
await assert.rejects(gross.teil(1), { code: 413 });
await klein.teil(1);
assert.equal(await read(zwei, klein.hash), '%PDF-k', 'eine abgelehnte Datei stoppt die andere nicht');
const e = stueckweise('%PDF- erste.', 2), f = stueckweise('%PDF- zweite', 2);  // jede allein passt in die letzten 12 Bytes, beide nicht
await e.teil(0); await f.teil(0); await e.teil(0);  // wiederholter Block zählt nicht doppelt
await assert.rejects(f.teil(1), { code: 413 }, 'offene Blöcke aller Dateien zählen zum Limit');
await e.teil(1);
assert.equal(d.stand(2).platz, 36); assert.equal(db.prepare('select count(*) n from original_teil where konto=2').get().n, 0, 'keine Reste');
d.kontoWeg(1); db.exec('delete from konten where id=1');
assert.equal(d.stand(1).platz, 0); assert.ok(!existsSync(join(ordner, '1')));
db.close(); rmSync(ordner, { recursive: true, force: true });
console.log('PDFs OK · Dateiauswahl, PC-Schlüssel, Kontogrenze, Versionen, Platte, Platzmangel, gleichzeitige Uploads, Löschung');
