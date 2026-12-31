// Unterbau: Mails (Zustellung, ehrliche Antwort), Alarm, Sicherung, stille Fehler. Eigener Server mit Brevo-Attrappe.
//   node server/unterbau.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ordner = mkdtempSync(join(tmpdir(), 'lernhelfer-unterbau-')), PORT = 18000 + Math.floor(Math.random() * 1000), BASIS = `http://127.0.0.1:${PORT}`;
const mails = []; let brevoAus = false;
const NIMMT_NICHT = { 'example.org': '554 5.7.1 SPAM rejected: Spam score=12.1 >= 7', 'example.net': '552 5.2.2 mailbox full' };
const brevo = createServer((req, res) => {
  let t = ''; req.on('data', x => t += x).on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/or/')) return res.end(JSON.stringify({ data: req.url.endsWith('credits') ? { total_credits: 155, total_usage: 150.5 } : { limit_remaining: 20 } }));
    if (brevoAus) { res.writeHead(brevoAus); return res.end('{"message":"aus"}'); }
    if (req.method === 'POST') { const j = JSON.parse(t); mails.push({ ...j, an: j.to[0].email, zeit: Date.now() }); return res.end('{"messageId":"x"}'); }
    const events = mails.toReversed().flatMap((m, i) => { const grund = NIMMT_NICHT[m.an.split('@')[1]], d = new Date(m.zeit).toISOString();
      return [{ email: m.an, date: d, event: grund ? 'softBounces' : 'delivered', reason: grund }, { email: m.an, date: d, event: 'requests' }]; });
    res.end(JSON.stringify(events.length ? { events } : {}));
  });
}).listen(0);
await new Promise(ok => brevo.on('listening', ok));

let log = '', server;
const warte = async (bis, was) => { for (let i = 0; i < 200; i++) { const x = await bis(); if (x) return x; await new Promise(ok => setTimeout(ok, 50)); } throw new Error('Zeit um: ' + was + '\n' + log); };
async function starten(mehr = {}) {
  server = spawn(process.execPath, ['--no-warnings', join(import.meta.dirname, 'server.mjs')], { env: { ...process.env, LH_DATEN: ordner, LH_PORT: String(PORT), LH_URL: BASIS, LH_ADMIN: 'chef@example.com', LH_ECKE: 'Ecke-Passwort!',
    LH_BREVO: 'schluessel', LH_BREVO_URL: `http://127.0.0.1:${brevo.address().port}`, LH_ABSENDER: 'hallo@example.com', LH_MAIL_WARTEN: '100', LH_OR_KEY: '', LH_GEHEIM: 'x'.repeat(40), LH_AUFRAEUM_TAKT: '300', LH_SICHER_TAGE: '0', ...mehr } });
  server.stdout.on('data', t => log += t); server.stderr.on('data', t => log += t);
  await warte(() => fetch(BASIS + '/api/tarife').then(r => r.ok, () => false), 'Server startet');
}
const stoppen = () => new Promise(ok => { server.once('exit', ok); server.kill('SIGKILL'); });
const datenbank = f => { const d = new DatabaseSync(join(ordner, 'lernhelfer.db')); try { return f(d); } finally { d.close(); } };
let netz = 0;
const person = () => { const kekse = new Map(), ip = `10.0.0.${++netz}`; return async (method, pfad, body) => {
  const r = await fetch(BASIS + pfad, { method, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: BASIS, 'X-Forwarded-For': ip, Cookie: [...kekse].map(x => x.join('=')).join('; ') } });
  for (const sc of r.headers.getSetCookie()) { const [, n, w] = /^(\w+)=([^;]*)/.exec(sc); kekse.set(n, w); }
  return { status: r.status, j: await r.json() };
}; };
const alarme = () => mails.filter(m => m.subject.startsWith('Lernhelfer Alarm')).map(m => m.subject);

try {
  await starten();
  const chef = person(), a = person(), b = person(), fremd = person();
  assert.equal((await chef('POST', '/api/registrieren', { email: 'chef@example.com', passwort: 'langes-passwort', agb: true })).status, 200);

  // Eine Mail hat Text und HTML, der Link steht nicht als Linktext da (Brevo schreibt ihn um, das gilt als Täuschung)
  const m = mails[0];
  assert.match(m.textContent, /\/app#bestaetigen=[\w-]+/); assert.match(m.htmlContent, /^<!doctype html>/); assert.ok(!m.htmlContent.includes('{'));
  datenbank(d => d.exec("update konten set bestaetigt = 1 where email = 'chef@example.com'"));
  assert.equal((await chef('POST', '/api/ecke', { passwort: 'Ecke-Passwort!' })).status, 200, 'Admin-Ecke offen');

  // Abgelehnt: Das Konto erfährt es, statt weiter „geschickt“ zu lesen
  let r = await a('POST', '/api/registrieren', { email: 'eins@example.org', passwort: 'langes-passwort', agb: true });
  assert.equal(r.status, 200);
  assert.equal(r.j.mailAb, false, 'gerade erst geschickt');
  await warte(async () => (await a('GET', '/api/ich')).j.mailAb, 'Ablehnung kommt beim Konto an');
  // Nach einer Absage gilt die Domain noch nicht, nach zwei schon; ob es das Konto gibt, verrät die Antwort nie
  assert.equal((await fremd('POST', '/api/passwort-vergessen', { email: 'niemand@example.org' })).status, 200);
  assert.equal((await a('POST', '/api/bestaetigung-senden', {})).status, 200);
  await warte(() => datenbank(d => d.prepare("select 1 from werte where name = 'mail-ab:example.org'").get()), 'zwei Absagen: Domain gemerkt');
  const [ja, neinKonto] = [await fremd('POST', '/api/passwort-vergessen', { email: 'eins@example.org' }), await fremd('POST', '/api/passwort-vergessen', { email: 'gibtsnicht@example.org' })];
  assert.equal(ja.status, 409); assert.match(ja.j.error.message, /@example\.org.*hallo@example\.com/); assert.deepEqual(ja, neinKonto, 'gleiche Antwort mit und ohne Konto');
  // Ein volles Postfach liegt am Empfänger: Die Domain gilt weiter
  r = await b('POST', '/api/registrieren', { email: 'zwei@example.net', passwort: 'langes-passwort', agb: true }); assert.equal(r.status, 200);
  await b('POST', '/api/bestaetigung-senden', {});
  await warte(async () => (await b('GET', '/api/ich')).j.mailAb, 'auch das erfährt das Konto');
  assert.equal((await fremd('POST', '/api/passwort-vergessen', { email: 'zwei@example.net' })).status, 200);
  // „Empfänger gibt es nicht“ klingt bei Microsoft wie eine Absage an uns, sperrt aber keine Domain
  NIMMT_NICHT['example.com'] = '550 5.4.1 Recipient address rejected: Access denied'; const tipp = person();
  await tipp('POST', '/api/registrieren', { email: 'tippfehler@example.com', passwort: 'langes-passwort', agb: true }); await tipp('POST', '/api/bestaetigung-senden', {});
  await warte(async () => (await tipp('GET', '/api/ich')).j.mailAb, 'das Konto erfährt es');
  assert.equal(datenbank(d => d.prepare("select 1 from werte where name = 'mail-ab:example.com'").get()), undefined);
  delete NIMMT_NICHT['example.com'];
  // Kommt wieder eine an, ist beides vergessen
  delete NIMMT_NICHT['example.org'];
  await warte(() => !datenbank(d => d.prepare("select 1 from werte where name = 'mail-ab:example.org'").get()), 'Domain wieder frei');
  assert.equal((await a('GET', '/api/ich')).j.mailAb, false);
  // Link von Hand für alle, bei denen nichts ankommt: nur in der offenen Admin-Ecke, einmal gültig
  const id = (await a('GET', '/api/ich')).j.id;
  assert.equal((await a('POST', '/api/admin/passwort-link', { konto: id })).status, 403);
  const zweiter = /#passwort=([\w-]+)$/.exec((await chef('POST', '/api/admin/passwort-link', { konto: id })).j.link)[1];
  const token = /#passwort=([\w-]+)$/.exec((await chef('POST', '/api/admin/passwort-link', { konto: id })).j.link)[1];
  assert.equal((await fremd('POST', '/api/passwort-neu', { token, passwort: 'neues-passwort-1' })).status, 200);
  assert.equal((await fremd('POST', '/api/passwort-neu', { token, passwort: 'neues-passwort-2' })).status, 400, 'nur einmal');
  assert.equal((await fremd('POST', '/api/passwort-neu', { token: zweiter, passwort: 'neues-passwort-3' })).status, 400, 'ein zweiter Link gilt danach auch nicht mehr');
  assert.equal((await a('POST', '/api/anmelden', { email: 'eins@example.org', passwort: 'neues-passwort-1' })).status, 200, 'überall abgemeldet, mit dem neuen wieder herein');
  console.log('Mails: ok');

  // Brevo nimmt nichts an: Niemand liest „ist unterwegs“, die Prüfung von außen schlägt an, danach erholt es sich von selbst
  assert.equal((await fremd('GET', '/api/gesund')).status, 200);
  brevoAus = 500;
  assert.equal((await b('POST', '/api/bestaetigung-senden', {})).status, 502);
  r = (await b('GET', '/api/ich')).j; assert.deepEqual([r.mailAus, r.mailAb], [true, false], 'liegt an uns, nicht am Postfach');
  await warte(async () => (await fremd('GET', '/api/gesund')).status === 503, 'der Alarm geht auch nicht raus: ein Ausfall');
  assert.equal((await fremd('POST', '/api/passwort-vergessen', { email: 'gibtsnicht@example.com' })).status, 503);
  assert.deepEqual([(await fremd('GET', '/api/gesund')).status, (await fremd('GET', '/api/gesund')).j], [503, { error: { message: 'Nicht gesund.' } }], 'ohne Einzelheiten');
  brevoAus = false;
  await warte(async () => (await fremd('GET', '/api/gesund')).status === 200, 'erholt sich');
  assert.ok(alarme().some(x => /Mails gingen zwischendurch nicht raus/.test(x)));
  // Ein einzelner Aussetzer danach (der Alarm dazu kam heute schon) ist kein Ausfall
  brevoAus = 500; assert.equal((await tipp('POST', '/api/bestaetigung-senden', {})).status, 502); brevoAus = false;
  await new Promise(ok => setTimeout(ok, 700)); assert.equal((await fremd('GET', '/api/gesund')).status, 200);

  // Probealarm und echter Alarm: hohe Kosten einmal, nicht jede Stunde
  assert.equal((await a('POST', '/api/admin/probealarm', {})).status, 403);
  assert.equal((await chef('POST', '/api/admin/probealarm', {})).status, 200);
  assert.equal(mails.at(-1).an, 'chef@example.com'); assert.ok(alarme().includes('Lernhelfer Alarm: Probe'));
  datenbank(d => d.prepare("insert into werte (name, wert) values (?, 4) on conflict (name) do update set wert = 4").run('ki-tag:' + new Date().toISOString().slice(0, 10)));
  await warte(() => alarme().some(x => /4\.00 \$ für KI/.test(x)), 'Alarm Kosten');
  await new Promise(ok => setTimeout(ok, 900));
  assert.equal(alarme().filter(x => /für KI/.test(x)).length, 1, 'einmal am Tag');
  // Guthaben bei OpenRouter: Es zählt, was zuerst zu Ende ist
  await stoppen(); await starten({ LH_OR_KEY: 'attrappe', LH_OR_URL: `http://127.0.0.1:${brevo.address().port}/or` });
  await warte(() => alarme().some(x => /nur noch 4\.50 \$ für KI/.test(x)), 'Alarm Guthaben');
  await fremd('POST', '/api/fehler', { text: 'Kaputt, siehe https://boese.example/app#/admin', seite: 'start' }); assert.ok(mails.some(m => m.htmlContent.includes('siehe https://boese.example')), 'Meldung kam an');
  assert.ok(mails.every(m => (m.htmlContent.match(/href="([^"]*)/g) || []).every(x => x.startsWith('href="' + BASIS + '/'))), 'nur eigene Links sind Links');
  console.log('Alarm: ok');

  // Mail „Deine neue Vorlesung ist da“: aus, bis eine Uhrzeit gesetzt ist; einmal, nicht für wen heute hier war, nach drei ohne Besuch nie wieder, abbestellt mit einem Klick
  const post = () => mails.filter(m => m.subject === 'Deine neue Vorlesung ist da'), heut = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' }), pause = () => new Promise(ok => setTimeout(ok, 900));
  const leser = [person(), person(), person()]; for (const [i, p] of leser.entries()) assert.equal((await p('POST', '/api/registrieren', { email: `leser${i}@example.com`, passwort: 'langes-passwort', agb: true })).status, 200);
  const nr = i => `(select id from konten where email = 'leser${i}@example.com')`, lange = Date.now() - 5 * 864e5;
  datenbank(d => { d.exec(`update konten set bestaetigt = 1, zuletzt = ${lange} where email like 'leser%'; update konten set zuletzt = ${Date.now()} where email = 'leser1@example.com'`);
    for (const i of [0, 1]) d.exec(`insert into dateien (konto, pfad, inhalt, sha) values (${nr(i)}, 'lernseiten/Geheimfach/${heut}.md', 'x', 'x')`); });
  await pause(); assert.equal(post().length, 0, 'ohne Uhrzeit keine');
  await stoppen(); await starten({ LH_ANSTOSS: '00:00' });
  await warte(() => post().length, 'Mail neue Vorlesung'); await pause();
  assert.deepEqual(post().map(m => m.an), ['leser0@example.com'], 'nur wer eine ungelesene Ausgabe hat und heute nicht da war, und nur einmal');
  assert.ok(!/Geheimfach/.test(JSON.stringify(post())), 'das Fach steht nicht in der Mail');
  const vier = ohne => datenbank(d => d.exec(`update mail_anstoss set letzter = ${Date.now() - 4 * 864e5}, ohne = ${ohne}; update konten set zuletzt = ${lange} where email = 'leser0@example.com'`));
  vier(3); await pause(); assert.equal(post().length, 1, 'nach drei ohne Besuch ist Ruhe');
  vier(2); await warte(() => post().length === 2, 'nach vier Tagen die nächste');
  const abbestellen = { token: /#mails=([\w-]+)/.exec(post()[1].textContent)[1] };
  assert.equal((await fremd('POST', '/api/mails-aus', { token: 'falsch' })).status, 400); assert.equal((await fremd('POST', '/api/mails-aus', abbestellen)).status, 200, 'abbestellen ohne Anmeldung');
  vier(0); await pause(); assert.equal(post().length, 2, 'abbestellt');
  console.log('Mail neue Vorlesung: ok');

  // Sicherung: Die Originale bekommen einen zweiten Namen und überstehen das Löschen, bis die Frist um ist
  const sicher = join(ordner, 'sicherung'), pdf = join(ordner, 'originale', '1', 'a.pdf'), kopie = join(sicher, 'originale', '1', 'a.pdf');
  brevoAus = 500; mails.length = 0; await stoppen(); datenbank(d => d.exec("delete from werte where name like 'alarm:%'")); await starten({ LH_SICHER_TAGE: '7' }); await new Promise(ok => setTimeout(ok, 500));
  assert.ok(!alarme().some(x => /abgestürzt/.test(x))); brevoAus = false;
  await warte(() => alarme().some(x => /abgestürzt/.test(x)), 'nach einem harten Ende: Alarm, auch wenn die erste Mail nicht hinausgeht');
  mkdirSync(join(ordner, 'originale', '1'), { recursive: true }); writeFileSync(pdf, '%PDF-1');
  await stoppen(); await starten({ LH_SICHER_TAGE: '7' });  // gesichert wird einmal am Tag und beim Start
  await warte(() => existsSync(kopie), 'Original gesichert');
  assert.equal(statSync(kopie).nlink, 2, 'kein zweiter Platz auf der Platte');
  rmSync(pdf); await stoppen(); await starten({ LH_SICHER_TAGE: '7' });
  assert.equal(readFileSync(kopie, 'utf8'), '%PDF-1', 'gelöscht, aber noch in der Sicherung');
  await stoppen(); await starten({ LH_SICHER_TAGE: '0' });
  await warte(() => !existsSync(join(sicher, 'originale', '1')), 'nach der Frist weg');
  // Die Datenbank: vollständig oder gar nicht. Ein halber Rest von gestern zählt nicht als Sicherung
  const heute = join(sicher, readdirSync(sicher).find(n => /^lernhelfer-.*\.db$/.test(n)));
  const d = new DatabaseSync(heute, { readOnly: true }); assert.equal(d.prepare('pragma integrity_check').get().integrity_check, 'ok'); d.close();
  await stoppen(); rmSync(heute); writeFileSync(join(ordner, 'originale', 'streuner.txt'), 'x'); datenbank(d => d.exec("delete from werte where name like 'alarm:%'")); await starten();
  await warte(() => alarme().some(x => /Sicherung ist gescheitert/.test(x)), 'Alarm Sicherung'); assert.ok(existsSync(heute), 'die Datenbank ist trotzdem gesichert');
  rmSync(join(ordner, 'originale', 'streuner.txt')); mails.length = 0; datenbank(d => d.exec("delete from werte where name like 'alarm:%'"));
  await stoppen(); rmSync(heute); mkdirSync(heute + '.neu');  // ein Ordner an der Stelle: Sichern muss scheitern
  await starten();
  await warte(() => alarme().some(x => /Sicherung ist gescheitert/.test(x)), 'Alarm Sicherung');
  assert.equal(existsSync(heute), false); assert.equal((await fremd('GET', '/api/gesund')).status, 503);
  rmSync(heute + '.neu', { recursive: true });
  await warte(async () => (await fremd('GET', '/api/gesund')).status === 200, 'nächster Versuch gelingt');
  { const d = new DatabaseSync(heute, { readOnly: true }); assert.equal(d.prepare('select count(*) n from konten').get().n, 7, 'alle Konten drin'); d.close(); }
  console.log('Sicherung: ok');

  // Stille Fehler: aus, bis der Betreiber es einschaltet; dann nur Zähler ohne Konto, nichts Freies kommt hinein
  const panne = { seite: 'ausgabe', stelle: 'zeigen:120:7', meldung: 'TypeError' };
  const pannen = () => datenbank(d => d.prepare('select seite, stelle, meldung, n from pannen').all().map(x => ({ ...x })));
  assert.equal((await fremd('GET', '/api/tarife')).j.stilleFehler, false);
  assert.equal((await a('POST', '/api/panne', panne)).status, 200); assert.deepEqual(pannen(), []);
  assert.equal((await chef('POST', '/api/admin/werte', { 'stille-fehler': 1 })).status, 200);
  assert.equal((await fremd('GET', '/api/tarife')).j.stilleFehler, true);
  await a('POST', '/api/panne', panne); await fremd('POST', '/api/panne', { ...panne, konto: 7 });
  assert.deepEqual(pannen(), [{ ...panne, n: 2 }]);
  for (const x of [{ meldung: 'max@example.com hat 5' }, { meldung: 'Fehler „Mein Tagebuch“' }, { stelle: 'https://example.com/geheim' }, { meldung: 'TypeError: Heute war ich bei' }]) assert.equal((await a('POST', '/api/panne', { ...panne, ...x })).status, 400, JSON.stringify(x));
  await a('POST', '/api/panne', { ...panne, seite: 'Fach Müller' }); assert.equal(pannen().find(x => x.n === 1).seite, 'andere');
  let zuviel = 0; for (let i = 0; i < 45; i++) zuviel += (await fremd('POST', '/api/panne', { ...panne, stelle: `x:${i}:1` })).status === 429; assert.ok(zuviel >= 5, 'gebremst');
  assert.ok((await chef('GET', '/api/admin')).j.pannen.length > 3);
  // Was die Beta schickt: Art und Stelle, nie der Wortlaut
  const app = readFileSync(join(import.meta.dirname, '..', 'beta', 'app.html'), 'utf8').replace(/\r\n/g, '\n'), raus = [];
  const { fehlerMerken } = new Function('TARIFE', 'document', 'fetch', 'KEIN_NETZ', app.slice(app.indexOf('const FEHLER_LOG'), app.indexOf("addEventListener('error'")) + 'return { fehlerMerken };')(
    { stilleFehler: true }, { body: { dataset: { ansicht: 'ausgabe' } } }, async (u, o) => raus.push(JSON.parse(o.body)), /gerade offline/);
  const fehler = (E, text, stack) => Object.assign(new E(text), { stack: `${E.name}: ${text}\n${stack}` }), rahmen = '    at Object.zeigen (https://beta.example.com/app:120:7)\n    at https://beta.example.com/app:1:1';
  fehlerMerken('x', fehler(TypeError, "Cannot read properties of null (reading 'titel')", rahmen));
  fehlerMerken('Unexpected token „Liebes Tagebuch“', fehler(SyntaxError, 'Unexpected token \'L\', "Liebes Tag"... is not valid JSON', 'lies@https://beta.example.com/app:9:3'));
  fehlerMerken('x', fehler(Error, 'Die Datei Lebenslauf Max.pdf ist zu groß', '    at async hoch (https://beta.example.com/app:5:5)'));
  fehlerMerken('Du bist gerade offline.', fehler(TypeError, 'weg', rahmen)); fehlerMerken('x', fehler(TypeError, "Cannot read properties of null (reading 'titel')", rahmen));
  assert.deepEqual(raus, [panne, { seite: 'ausgabe', stelle: 'lies:9:3', meldung: 'SyntaxError' }, { seite: 'ausgabe', stelle: 'hoch:5:5', meldung: 'Error' }].map((x, i) => i ? x : { ...x, stelle: 'Object.zeigen:120:7' }));
  console.log('Stille Fehler: ok');
} finally { server.kill('SIGKILL'); brevo.close(); await new Promise(ok => setTimeout(ok, 300)); try { rmSync(ordner, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { console.error('Prüfordner bleibt liegen:', e.message); } }  // sonst verdeckte das den eigentlichen Fehler
