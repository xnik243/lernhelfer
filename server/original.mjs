// Echte Foliensätze (PDF) je Konto, für die Mitschrift der Beta. PC-Programm (Abgleich-Schlüssel) und Windows-App (Anmeldung) laden sie hoch,
// aber nur Dateien, die schon als Text in faecher/*.json gemeldet sind. Die PDFs liegen als Dateien auf der Platte,
// nicht in der Datenbank: <ordner>/<konto>/<sha256>.pdf, 500 MB je Konto.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream';
const MB = 1e6, BLOCK = 4000000;
export function originalDienst({ db, nein, json, atomar, lies, muss, gesperrt = () => {}, ordner, limit = 500 * MB, platz = () => Infinity }) {
  db.exec(`
    create table if not exists original(konto integer references konten(id) on delete cascade, hash text, bytes integer, primary key(konto,hash));
    create table if not exists original_version(konto integer references konten(id) on delete cascade, fach text, datei text, hash text, zeit integer, primary key(konto,fach,datei,hash));
    create table if not exists original_teil(konto integer references konten(id) on delete cascade, hash text, n integer, daten blob, zeit integer, primary key(konto,hash,n));
    create index if not exists original_teil_zeit on original_teil(zeit);
    create table if not exists original_status(konto integer primary key references konten(id) on delete cascade, text text);
  `);
  const pfad = (id, h) => join(ordner, String(id), h + '.pdf');
  const katalog = id => db.prepare('select fach,datei,hash,zeit,bytes from original_version join original using(konto,hash) where konto=? order by zeit desc').all(id);
  const belegt = id => db.prepare('select coalesce(sum(bytes),0) n from original where konto=?').get(id).n;
  const pc = id => !!db.prepare("select 1 from marken where konto=? and art='sync' and bis>?").get(id, Date.now());
  const stand = id => ({ pdf: pc(id), originale: katalog(id), grenze: limit, platz: belegt(id), warnung: db.prepare('select text from original_status where konto=?').get(id)?.text });
  // Was das PC-Programm hochladen darf: PDFs aus OLAT-Ordnern, die es als Folien, Syllabus, PS, Übung oder Skript gemeldet hat
  const felder = id => {
    const pdf = [];
    for (const d of db.prepare("select pfad,inhalt from dateien where konto=? and pfad glob 'faecher/*.json'").iterate(id)) {
      const fach = d.pfad.slice(8, -5);
      try {
        for (const x of JSON.parse(Buffer.from(d.inhalt)).dateien) {
          if (!['folien', 'syllabus', 'ps', 'uebung', 'übung', 'skript'].includes(String(x.art).toLowerCase())) continue;
          if (!/^[^/\\]+\/[^/\\]+\.pdf$/i.test(x.datei) || /^(Tests|Hochgeladen)\//i.test(x.datei)) continue;
          pdf.push({ fach, datei: x.datei });
        }
      } catch {}
    }
    return pdf;
  };
  const routen = {
    'GET /api/original/liste': ({ k }) => {  // fürs PC-Programm: welche PDFs der Server haben will, mit dem Hash der neuesten Fassung
      gesperrt(k);
      const id = muss(k, true).id, aktuell = new Map();
      for (const x of katalog(id).reverse()) aktuell.set(x.fach + '/' + x.datei, x.hash);
      return { block: BLOCK, dateien: felder(id).map(x => ({ ...x, hash: aktuell.get(x.fach + '/' + x.datei) })) };
    },
    'GET /api/original/wo': ({ k, q }) => {  // für den OLAT-Abruf der App: Wo im Konto liegt genau diese PDF? Ohne hash: alle. Es zählt nur die neueste Fassung jeder Datei
      const id = muss(k).id, hash = q.get('hash');
      return { dateien: db.prepare(`select fach,datei,hash from original_version v where konto=? and (? is null or hash=?)
        and zeit=(select max(zeit) from original_version where konto=v.konto and fach=v.fach and datei=v.datei)`).all(id, hash, hash) };
    }
  };
  async function original(req, res, k, url) {
    const h = url.searchParams.get('hash');
    if (!/^[a-f0-9]{64}$/.test(h || '')) nein(400, 'Ungültige PDF-Kennung.');
    if (req.method === 'GET') {
      const id = muss(k).id;
      if (!db.prepare('select 1 from original where konto=? and hash=?').get(id, h)) nein(404, 'Die Folien sind noch nicht da.');
      // Die Ausgabe zeigt einzelne Folien: Dafür holt sich der Browser nur die Stücke der Datei, in denen sie stehen
      const datei = pfad(id, h), groesse = statSync(datei).size, teil = /^bytes=(\d+)-(\d*)$/.exec(req.headers?.range || '');
      const start = teil ? +teil[1] : 0, end = Math.min(teil?.[2] ? +teil[2] : Infinity, groesse - 1);
      const kopf = { 'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store', 'Content-Disposition': 'attachment; filename="Folien.pdf"', 'Accept-Ranges': 'bytes' };
      if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${groesse}` }); return res.end(); }
      res.writeHead(teil ? 206 : 200, { ...kopf, 'Content-Length': end - start + 1, ...teil && { 'Content-Range': `bytes ${start}-${end}/${groesse}` } });
      return void pipeline(createReadStream(datei, { start, end }), res, () => {});  // bricht der Browser ab, endet auch das Lesen
    }
    if (req.method !== 'PUT') nein(405, 'Methode fehlt.');
    const id = muss(k, true).id;
    const f = url.searchParams.get('fach'), d = url.searchParams.get('datei'), n = Number(url.searchParams.get('n')), anzahl = Number(url.searchParams.get('teile'));
    if (!f || !d || f.length > 100 || d.length > 300 || /[\/\\\0]/.test(f) || !Number.isInteger(anzahl) || anzahl < 1 || anzahl > 20 || !Number.isInteger(n) || n < 0 || n >= anzahl) nein(400, 'Ungültiger PDF-Teil.');
    // Gemeldete OLAT-Dateien; mit Anmeldung auch eigene Uploads unter Hochgeladen/
    if (!(!k.nurPc && /^Hochgeladen\/[^/\\]+\.pdf$/i.test(d)) && !felder(id).some(x => x.fach === f && x.datei === d)) nein(403, 'Nur Folien aus einem verbundenen Fach.');
    if (platz() < 2000 * MB) nein(503, 'Der Server hat gerade keinen Platz. Bitte versuch es morgen nochmal.');
    const bytes = await lies(req, BLOCK), grenze = k.bestaetigt === 0 && !k.ecke ? Math.min(limit, 5 * MB) : limit;  // unbestätigt: nur wenig, wie im übrigen Speicher
    gesperrt(k);  // erst nach dem Einlesen: Solange kann die Windows-App begonnen haben
    const ergebnis = atomar(() => {
      const jetzt = Date.now();
      db.prepare('delete from original_teil where zeit<?').run(jetzt - 3600000);
      if (!db.prepare('select 1 from original where konto=? and hash=?').get(id, h)) {
        // Übertragungen dürfen gleichzeitig laufen, auch dieselbe Datei von zwei Geräten; alle offenen Blöcke zählen zum Limit
        const vorhanden = db.prepare('select coalesce(sum(length(daten)),0) n from original_teil where konto=? and not (hash=? and n=?)').get(id, h, n).n;
        if (belegt(id) + vorhanden + bytes.length > grenze) {
          db.prepare("insert or replace into original_status values(?, 'PDF-Speicher voll. Weitere Uploads pausieren. Deine vorhandenen Folien bleiben erhalten.')").run(id);
          db.prepare('delete from original_teil where konto=? and hash=?').run(id, h);
          return { voll: true };
        }
        db.prepare('insert or replace into original_teil values(?,?,?,?,?)').run(id, h, n, bytes, jetzt);
        if (n < anzahl - 1) return { weiter: true };
        const teile = db.prepare('select daten from original_teil where konto=? and hash=? and n<? order by n').all(id, h, anzahl);
        if (teile.length !== anzahl) nein(409, 'PDF-Übertragung wurde unterbrochen.');
        const pdf = Buffer.concat(teile.map(x => x.daten));
        if (pdf.subarray(0, 5).toString() !== '%PDF-' || createHash('sha256').update(pdf).digest('hex') !== h) nein(400, 'PDF konnte nicht geprüft werden.');
        mkdirSync(join(ordner, String(id)), { recursive: true });
        writeFileSync(pfad(id, h) + '.neu', pdf); renameSync(pfad(id, h) + '.neu', pfad(id, h));  // erst ganz auf der Platte, dann in der Liste
        db.prepare('insert into original values(?,?,?)').run(id, h, pdf.length);
        db.prepare('delete from original_teil where konto=? and hash=?').run(id, h);
      }
      db.prepare('insert or replace into original_version values(?,?,?,?,?)').run(id, f, d, h, jetzt);
      db.prepare('delete from original_status where konto=?').run(id);
      return { hash: h };
    });
    if (ergebnis.voll) nein(413, 'PDF-Speicher voll. Upload pausiert.');
    json(res, 200, ergebnis);
  }
  // Für „Alle meine Daten“: jede Fassung mit ihrem Namen in der ZIP, die neueste ohne Kürzel. pfad null: Die Datei fehlt auf der Platte
  const fuerExport = id => {
    const namen = new Set(), sauber = s => s.split('/').map(t => t.replace(/[<>:"\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '_')).join('/');
    return katalog(id).map(x => {
      const platte = pfad(id, x.hash), rein = `originale/${sauber(x.fach)}/${sauber(x.datei)}`; let name = rein;
      for (let n = 1; namen.has(name.toLowerCase()); n++) name = rein.replace(/(\.pdf)?$/i, ` (${x.hash.slice(0, 8)}${n > 1 ? '-' + n : ''})$1`);
      if (!existsSync(platte)) return { ...x, pfad: null, bytes: 0 };
      namen.add(name.toLowerCase());  // Windows unterscheidet Groß und Klein nicht
      return { ...x, pfad: name, platte };
    });
  };
  const kontoWeg = id => rmSync(join(ordner, String(id)), { recursive: true, force: true });  // die Zeilen gehen mit dem Konto
  return { routen, original, stand, kontoWeg, export: fuerExport };
}
