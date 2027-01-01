// lernfaul.com: neuer Name und neues Gesicht, dieselben Konten. Und lernhelfer.xyz merkt davon nichts.
//   node server/lernfaul.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Script } from 'node:vm';
import { FAUL_DATEIEN, umbenennen } from './lernfaul.mjs';

/* ---------- Der Name ---------- */
for (const [alt, neu] of [
  ['Der Lernhelfer liest deine Folien.', 'Lernfaul liest deine Folien.'], ['Im Lernhelfer und beim Lernhelfer', 'In Lernfaul und bei Lernfaul'], ['die Seite des Lernhelfers', 'die Seite von Lernfaul'],
  ['Öffne „Lernhelfer-PC-einrichten“', 'Öffne „Lernhelfer-PC-einrichten“'], ['Mozilla/5.0 LernhelferApp/1.2', 'Mozilla/5.0 LernhelferApp/1.2'],  // so heißen Datei und App wirklich
  ['Den Token „Lernhelfer“ löschst du selbst', 'Den Token „Lernhelfer“ löschst du selbst'],
  ['https://lernhelfer.xyz/app#/', 'https://lernfaul.com/app#/'], ['https://old.lernhelfer.xyz', 'https://old.lernhelfer.xyz'],
]) assert.equal(umbenennen(alt), neu);

const schlaf = ms => new Promise(ok => setTimeout(ok, ms)), ordner = mkdtempSync(join(tmpdir(), 'lernfaul-')), PORT = 20000 + Math.floor(Math.random() * 900), BASIS = `http://localhost:${PORT}`, FAUL = `http://lernfaul.localhost:${PORT}`;
let log = '';
const RECHT = 'Für den Lernhelfer, wie du ihn nutzt. Den kostenlosen Lernhelfer stellen wir bereit, einen Token mit dem Namen „Lernhelfer“ auch. Post an nik@lernhelfer.xyz.'; writeFileSync(join(ordner, 'recht.md'), RECHT);
const server = spawn(process.execPath, ['--no-warnings', join(import.meta.dirname, 'server.mjs')], { env: { ...process.env, LH_DATEN: ordner, LH_PORT: String(PORT), LH_URL: BASIS, LH_BREVO: '', LH_VERKAUF: '0', LH_GEHEIM: 'x'.repeat(40), LH_GOOGLE_ID: 'id', LH_GOOGLE_GEHEIM: 'geheim', LH_GOOGLE_FAUL: '', LH_KLAUSUREN: '' } });
server.stdout.on('data', t => log += t); server.stderr.on('data', t => log += t);
let netz = 0;
const hole = (basis, pfad, { method = 'GET', body, herkunft, kopf } = {}) => new Promise((ok, nein) => {
  const r = request({ host: '127.0.0.1', port: PORT, path: pfad, method, headers: { Host: new URL(basis).host, 'X-Forwarded-For': `10.3.0.${++netz}`, ...herkunft && { Origin: herkunft }, ...body && { 'Content-Type': 'application/json' }, ...kopf } }, a => {
    const teile = []; a.on('data', x => teile.push(x)).on('end', () => ok({ status: a.statusCode, kopf: a.headers, text: Buffer.concat(teile).toString('utf8') }));
  }).on('error', nein); r.end(body && JSON.stringify(body));
});
const mail = async an => { for (let i = 0; i < 100; i++) { const m = log.split('[Mail an ').find(x => x.startsWith(an)); if (m) return m; await schlaf(30); } throw new Error('keine Mail an ' + an); };
try {
  for (let i = 0; !log.includes('läuft auf'); i++) { assert.ok(i < 200, log); await schlaf(50); }

  /* ---------- lernhelfer.xyz bleibt, wie es ist ---------- */
  for (const pfad of ['/', '/app', '/sw.js', '/manifest.webmanifest']) {
    const a = await hole(BASIS, pfad); assert.equal(a.status, 200, pfad);
    assert.ok(!/lernfaul|@layer alt/i.test(a.text), `${pfad} zeigt auf der alten Adresse etwas von Lernfaul`);
    assert.equal(a.kopf['x-robots-tag'], undefined, pfad);
  }
  assert.doesNotMatch((await hole(BASIS, '/app')).text, /<html [^>]*data-klausuren/); assert.equal((await hole(BASIS, '/bestehen')).status, 404);  // „Alte Klausuren“ gibt es dort noch nicht
  for (const pfad of Object.keys(FAUL_DATEIEN).filter(p => p.startsWith('/lernfaul/'))) assert.equal((await hole(BASIS, pfad)).status, 404, pfad);

  assert.equal(JSON.parse((await hole(BASIS, '/api/recht')).text).text, RECHT);

  /* ---------- lernfaul.com ---------- */
  assert.equal(JSON.parse((await hole(FAUL, '/api/recht')).text).text.split('\n').at(-1), 'Für Lernfaul, wie du es nutzt. Die kostenlose Fassung stellen wir bereit, einen Token mit dem Namen „Lernhelfer“ auch. Post an nik@lernhelfer.xyz.');  // Token und Postfach heißen wirklich so
  for (const [pfad, [, art]] of Object.entries(FAUL_DATEIEN)) { const a = await hole(FAUL, pfad); assert.equal(a.status, 200, pfad); assert.equal(a.kopf['content-type'], art); }
  const macSh = (await hole(FAUL, '/mac.sh')).text; assert.match(macSh, /^website='https:\/\/lernfaul\.com'$/m); assert.equal(macSh, readFileSync(new URL('../mac.sh', import.meta.url), 'utf8'));  // unverändert, wie die Liste der Fassungen: Ein umbenanntes Wort darin, und ihre Unterschrift gilt nicht mehr
  assert.match((await hole(FAUL, '/')).text, /Lehn dich<br>zurück|Lehn dich zurück/);
  const app = (await hole(FAUL, '/app')).text, stand = app.match(/data-stand="([^"]+)"/)[1];
  assert.equal([...app.matchAll(/class="marke"[^>]*>\s*<svg data-wort[^>]* aria-label="Lernfaul"/g)].length, 2);  // sonst hat der Link für Vorleseprogramme keinen Namen
  for (const [weg, ziel] of [['/?ref=ABC', '/app?ref=ABC'], ['/?fbclid=abc', undefined]]) { const a = await hole(FAUL, weg); assert.equal(a.kopf.location, ziel, weg); assert.equal(a.status, ziel ? 302 : 200, weg); }
  assert.match(app, /<title>[^<]*Lernfaul/); assert.ok(app.includes('@layer alt') && app.includes('lf-saal')); assert.match(app, /<html [^>]* data-klausuren /); assert.match(app, /og:image" content="https:\/\/lernfaul\.com\/lernfaul\/teilen\.png/);
  const skripte = [...app.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]); assert.ok(skripte.length > 3);
  const spaeter = ['konto', 'klausuren', 'pruefung', 'notizen'].map(n => `/beta/spaeter/${n}.js?v=${stand}`);
  for (const p of spaeter) { const a = await hole(FAUL, p); assert.equal(a.status, 200, p); skripte.push(a.text); }
  for (const s of skripte) new Script(s);  // das Umbenennen darf keinen Code zerbrechen
  for (const t of [app, ...skripte]) {
    const m = t.match(/.{0,40}\b(?:[Dd](?:er|en|em|es)|[Ii]m|[Vv]om|[Zz]um|[Bb]eim) Lernfaul\b(?!-).{0,40}/); assert.ok(!m, `Artikel vor dem Namen: ${m?.[0]}`);
    const alt = t.match(/.{0,40}Lernhelfer(?!App|-PC|-Hefte| OLAT|\\|\/| Zugang).{0,40}/g)?.filter(x => !/(?:[\\/]|Token „)Lernhelfer/.test(x)); assert.ok(!alt?.length, `alter Name: ${alt?.[0]}`);
  }

  /* ---------- Dieselben Konten: anmelden auf beiden Seiten, Mails mit dem richtigen Namen ---------- */
  const neu = (basis, email, herkunft = basis) => hole(basis, '/api/registrieren', { method: 'POST', herkunft, body: { email, passwort: 'nur-für-den-test', agb: true } });
  assert.equal((await neu(FAUL, 'a@example.com')).status, 200); assert.equal((await neu(BASIS, 'b@example.com')).status, 200);
  assert.equal((await neu(FAUL, 'c@example.com', 'https://boese.example')).status, 403);
  const a = await mail('a@example.com'), b = await mail('b@example.com');
  assert.ok(a.includes('Lernfaul') && a.includes(FAUL + '/') && !/Lernhelfer/.test(a), a); assert.ok(b.includes('Lernhelfer') && b.includes(BASIS + '/') && !/Lernfaul/i.test(b), b);
  for (const [basis, email] of [[BASIS, 'a@example.com'], [FAUL, 'b@example.com']]) assert.equal((await hole(basis, '/api/anmelden', { method: 'POST', herkunft: basis, body: { email, passwort: 'nur-für-den-test' } })).status, 200, `${email} auf ${basis}`);
  // Google erst, wenn die Adresse dort eingetragen ist, sonst landet man auf einer Fehlerseite von Google
  assert.ok((await hole(FAUL, '/api/google')).status !== 302 || !/accounts\.google/.test((await hole(FAUL, '/api/google')).kopf.location)); assert.match((await hole(BASIS, '/api/google')).kopf.location, /accounts\.google/);
  console.log('lernfaul.com: Name, Seiten, Konten und die alte Adresse geprüft');
} catch (e) { console.error(log.slice(-1500)); throw e; } finally { server.kill(); await schlaf(200); rmSync(ordner, { recursive: true, force: true, maxRetries: 5 }); }
