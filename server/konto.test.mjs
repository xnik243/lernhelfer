// Export und Löschen: Jede Tabelle mit Bezug zu einem Konto muss in „Alle meine Daten“ vorkommen und nach dem Löschen leer sein.
// Der Test liest die Tabellen aus der Datenbank. Eine neue fällt hier auf, bis sie im Export steht oder unten mit Grund ausgenommen ist.
//   node server/konto.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, inflateRawSync } from 'node:zlib';

const schlaf = ms => new Promise(ok => setTimeout(ok, ms)), ordner = mkdtempSync(join(tmpdir(), 'lernhelfer-konto-')), PORT = 18000 + Math.floor(Math.random() * 900), BASIS = `http://127.0.0.1:${PORT}`;
const ki = createServer((req, res) => { req.resume().on('end', async () => {
  if (req.url !== '/chat/completions') { res.writeHead(404); return res.end('{}'); }
  await schlaf(1200); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ id: 'x', choices: [{ message: { content: 'Hallo' }, finish_reason: 'stop' }], usage: { cost: 0 } }));  // kostenlos: Ohne Betrag bucht der Server nichts, zählt aber
}); }).listen(0, '127.0.0.1');
await new Promise(ok => ki.on('listening', ok));
let log = '', aus = null;
const server = spawn(process.execPath, ['--no-warnings', join(import.meta.dirname, 'server.mjs')], { env: { ...process.env, LH_DATEN: ordner, LH_PORT: String(PORT), LH_URL: BASIS, LH_ADMIN: 'chef@example.com', LH_BREVO: '', LH_OR_KEY: 'x', LH_OR_URL: `http://127.0.0.1:${ki.address().port}`,
  LH_LFU_URL: `http://127.0.0.1:${ki.address().port}/lfu/`, LH_CAMPUS: `http://127.0.0.1:${ki.address().port}`, LH_MODELL_GRATIS: '', LH_AZ_KEY: '', LH_AZ_URL: '', LH_GEHEIM: 'x'.repeat(40) } });
server.stdout.on('data', t => log += t); server.stderr.on('data', t => log += t); server.on('exit', c => { aus = c ?? 'Signal'; });
const datenbank = f => { const d = new DatabaseSync(join(ordner, 'lernhelfer.db')); try { d.exec('pragma foreign_keys = on'); return f(d); } finally { d.close(); } };
const warte = async (bis, was) => { for (let i = 0; i < 100; i++) { if (await bis()) return; await schlaf(50); } throw new Error('Zeit um: ' + was + '\n' + log); };
let netz = 0;
async function person() {
  const ip = `10.1.0.${++netz}`, email = `p${netz}@example.com`; let keks = '';
  const roh = async (method, pfad, body) => {
    const r = await fetch(BASIS + pfad, { method, body: body && (Buffer.isBuffer(body) ? body : JSON.stringify(body)), headers: { 'Content-Type': 'application/json', Origin: BASIS, 'X-Forwarded-For': ip, Cookie: keks } });
    for (const sc of r.headers.getSetCookie()) if (/^lh=/.test(sc)) keks = sc.split(';')[0];
    return r;
  };
  const f = async (...a) => { const r = await roh(...a); return { status: r.status, j: JSON.parse(await r.text() || 'null') }; };
  assert.equal((await f('POST', '/api/registrieren', { email, passwort: 'langes-passwort', agb: true })).status, 200);
  f.id = datenbank(d => { d.prepare("update konten set bestaetigt = 1, tarif = 'ultra', bis = ? where email = ?").run(Date.now() + 864e5, email); return d.prepare('select id from konten where email = ?').get(email).id; });
  f.roh = roh; f.email = email;
  return f;
}
function entpacken(buf) {  // Name → Inhalt, jede Prüfsumme nachgerechnet
  let e = buf.length - 22; while (buf.readUInt32LE(e) !== 0x06054b50) e--;
  const raus = {}; let p = buf.readUInt32LE(e + 16);
  for (let i = 0; i < buf.readUInt16LE(e + 10); i++) {
    const art = buf.readUInt16LE(p + 10), groesse = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), lokal = buf.readUInt32LE(p + 42), name = buf.subarray(p + 46, p + 46 + nl).toString();
    assert.equal(buf.readUInt32LE(lokal), 0x04034b50, name); assert.equal(buf.readUInt32LE(lokal + 14), buf.readUInt32LE(p + 16), name);
    const start = lokal + 30 + buf.readUInt16LE(lokal + 26), teil = buf.subarray(start, start + groesse), inhalt = art ? inflateRawSync(teil) : teil;
    assert.equal(crc32(inhalt), buf.readUInt32LE(p + 16), 'Prüfsumme ' + name); assert.equal(inhalt.length, buf.readUInt32LE(p + 24)); assert.ok(!(name in raus), 'doppelter Name ' + name);
    raus[name] = inhalt; p += 46 + nl;
  }
  return raus;
}

// Steht nicht im Export, mit Grund
const OHNE = {
  original_teil: 'halbe Übertragung, nach einer Stunde weg', campus_loeschen: 'nur die Nummer, bis der Spielserver gelöscht hat',
  zettelpause: 'wann ein gescheiterter Lernzettel wieder versucht wird', titelpause: 'dasselbe für Titelseiten',
};
// Nur Zahlen: Hier steht, woran man sie in konto.json erkennt
const ZAHLEN = { verbrauch: k => k.ki_kosten_usd.length, marken: k => k.anmeldungen?.length, gutscheine: k => k.offene_gutscheine, abruf: k => k.olat_abruf_zuletzt, freunde: k => k.lernserie.freunde.length, forum_lesezeichen: k => k.forum.lesezeichen.length, forum_gelesen: k => k.forum.gelesen?.length, dm_block: k => k.nachrichten_blockiert?.length };
// Bleibt nach dem Löschen, so steht es in der Datenschutzerklärung (und nie mit der Kontonummer)
const BLEIBT = { bestellungen: 'sieben Jahre, Buchhaltung', forum_beitrag: 'ohne Namen', forum_thema: 'ohne Namen', forum_pinnwand: 'ohne Namen', forum_meldung: 'ohne Namen', forum_suche: 'Suche über die Beiträge', forum_hinweis: 'gehört der anderen Person, ohne Namen', fehler: 'ohne Adresse', arena_preise: 'als „Gelöschtes Konto“', nutzung: 'nur Zahlen, unter der negativen Nummer' };
const FEST = { 'verbrauch.monat': '2026-10', 'original.hash': 'SPUR-original-hash', 'original_version.hash': 'SPUR-original-hash', 'gutscheine.eingeloest': null, 'dateien.pfad': 'lernseiten/SPUR-dateien/2026-11-18.md', 'folien.eingabe': '"SPUR-folien-eingabe"', 'folien.daten': '{}', 'lernzettel.json': '"SPUR-lernzettel-json"', 'marken.art': 'sync', 'lern_serie.uhr': '19:00', 'dm.gelesen': 1 };

const tabellen = d => d.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not glob 'forum_suche_*'").all().map(x => x.name).filter(t => t !== 'konten');
const kontoSpalten = (d, t) => [...new Set([...d.prepare(`pragma foreign_key_list(${t})`).all().filter(f => f.table === 'konten').map(f => f.from), ...d.prepare(`pragma table_info(${t})`).all().filter(c => c.name === 'konto').map(c => c.name)])];
// Je Tabelle eine Zeile, die auf a zeigt; hat sie zwei Personen, eine je Richtung
function fuellen(d, a, b) {
  const da = new Set(['konten']), zeile = {}, offen = tabellen(d).filter(t => kontoSpalten(d, t).length);
  for (let n = 0; offen.length; n++) {
    assert.ok(n < 500, 'nicht zu füllen: ' + offen);
    const t = offen.shift(), fks = d.prepare(`pragma foreign_key_list(${t})`).all(), wer = kontoSpalten(d, t);
    if (fks.some(f => !da.has(f.table) && offen.includes(f.table))) { offen.push(t); continue; }
    for (const vorn of wer.length > 1 ? [true, false] : [true]) {
      const werte = {};
      for (const c of d.prepare(`pragma table_info(${t})`).all()) {
        const fk = fks.find(f => f.from === c.name && f.table !== 'konten'), voll = `${t}.${c.name}`;
        if (wer.includes(c.name)) werte[c.name] = (wer.indexOf(c.name) === 0) === vorn ? a : b;
        else if (fk) werte[c.name] = zeile[fk.table]?.[fk.to || 'id'];
        else if (voll in FEST) werte[c.name] = FEST[voll];
        else if (c.pk && /int/i.test(c.type) && d.prepare(`pragma table_info(${t})`).all().filter(x => x.pk).length === 1) continue;
        else if (/int|real/i.test(c.type)) { if (c.dflt_value === null) werte[c.name] = 1700000000000; }
        else werte[c.name] = /blob/i.test(c.type) ? Buffer.from(`SPUR-${t}-${c.name}`) : `SPUR-${t}-${c.name}${vorn ? '' : '-2'}`;
      }
      const namen = Object.keys(werte).filter(x => werte[x] !== undefined);
      const r = d.prepare(`insert into ${t} (${namen.join()}) values (${namen.map(() => '?').join()})`).run(...namen.map(x => werte[x]));
      zeile[t] ??= { id: Number(r.lastInsertRowid), ...werte };
    }
    da.add(t);
  }
  return [...da].filter(t => t !== 'konten');
}

try {
  await warte(() => fetch(BASIS + '/api/tarife').then(r => r.ok, () => false), 'Start');
  const a = await person(), b = await person();

  // Eine echte Folie, zweimal in verschiedener Fassung unter demselben Namen und einmal in einem zweiten Fach
  const folie = async (fach, datei, n) => { const pdf = Buffer.concat([Buffer.from('%PDF-1.6 SPUR-original'), Buffer.alloc(n, 7)]), h = createHash('sha256').update(pdf).digest('hex');
    assert.equal((await a('PUT', `/api/original?hash=${h}&fach=${fach}&datei=${encodeURIComponent(datei)}&n=0&teile=1`, pdf)).status, 200, log); await schlaf(3); return pdf; };
  const alt = await folie('BWL', 'Hochgeladen/VO 1.pdf', 10), neu = await folie('BWL', 'Hochgeladen/VO 1.pdf', 2e6); await folie('VWL', 'Hochgeladen/VO 1.pdf', 10);
  const pdfOrdner = join(ordner, 'originale', String(a.id)); assert.ok(existsSync(pdfOrdner));

  const voll = datenbank(d => {
    for (const t of ['dateien', 'marken']) assert.ok(kontoSpalten(d, t).length);
    d.prepare("update konten set beta = '[\"spurbereich\"]', start_geraet = 'SPUR-geraet', start_ip = 'SPUR-netz', markiert = 'SPUR-grund' where id = ?").run(a.id);
    return fuellen(d, a.id, b.id);
  });
  assert.ok(voll.length > 40, 'so viele Tabellen kennt der Server: ' + voll.length);

  const r = await a.roh('GET', '/api/export'); assert.equal(r.status, 200, log);
  const z = entpacken(Buffer.from(await r.arrayBuffer())), alles = Object.entries(z).map(([n, x]) => n + '\n' + x.toString()).join('\n'), konto = JSON.parse(z['konto.json']);
  const fehlt = voll.filter(t => !(t in OHNE) && !(t in ZAHLEN ? ZAHLEN[t](konto) : alles.includes(`SPUR-${t}`)));
  assert.deepEqual(fehlt, [], 'Diese Tabellen fehlen in „Alle meine Daten herunterladen“');
  for (const x of ['spurbereich', 'SPUR-geraet', 'SPUR-netz', 'SPUR-grund']) assert.ok(z['konto.json'].includes(x), x + ' fehlt im Export');
  // Folien im Original, die neueste Fassung unter ihrem Namen, die ältere daneben
  assert.ok(z['originale/BWL/Hochgeladen/VO 1.pdf']?.equals(neu), 'neueste Folie: ' + Object.keys(z)); assert.ok(Object.entries(z).some(([n, x]) => n.startsWith('originale/BWL/') && x.equals(alt)), 'ältere Fassung');
  assert.ok(z['originale/VWL/Hochgeladen/VO 1.pdf']); assert.match(z['LIESMICH.txt'].toString(), /originale\//);

  // Eine Anfrage läuft noch, während das Konto verschwindet: Danach darf nichts von ihr wiederkommen
  const spaet = a('POST', '/api/ki', { feature: 'chat', model: 'openai/gpt-6-luna', stream: false, messages: [{ role: 'user', content: 'Hallo' }] }).catch(() => {});
  await schlaf(300);
  assert.equal((await a('POST', '/api/konto-loeschen', { passwort: 'langes-passwort' })).status, 200, log);
  await spaet; await schlaf(500); assert.equal(aus, null, log);

  datenbank(d => {
    const rest = [], spur = [];
    for (const t of tabellen(d)) {
      for (const s of kontoSpalten(d, t)) { const n = d.prepare(`select count(*) n from ${t} where ${s} = ?`).get(a.id).n; if (n && t !== 'campus_loeschen') rest.push(`${t}.${s}: ${n}`); }
      if (t in BLEIBT) continue;
      for (const zeile of d.prepare(`select * from ${t}`).all()) if (Object.values(zeile).some(v => (v instanceof Uint8Array ? Buffer.from(v).toString() : String(v)).includes('SPUR-'))) { spur.push(t); break; }
    }
    assert.deepEqual(rest, [], 'Zeilen mit der Nummer des gelöschten Kontos'); assert.deepEqual(spur, [], 'Inhalte des gelöschten Kontos');
    for (const t of ['fehler', 'arena_preise']) assert.ok(!JSON.stringify(d.prepare(`select * from ${t}`).all()).match(/SPUR-(fehler-kontakt|arena_preise-name)/), t + ' nennt noch die Person');
    assert.ok(d.prepare('select 1 from konten where id = ?').get(b.id), 'das andere Konto bleibt');
  });
  assert.ok(!existsSync(pdfOrdner), 'Folien auf der Platte');
  console.log(`Export und Löschen: ok (${voll.length} Tabellen)`);
} finally {
  server.kill(); ki.close(); ki.closeAllConnections(); await schlaf(300); rmSync(ordner, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
